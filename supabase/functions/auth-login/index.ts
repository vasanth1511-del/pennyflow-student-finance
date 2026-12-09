import {
  createClients,
  enforceRateLimit,
  handleOptions,
  hashIp,
  jsonRes,
  parseJsonBody,
} from '../_shared/security.ts';

Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  const body = await parseJsonBody<{ identifier?: string; password?: string }>(req);
  if (!body) {
    return jsonRes(req, 400, { error: 'Invalid request.' });
  }

  const identifier = String(body.identifier || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (!identifier || !password || identifier.length > 120 || password.length > 128) {
    return jsonRes(req, 400, { error: 'Username and password are required.' });
  }

  try {
    const { admin, anon } = createClients();
    const ipHash = await hashIp(req);

    const ipRl = await enforceRateLimit(admin, `login_ip:${ipHash}`, 900, 30);
    if (!ipRl.allowed) {
      return jsonRes(req, 429, { error: 'Too many login attempts. Please wait a few minutes.' });
    }

    const idRl = await enforceRateLimit(admin, `login_id:${ipHash}:${identifier}`, 900, 10);
    if (!idRl.allowed) {
      return jsonRes(req, 429, { error: 'Too many login attempts for this account. Please wait.' });
    }

    const { data: userId, error: rpcErr } = await admin.rpc('resolve_login_user_id', {
      p_identifier: identifier,
    });

    if (rpcErr || !userId) {
      return jsonRes(req, 401, { error: 'Invalid username or password.' });
    }

    const { data: userRes, error: userErr } = await admin.auth.admin.getUserById(userId);
    const authEmail = userRes?.user?.email;
    if (userErr || !authEmail) {
      return jsonRes(req, 401, { error: 'Invalid username or password.' });
    }

    const { data: signInData, error: signInErr } = await anon.auth.signInWithPassword({
      email: authEmail,
      password,
    });

    if (signInErr || !signInData?.session) {
      return jsonRes(req, 401, { error: 'Invalid username or password.' });
    }

    return jsonRes(req, 200, {
      session: signInData.session,
      user: signInData.user,
    });
  } catch {
    return jsonRes(req, 500, { error: 'Unable to log in right now.' });
  }
});
