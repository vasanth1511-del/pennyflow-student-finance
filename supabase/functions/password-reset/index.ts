import {
  createClients,
  enforceRateLimit,
  generateOtp6,
  handleOptions,
  hashIp,
  hashOtp,
  isEmailDeliveryConfigured,
  jsonRes,
  parseJsonBody,
  sendOtpEmail,
  timingSafeEqualHex,
} from '../_shared/security.ts';

const GENERIC_SENT_MSG = 'If a verified recovery email is linked to that account, reset instructions have been sent.';

Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  const body = await parseJsonBody<{
    action?: string;
    identifier?: string;
    otp?: string;
    newPassword?: string;
  }>(req);

  if (!body) {
    return jsonRes(req, 400, { error: 'Invalid request.' });
  }

  if (body.action === 'request' && !isEmailDeliveryConfigured()) {
    return jsonRes(req, 503, { error: 'Email delivery is not configured on the server yet. Please try again later.' });
  }

  try {
    const { admin, anon } = createClients();
    const ipHash = await hashIp(req);

    if (body.action === 'request') {
      const identifier = String(body.identifier || '').trim().toLowerCase();
      if (!identifier || identifier.length > 120) {
        return jsonRes(req, 400, { error: 'Enter your username or verified recovery email.' });
      }

      const ipRl = await enforceRateLimit(admin, `pw_req_ip:${ipHash}`, 3600, 10);
      if (!ipRl.allowed) {
        return jsonRes(req, 429, { error: 'Too many reset requests. Please try again later.' });
      }
      const idRl = await enforceRateLimit(admin, `pw_req_id:${identifier}`, 3600, 5);
      if (!idRl.allowed) {
        return jsonRes(req, 200, { message: GENERIC_SENT_MSG });
      }

      const { data: rows } = await admin.rpc('resolve_verified_recovery_account', {
        p_identifier: identifier,
      });
      const acct = rows && rows[0];
      if (!acct?.user_id || !acct?.recovery_email) {
        return jsonRes(req, 200, { message: GENERIC_SENT_MSG });
      }

      // 60-second cooldown per user
      const { data: latest } = await admin
        .from('auth_tokens')
        .select('created_at')
        .eq('user_id', acct.user_id)
        .eq('purpose', 'password_reset')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latest && Date.now() - new Date(latest.created_at).getTime() < 60_000) {
        return jsonRes(req, 200, { message: GENERIC_SENT_MSG });
      }

      await admin
        .from('auth_tokens')
        .update({ used_at: new Date().toISOString() })
        .eq('user_id', acct.user_id)
        .eq('purpose', 'password_reset')
        .is('used_at', null);

      const otp = generateOtp6();
      const tokenHash = await hashOtp(otp, `${acct.user_id}:password_reset`);
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

      const { data: tokRow, error: tokInsErr } = await admin
        .from('auth_tokens')
        .insert({
          user_id: acct.user_id,
          email: acct.recovery_email,
          token_hash: tokenHash,
          purpose: 'password_reset',
          expires_at: expiresAt,
        })
        .select('id')
        .single();

      if (tokInsErr || !tokRow?.id) {
        console.error('password-reset: auth_tokens insert failed', {
          userId: acct.user_id,
          code: tokInsErr?.code,
          message: tokInsErr?.message,
        });
        return jsonRes(req, 500, { error: 'Could not process password reset right now. Please try again.' });
      }

      const sent = await sendOtpEmail({
        to: acct.recovery_email,
        subject: 'Reset your PennyFlow password',
        otp,
        purposeText: 'Enter this 6-digit code in PennyFlow to reset your password:',
      });

      if (!sent) {
        await admin.from('auth_tokens').update({ used_at: new Date().toISOString() }).eq('id', tokRow.id);
        console.error('password-reset: sendOtpEmail failed', { userId: acct.user_id });
        return jsonRes(req, 503, { error: 'Could not send reset email right now. Please try again.' });
      }

      return jsonRes(req, 200, { message: GENERIC_SENT_MSG });
    }

    if (body.action === 'confirm') {
      const identifier = String(body.identifier || '').trim().toLowerCase();
      const otp = String(body.otp || '').trim();
      const newPassword = String(body.newPassword || '');

      if (!identifier || !/^\d{6}$/.test(otp) || newPassword.length < 6 || newPassword.length > 128) {
        return jsonRes(req, 400, { error: 'Enter your username/email, 6-digit code, and a new password (min 6 characters).' });
      }

      const ipRl = await enforceRateLimit(admin, `pw_conf_ip:${ipHash}`, 900, 15);
      if (!ipRl.allowed) {
        return jsonRes(req, 429, { error: 'Too many attempts. Please wait a few minutes.' });
      }

      const { data: rows } = await admin.rpc('resolve_verified_recovery_account', {
        p_identifier: identifier,
      });
      const acct = rows && rows[0];
      if (!acct?.user_id) {
        return jsonRes(req, 400, { error: 'Invalid or expired reset code.' });
      }

      const { data: tokenRow } = await admin
        .from('auth_tokens')
        .select('*')
        .eq('user_id', acct.user_id)
        .eq('purpose', 'password_reset')
        .is('used_at', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!tokenRow || new Date(tokenRow.expires_at).getTime() <= Date.now()) {
        return jsonRes(req, 400, { error: 'Invalid or expired reset code.' });
      }
      if (tokenRow.attempts >= tokenRow.max_attempts) {
        return jsonRes(req, 429, { error: 'Too many invalid attempts. Request a new reset code.' });
      }

      const expectedHash = await hashOtp(otp, `${acct.user_id}:password_reset`);
      if (!timingSafeEqualHex(expectedHash, tokenRow.token_hash)) {
        const { data: attRows } = await admin.rpc('increment_otp_attempt', { p_token_id: tokenRow.id });
        const locked = Boolean(attRows && attRows[0]?.locked);
        return jsonRes(
          req,
          locked ? 429 : 400,
          { error: locked ? 'Too many invalid attempts. Request a new reset code.' : 'Invalid or expired reset code.' }
        );
      }

      // Acquire short exclusive processing lease before password update so OTP is retryable on transient errors
      const leaseCutoff = new Date(Date.now() - 30_000).toISOString();
      const { data: leased } = await admin
        .from('auth_tokens')
        .update({ processing_at: new Date().toISOString() })
        .eq('id', tokenRow.id)
        .is('used_at', null)
        .or(`processing_at.is.null,processing_at.lt.${leaseCutoff}`)
        .select('id')
        .maybeSingle();

      if (!leased) {
        return jsonRes(req, 409, { error: 'Reset is already in progress. Please wait a moment and try again.' });
      }

      const { error: updErr } = await admin.auth.admin.updateUserById(acct.user_id, {
        password: newPassword,
      });

      if (updErr) {
        // Release lease so user can safely retry with the same unexpired OTP
        await admin.from('auth_tokens').update({ processing_at: null }).eq('id', tokenRow.id);
        return jsonRes(req, 503, { error: 'Could not update password right now. Please try again.' });
      }

      // Mark OTP used and invalidate all pending reset tokens
      await admin
        .from('auth_tokens')
        .update({ used_at: new Date().toISOString(), processing_at: null })
        .eq('user_id', acct.user_id)
        .eq('purpose', 'password_reset')
        .is('used_at', null);

      // Revoke all refresh tokens/sessions globally using Supabase's documented admin.signOut(jwt, 'global')
      try {
        const { data: userRes, error: getUserErr } = await admin.auth.admin.getUserById(acct.user_id);
        const authEmail = userRes?.user?.email;
        if (getUserErr || !authEmail) {
          console.error('password-reset: session revocation skipped, user lookup failed', {
            userId: acct.user_id,
            message: getUserErr?.message || 'missing_auth_email',
          });
        } else {
          const { data: tmpLogin, error: tmpLoginErr } = await anon.auth.signInWithPassword({
            email: authEmail,
            password: newPassword,
          });
          if (tmpLoginErr || !tmpLogin?.session?.access_token) {
            console.error('password-reset: session revocation failed at temp sign-in', {
              userId: acct.user_id,
              message: tmpLoginErr?.message || 'missing_session',
            });
          } else {
            const { error: signOutErr } = await admin.auth.admin.signOut(tmpLogin.session.access_token, 'global');
            if (signOutErr) {
              console.error('password-reset: global admin.signOut failed', {
                userId: acct.user_id,
                message: signOutErr.message,
              });
            }
          }
        }
      } catch (revErr) {
        console.error('password-reset: unexpected error during global session revocation', {
          userId: acct.user_id,
          message: revErr instanceof Error ? revErr.message : 'unknown_error',
        });
      }

      return jsonRes(req, 200, {
        message: 'Password updated! You can now log in with your new password.',
      });
    }

    return jsonRes(req, 400, { error: 'Unsupported action.' });
  } catch {
    return jsonRes(req, 500, { error: 'Unexpected error.' });
  }
});
