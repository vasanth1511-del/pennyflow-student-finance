import {
  createClients,
  enforceRateLimit,
  handleOptions,
  hashIp,
  isAccountLocked,
  jsonRes,
  parseJsonBody,
  validateStrongPassword,
} from '../_shared/security.ts';

Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  const authHeader = req.headers.get('authorization') || '';
  const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!jwt) {
    return jsonRes(req, 401, { error: 'Authentication required.' });
  }

  const body = await parseJsonBody<{ action?: string; newPassword?: string; confirmPassword?: string }>(req);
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

    if (body.action === 'status') {
      const locked = await isAccountLocked(admin, userRes.user);
      return jsonRes(req, 200, { mustChangePassword: locked });
    }

    const newPassword = String(body.newPassword || '');
    const confirmPassword = String(body.confirmPassword || '');
    if (newPassword !== confirmPassword) {
      return jsonRes(req, 400, { error: 'Passwords do not match.' });
    }

    const policyErr = validateStrongPassword(newPassword);
    if (policyErr) {
      return jsonRes(req, 400, { error: policyErr });
    }

    const ipHash = await hashIp(req);
    const rl = await enforceRateLimit(admin, `pw_chg:${userId}:${ipHash}`, 900, 10);
    if (!rl.allowed) {
      return jsonRes(req, 429, { error: 'Too many password change attempts. Please wait a few minutes.' });
    }

    const { data: adminUserRes, error: getErr } = await admin.auth.admin.getUserById(userId);
    const currentUser = adminUserRes?.user;
    if (getErr || !currentUser?.id) {
      return jsonRes(req, 404, { error: 'Account not found.' });
    }

    const existingMeta =
      currentUser.app_metadata && typeof currentUser.app_metadata === 'object'
        ? currentUser.app_metadata
        : {};

    // 1. Update Auth password and clear app_metadata.must_change_password (separate from step 2's DB unlock)
    const { error: updErr } = await admin.auth.admin.updateUserById(userId, {
      password: newPassword,
      app_metadata: { ...existingMeta, must_change_password: false },
    });

    if (updErr) {
      console.error('complete-password-change: updateUserById failed', {
        userId,
        message: updErr.message,
      });
      return jsonRes(req, 500, { error: 'Could not update password. Please try again.' });
    }

    // 2. Only after password update succeeds, unlock profiles.password_change_required
    const { error: unlockErr } = await admin
      .from('profiles')
      .update({ password_change_required: false })
      .eq('id', userId);

    if (unlockErr) {
      console.error('complete-password-change: failed to clear password_change_required', {
        userId,
        code: unlockErr.code,
        message: unlockErr.message,
      });
      return jsonRes(req, 500, { error: 'Password updated, but account unlock failed. Please try again.' });
    }

    // 3. Issue a fresh session using the new password (since updateUserById can revoke prior refresh tokens)
    if (!currentUser.email) {
      return jsonRes(req, 200, {
        ok: true,
        reauthRequired: true,
        message: 'Password updated. Please sign in with your new password.',
      });
    }

    const { data: signInData, error: signInErr } = await anon.auth.signInWithPassword({
      email: currentUser.email,
      password: newPassword,
    });

    if (
      signInErr ||
      !signInData?.session?.access_token ||
      !signInData?.session?.refresh_token ||
      signInData.user?.app_metadata?.must_change_password === true
    ) {
      console.warn('complete-password-change: fresh session sign-in failed after password update', {
        userId,
        message: signInErr?.message || 'missing_session',
      });
      return jsonRes(req, 200, {
        ok: true,
        reauthRequired: true,
        message: 'Password updated. Please sign in with your new password.',
      });
    }

    return jsonRes(req, 200, {
      ok: true,
      message: 'Password updated successfully.',
      session: signInData.session,
    });
  } catch (err) {
    console.error('complete-password-change: unexpected error', {
      message: err instanceof Error ? err.message : 'unknown_error',
    });
    return jsonRes(req, 500, { error: 'Unexpected error.' });
  }
});
