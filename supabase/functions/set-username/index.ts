import {
  createClients,
  handleOptions,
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

    const userId = userRes.user.id;
    const { data: profile, error: pErr } = await admin
      .from('profiles')
      .select('username')
      .eq('id', userId)
      .single();

    if (pErr) {
      return jsonRes(req, 500, { error: 'Could not load profile.' });
    }
    if (profile?.username) {
      return jsonRes(req, 400, { error: 'Username is already set for this account.' });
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
