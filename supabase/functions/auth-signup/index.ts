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
  USERNAME_RE,
} from '../_shared/security.ts';

Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  const body = await parseJsonBody<{
    fullName?: string;
    username?: string;
    password?: string;
    email?: string;
  }>(req);

  if (!body) {
    return jsonRes(req, 400, { error: 'Invalid request.' });
  }

  const fullName = String(body.fullName || '').trim();
  const username = String(body.username || '').trim().toLowerCase();
  const password = String(body.password || '');
  const email = String(body.email || '').trim().toLowerCase();

  if (!fullName || fullName.length > 80) {
    return jsonRes(req, 400, { error: 'Full name is required (max 80 characters).' });
  }
  if (!USERNAME_RE.test(username)) {
    return jsonRes(req, 400, { error: 'Username must be 3–24 characters using letters, numbers, or underscores.' });
  }
  if (password.length < 6 || password.length > 128) {
    return jsonRes(req, 400, { error: 'Password must be at least 6 characters.' });
  }
  if (email && (!EMAIL_RE.test(email) || email.endsWith('@users.pennyflow.internal'))) {
    return jsonRes(req, 400, { error: 'Enter a valid email address.' });
  }

  try {
    const { admin, anon } = createClients();
    const emailDeliveryConfigured = isEmailDeliveryConfigured();
    const ipHash = await hashIp(req);

    const rl = await enforceRateLimit(admin, `signup:${ipHash}`, 3600, 5);
    if (!rl.allowed) {
      return jsonRes(req, 429, { error: 'Too many signup attempts. Please try again later.' });
    }

    const syntheticEmail = `${crypto.randomUUID()}@users.pennyflow.internal`;
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: syntheticEmail,
      password,
      email_confirm: true,
      user_metadata: { display_name: fullName, username },
    });

    if (createErr || !created?.user?.id) {
      return jsonRes(req, 500, { error: 'Could not create account. Please try again.' });
    }

    const userId = created.user.id;

    const { error: rpcErr } = await admin.rpc('finalize_signup_profile', {
      p_user_id: userId,
      p_display_name: fullName,
      p_username: username,
      p_pending_email: email && emailDeliveryConfigured ? email : null,
    });

    if (rpcErr) {
      // Compensating delete with retry to prevent orphaned auth.users rows
      let deleted = false;
      for (let attempt = 0; attempt < 2 && !deleted; attempt++) {
        const { error: delErr } = await admin.auth.admin.deleteUser(userId);
        if (!delErr) {
          deleted = true;
        } else {
          console.error('auth-signup: compensating deleteUser failed', { userId, attempt: attempt + 1, message: delErr.message });
          await new Promise((r) => setTimeout(r, 200));
        }
      }
      if (!deleted) {
        const { error: orphErr } = await admin.from('orphaned_auth_users').upsert({
          user_id: userId,
          reason: rpcErr.code || rpcErr.message || 'profile_insert_failed',
          attempts: 2,
        });
        if (orphErr) {
          console.error('auth-signup: failed to record orphaned_auth_users', { userId, message: orphErr.message });
        }
      }

      if (rpcErr.code === '23505') {
        return jsonRes(req, 409, { error: 'Username or email is already taken.' });
      }
      return jsonRes(req, 500, { error: 'Could not complete registration. Please try again.' });
    }

    // Best-effort initial recovery email OTP if user provided an optional email
    let verificationSent = false;
    if (email && emailDeliveryConfigured) {
      try {
        const otp = generateOtp6();
        const tokenHash = await hashOtp(otp, `${userId}:verify_recovery`);
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        await admin.from('auth_tokens').insert({
          user_id: userId,
          email,
          token_hash: tokenHash,
          purpose: 'verify_recovery',
          expires_at: expiresAt,
        });
        verificationSent = await sendOtpEmail({
          to: email,
          subject: 'Verify your PennyFlow recovery email',
          otp,
          purposeText: 'Enter this 6-digit code in PennyFlow Settings to verify your recovery email:',
        });
      } catch {
        // Non-blocking: account creation and login still succeed
      }
    }

    const { data: signInData, error: signInErr } = await anon.auth.signInWithPassword({
      email: syntheticEmail,
      password,
    });

    if (signInErr || !signInData?.session) {
      return jsonRes(req, 201, {
        accountCreated: true,
        session: null,
        verificationSent,
        message: 'Account created! Please log in with your username and password.',
      });
    }

    return jsonRes(req, 201, {
      accountCreated: true,
      session: signInData.session,
      user: signInData.user,
      verificationSent,
    });
  } catch {
    return jsonRes(req, 500, { error: 'Unexpected error during signup.' });
  }
});
