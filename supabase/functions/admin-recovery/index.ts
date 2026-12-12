import {
  createClients,
  enforceRateLimit,
  generateSecureTempPassword,
  handleOptions,
  isAccountLocked,
  isAdminUser,
  jsonRes,
  parseJsonBody,
  USERNAME_RE,
} from '../_shared/security.ts';

Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  const authHeader = req.headers.get('authorization') || '';
  const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!jwt) {
    return jsonRes(req, 401, { error: 'Authentication required.' });
  }

  const body = await parseJsonBody<{ action?: string; username?: string }>(req);
  if (!body) {
    return jsonRes(req, 400, { error: 'Invalid request.' });
  }

  try {
    const { admin, anon } = createClients();
    const { data: userRes, error: authErr } = await anon.auth.getUser(jwt);
    if (authErr || !userRes?.user?.id) {
      return jsonRes(req, 401, { error: 'Session expired. Please log in again.' });
    }

    const adminId = userRes.user.id;
    if (await isAccountLocked(admin, userRes.user)) {
      return jsonRes(req, 403, { error: 'Password change required before continuing.' });
    }
    if (!isAdminUser(adminId)) {
      return jsonRes(req, 403, { error: 'Forbidden.' });
    }

    if (body.action === 'check') {
      return jsonRes(req, 200, { isAdmin: true });
    }

    const rl = await enforceRateLimit(admin, `admin_rec:${adminId}`, 3600, 30);
    if (!rl.allowed) {
      return jsonRes(req, 429, { error: 'Too many administrator recovery requests. Please wait.' });
    }

    const username = String(body.username || '').trim().toLowerCase();
    if (!USERNAME_RE.test(username)) {
      return jsonRes(req, 400, { error: 'Enter a valid username (3–24 letters, numbers, or underscores).' });
    }

    const { data: profile, error: profErr } = await admin
      .from('profiles')
      .select('id, username, display_name, recovery_email, recovery_email_verified')
      .eq('username', username)
      .maybeSingle();

    if (profErr) {
      console.error('admin-recovery: profile lookup failed', {
        adminId,
        code: profErr.code,
        message: profErr.message,
      });
      return jsonRes(req, 500, { error: 'Could not look up account.' });
    }
    if (!profile?.id) {
      return jsonRes(req, 404, { error: 'No student account found with that username.' });
    }
    if (isAdminUser(profile.id)) {
      return jsonRes(req, 403, { error: 'Administrator accounts cannot be reset through student recovery.' });
    }

    if (body.action === 'lookup') {
      return jsonRes(req, 200, {
        account: {
          username: profile.username,
          displayName: profile.display_name || 'Student',
          recoveryEmail: profile.recovery_email || '',
          recoveryEmailVerified: Boolean(profile.recovery_email_verified),
        },
      });
    }

    if (body.action === 'reset-password') {
      const { data: targetUserRes, error: targetGetErr } = await admin.auth.admin.getUserById(profile.id);
      const targetUser = targetUserRes?.user;
      if (targetGetErr || !targetUser?.id || !targetUser.email) {
        console.error('admin-recovery: target Auth user lookup failed', {
          adminId,
          targetId: profile.id,
          message: targetGetErr?.message || 'missing_user',
        });
        return jsonRes(req, 404, { error: 'Target authentication account not found.' });
      }

      const tempPassword = generateSecureTempPassword(14);
      const existingMeta =
        targetUser.app_metadata && typeof targetUser.app_metadata === 'object'
          ? targetUser.app_metadata
          : {};

      // Lock account in profiles first so previously issued access-token JWTs are blocked immediately by RLS
      const { error: lockErr } = await admin
        .from('profiles')
        .update({ password_change_required: true })
        .eq('id', profile.id);

      if (lockErr) {
        console.error('admin-recovery: failed to set password_change_required', {
          adminId,
          targetId: profile.id,
          code: lockErr.code,
          message: lockErr.message,
        });
        return jsonRes(req, 500, { error: 'Could not lock student account for recovery.' });
      }

      const { error: updErr } = await admin.auth.admin.updateUserById(profile.id, {
        password: tempPassword,
        app_metadata: { ...existingMeta, must_change_password: true },
      });

      if (updErr) {
        await admin.from('profiles').update({ password_change_required: false }).eq('id', profile.id);
        console.error('admin-recovery: updateUserById failed', {
          adminId,
          targetId: profile.id,
          message: updErr.message,
        });
        return jsonRes(req, 500, { error: 'Could not issue temporary password.' });
      }

      // Revoke all existing sessions for the target student globally
      try {
        const { data: tmpLogin, error: tmpLoginErr } = await anon.auth.signInWithPassword({
          email: targetUser.email,
          password: tempPassword,
        });
        if (tmpLoginErr || !tmpLogin?.session?.access_token) {
          console.error('admin-recovery: session revocation failed at temp sign-in', {
            targetId: profile.id,
            message: tmpLoginErr?.message || 'missing_session',
          });
        } else {
          const { error: signOutErr } = await admin.auth.admin.signOut(tmpLogin.session.access_token, 'global');
          if (signOutErr) {
            console.error('admin-recovery: global admin.signOut failed', {
              targetId: profile.id,
              message: signOutErr.message,
            });
          }
        }
      } catch (revErr) {
        console.error('admin-recovery: unexpected error during global session revocation', {
          targetId: profile.id,
          message: revErr instanceof Error ? revErr.message : 'unknown_error',
        });
      }

      return jsonRes(req, 200, {
        username: profile.username,
        temporaryPassword: tempPassword,
      });
    }

    return jsonRes(req, 400, { error: 'Unsupported action.' });
  } catch (err) {
    console.error('admin-recovery: unexpected error', {
      message: err instanceof Error ? err.message : 'unknown_error',
    });
    return jsonRes(req, 500, { error: 'Unexpected error.' });
  }
});
