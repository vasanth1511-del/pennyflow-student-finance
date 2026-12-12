import {
  createClients,
  handleOptions,
  isAccountLocked,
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

  const body = await parseJsonBody<{ username?: string }>(req);
  if (!body) {
    return jsonRes(req, 400, { error: 'Invalid request.' });
  }

  const username = String(body.username || '').trim().toLowerCase();
  if (!USERNAME_RE.test(username)) {
    return jsonRes(req, 400, { error: 'Username must be 3–24 characters using letters, numbers, or underscores.' });
  }

  try {
    const { admin, anon } = createClients();
    const { data: userRes, error: authErr } = await anon.auth.getUser(jwt);
    if (authErr || !userRes?.user?.id) {
      return jsonRes(req, 401, { error: 'Session expired. Please log in again.' });
    }
    if (await isAccountLocked(admin, userRes.user)) {
      return jsonRes(req, 403, { error: 'Password change required before continuing.' });
    }

    const userId = userRes.user.id;
    const { data: profile, error: pErr } = await admin
      .from('profiles')
      .select('username')
      .eq('id', userId)
      .maybeSingle();

    if (pErr) {
      console.error('set-username: profile lookup failed', {
        userId,
        code: pErr.code,
        message: pErr.message,
      });
      return jsonRes(req, 500, { error: 'Could not load profile.' });
    }
    if (profile?.username) {
      return jsonRes(req, 400, { error: 'Username is already set for this account.' });
    }

    if (!profile) {
      const initialName =
        String(userRes.user.user_metadata?.display_name || userRes.user.user_metadata?.full_name || '').trim() ||
        (userRes.user.email && !userRes.user.email.endsWith('@users.pennyflow.internal')
          ? userRes.user.email.split('@')[0]
          : 'Student');

      const { data: insertedRow, error: insErr } = await admin
        .from('profiles')
        .insert({
          id: userId,
          display_name: initialName,
          username,
          currency: 'INR',
          monthly_budget: 0,
        })
        .select('username')
        .single();

      if (insErr) {
        if (insErr.code === '23505') {
          const msg = String(insErr.message || '').toLowerCase();
          if (msg.includes('username')) {
            return jsonRes(req, 409, { error: 'Username is already taken.' });
          }
          // Concurrent profile creation for same user id; fall through to conditional update
        } else {
          console.error('set-username: profile insert failed', {
            userId,
            code: insErr.code,
            message: insErr.message,
          });
          return jsonRes(req, 500, { error: 'Could not save username.' });
        }
      } else if (insertedRow?.username) {
        return jsonRes(req, 200, { username: insertedRow.username });
      }
    }

    const { data: updatedRow, error: updErr } = await admin
      .from('profiles')
      .update({ username })
      .eq('id', userId)
      .is('username', null)
      .select('username')
      .maybeSingle();

    if (updErr) {
      if (updErr.code === '23505') {
        return jsonRes(req, 409, { error: 'Username is already taken.' });
      }
      console.error('set-username: profile update failed', {
        userId,
        code: updErr.code,
        message: updErr.message,
      });
      return jsonRes(req, 500, { error: 'Could not save username.' });
    }
    if (!updatedRow?.username) {
      return jsonRes(req, 409, { error: 'Username is already set or profile was not found.' });
    }

    return jsonRes(req, 200, { username: updatedRow.username });
  } catch {
    return jsonRes(req, 500, { error: 'Unexpected error.' });
  }
});
