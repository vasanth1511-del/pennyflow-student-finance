import {
  createClients,
  EMAIL_RE,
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

async function releasePendingRecoveryClaim(
  admin: ReturnType<typeof createClients>['admin'],
  userId: string,
  email: string,
  claimCreatedAt: string | null,
  failedTokenId: string | null
) {
  if (!claimCreatedAt) return;

  // If another request already created a newer active verification token, do not touch its claim
  let newerTokQuery = admin
    .from('auth_tokens')
    .select('id')
    .eq('user_id', userId)
    .eq('purpose', 'verify_recovery')
    .is('used_at', null)
    .gt('created_at', claimCreatedAt)
    .limit(1);
  if (failedTokenId) {
    newerTokQuery = newerTokQuery.neq('id', failedTokenId);
  }
  const { data: newerTok } = await newerTokQuery.maybeSingle();
  if (newerTok?.id) return;

  const { data: deletedClaim, error: claimDelErr } = await admin
    .from('email_claims')
    .delete()
    .eq('email_normalized', email)
    .eq('user_id', userId)
    .eq('kind', 'pending_recovery')
    .eq('created_at', claimCreatedAt)
    .select('email_normalized')
    .maybeSingle();

  if (claimDelErr) {
    console.error('recovery-email: failed to release pending email_claims row', {
      userId,
      code: claimDelErr.code,
      message: claimDelErr.message,
    });
    return;
  }

  // Only clear profiles.pending_recovery_email if we actually deleted this request's exact claim
  if (!deletedClaim?.email_normalized) return;

  const { error: profClearErr } = await admin
    .from('profiles')
    .update({ pending_recovery_email: null })
    .eq('id', userId)
    .eq('pending_recovery_email', email);

  if (profClearErr) {
    console.error('recovery-email: failed to clear pending_recovery_email', {
      userId,
      code: profClearErr.code,
      message: profClearErr.message,
    });
  }
}

Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  const authHeader = req.headers.get('authorization') || '';
  const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!jwt) {
    return jsonRes(req, 401, { error: 'Authentication required.' });
  }

  const body = await parseJsonBody<{ action?: string; email?: string; otp?: string }>(req);
  if (!body) {
    return jsonRes(req, 400, { error: 'Invalid request.' });
  }

  try {
    const { admin, anon } = createClients();
    const { data: userRes, error: authErr } = await anon.auth.getUser(jwt);
    if (authErr || !userRes?.user?.id) {
      return jsonRes(req, 401, { error: 'Session expired. Please log in again.' });
    }

    const userId = userRes.user.id;
    if (body.action === 'request' && !isEmailDeliveryConfigured()) {
      return jsonRes(req, 503, { error: 'Email delivery is not configured on the server yet. Please try again later.' });
    }

    const ipHash = await hashIp(req);

    if (body.action === 'request') {
      const email = String(body.email || '').trim().toLowerCase();
      if (!EMAIL_RE.test(email) || email.endsWith('@users.pennyflow.internal')) {
        return jsonRes(req, 400, { error: 'Enter a valid email address.' });
      }

      const ipRl = await enforceRateLimit(admin, `rec_req_ip:${ipHash}`, 3600, 10);
      if (!ipRl.allowed) {
        return jsonRes(req, 429, { error: 'Too many verification requests. Please try again later.' });
      }
      const uRl = await enforceRateLimit(admin, `rec_req_u:${userId}`, 3600, 5);
      if (!uRl.allowed) {
        return jsonRes(req, 429, { error: 'Email verification limit reached. Please wait an hour.' });
      }

      // 60-second resend cooldown
      const { data: latest } = await admin
        .from('auth_tokens')
        .select('created_at')
        .eq('user_id', userId)
        .eq('purpose', 'verify_recovery')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latest && Date.now() - new Date(latest.created_at).getTime() < 60_000) {
        return jsonRes(req, 429, { error: 'Please wait 60 seconds before requesting another code.' });
      }

      const { error: claimErr } = await admin.rpc('claim_pending_recovery_email', {
        p_user_id: userId,
        p_email: email,
      });
      if (claimErr) {
        if (claimErr.code === '23505') {
          return jsonRes(req, 409, { error: 'This email is already associated with another account.' });
        }
        return jsonRes(req, 500, { error: 'Could not save pending recovery email.' });
      }

      const { data: claimRow } = await admin
        .from('email_claims')
        .select('created_at')
        .eq('email_normalized', email)
        .eq('user_id', userId)
        .eq('kind', 'pending_recovery')
        .maybeSingle();
      const claimCreatedAt = claimRow?.created_at || null;

      await admin
        .from('auth_tokens')
        .update({ used_at: new Date().toISOString() })
        .eq('user_id', userId)
        .eq('purpose', 'verify_recovery')
        .is('used_at', null);

      const otp = generateOtp6();
      const tokenHash = await hashOtp(otp, `${userId}:verify_recovery`);
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

      const { data: tokRow, error: tokErr } = await admin
        .from('auth_tokens')
        .insert({
          user_id: userId,
          email,
          token_hash: tokenHash,
          purpose: 'verify_recovery',
          expires_at: expiresAt,
        })
        .select('id')
        .single();
      if (tokErr || !tokRow?.id) {
        await releasePendingRecoveryClaim(admin, userId, email, claimCreatedAt, null);
        return jsonRes(req, 500, { error: 'Could not generate verification code.' });
      }

      const sent = await sendOtpEmail({
        to: email,
        subject: 'Verify your PennyFlow recovery email',
        otp,
        purposeText: 'Enter this 6-digit code in PennyFlow Settings to verify your recovery email:',
      });

      if (!sent) {
        const { error: tokUpdErr } = await admin
          .from('auth_tokens')
          .update({ used_at: new Date().toISOString() })
          .eq('id', tokRow.id);
        if (tokUpdErr) {
          console.error('recovery-email: failed to invalidate undelivered OTP token', {
            userId,
            code: tokUpdErr.code,
            message: tokUpdErr.message,
          });
        }
        await releasePendingRecoveryClaim(admin, userId, email, claimCreatedAt, tokRow.id);
        return jsonRes(req, 503, { error: 'Could not send verification email right now. Please try again.' });
      }

      return jsonRes(req, 200, {
        pendingEmail: email,
        message: 'Verification code sent. Check your inbox.',
      });
    }

    if (body.action === 'verify') {
      const otp = String(body.otp || '').trim();
      if (!/^\d{6}$/.test(otp)) {
        return jsonRes(req, 400, { error: 'Enter the 6-digit verification code.' });
      }

      const { data: tokenRow, error: tokErr } = await admin
        .from('auth_tokens')
        .select('*')
        .eq('user_id', userId)
        .eq('purpose', 'verify_recovery')
        .is('used_at', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (tokErr || !tokenRow) {
        return jsonRes(req, 400, { error: 'No active verification code. Request a new code.' });
      }
      if (new Date(tokenRow.expires_at).getTime() <= Date.now()) {
        return jsonRes(req, 400, { error: 'Verification code expired. Request a new code.' });
      }
      if (tokenRow.attempts >= tokenRow.max_attempts) {
        return jsonRes(req, 429, { error: 'Too many invalid attempts. Request a new verification code.' });
      }

      const expectedHash = await hashOtp(otp, `${userId}:verify_recovery`);
      if (!timingSafeEqualHex(expectedHash, tokenRow.token_hash)) {
        const { data: attRows } = await admin.rpc('increment_otp_attempt', { p_token_id: tokenRow.id });
        const locked = Boolean(attRows && attRows[0]?.locked);
        return jsonRes(
          req,
          locked ? 429 : 400,
          { error: locked ? 'Too many invalid attempts. Request a new verification code.' : 'Invalid verification code.' }
        );
      }

      const { data: verifiedEmail, error: promErr } = await admin.rpc('promote_pending_recovery_email', {
        p_user_id: userId,
        p_token_id: tokenRow.id,
      });

      if (promErr) {
        return jsonRes(req, 500, { error: 'Could not verify recovery email.' });
      }

      return jsonRes(req, 200, {
        recoveryEmail: verifiedEmail,
        verified: true,
        message: 'Recovery email verified!',
      });
    }

    return jsonRes(req, 400, { error: 'Unsupported action.' });
  } catch {
    return jsonRes(req, 500, { error: 'Unexpected error.' });
  }
});
