import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ALLOWED_ORIGINS = new Set([
  'https://pennyflow-student-financee.vercel.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://localhost',
  'capacitor://localhost',
]);

export function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Vary': 'Origin',
  };
  if (ALLOWED_ORIGINS.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

export function handleOptions(req: Request): Response | null {
  if (req.method === 'OPTIONS') {
    const origin = req.headers.get('origin') || '';
    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return new Response('Forbidden', { status: 403 });
    }
    return new Response(null, { status: 204, headers: getCorsHeaders(req) });
  }
  return null;
}

export function jsonRes(req: Request, status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...getCorsHeaders(req),
    },
  });
}

export async function parseJsonBody<T = Record<string, unknown>>(req: Request, maxBytes = 4096): Promise<T | null> {
  if (req.method !== 'POST') return null;
  const ct = req.headers.get('content-type') || '';
  if (!ct.toLowerCase().includes('application/json')) return null;
  const text = await req.text();
  if (!text || text.length > maxBytes) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export function getClientIp(req: Request): string {
  const cfIp = (req.headers.get('cf-connecting-ip') || '').trim();
  if (cfIp) return cfIp;

  const xff = (req.headers.get('x-forwarded-for') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (let i = xff.length - 1; i >= 0; i--) {
    const ip = xff[i];
    if (!/^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc00:|fe80:)/i.test(ip)) {
      return ip;
    }
  }
  return xff[xff.length - 1] || (req.headers.get('x-real-ip') || '').trim() || 'unknown';
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function generateOtp6(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(arr[0] % 1000000).padStart(6, '0');
}

export function createClients(): { admin: SupabaseClient; anon: SupabaseClient } {
  const url = Deno.env.get('SUPABASE_URL') || '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!url || !anonKey || !serviceKey) {
    throw new Error('Missing Supabase environment configuration.');
  }
  return {
    admin: createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }),
    anon: createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } }),
  };
}

function requireSecret(name: string): string {
  const val = (Deno.env.get(name) || '').trim();
  if (val.length < 16) {
    throw new Error(`Server secret ${name} is missing or too short.`);
  }
  return val;
}

export async function hashIp(req: Request): Promise<string> {
  const pepper = requireSecret('RATE_LIMIT_PEPPER');
  return await sha256Hex(`${getClientIp(req)}:${pepper}`);
}

export async function hashOtp(otp: string, tokenContext: string): Promise<string> {
  const pepper = requireSecret('OTP_PEPPER');
  return await sha256Hex(`${otp}:${tokenContext}:${pepper}`);
}

export function isEmailDeliveryConfigured(): boolean {
  return Boolean((Deno.env.get('RESEND_API_KEY') || '').trim() && (Deno.env.get('MAIL_FROM') || '').trim());
}

export async function enforceRateLimit(
  admin: SupabaseClient,
  key: string,
  windowSeconds: number,
  maxHits: number
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const { data, error } = await admin.rpc('check_and_increment_rate_limit', {
    p_key: key,
    p_window_seconds: windowSeconds,
    p_max_hits: maxHits,
  });
  if (error || !data || !data[0]) {
    throw error || new Error('Rate limit check failed.');
  }
  return {
    allowed: Boolean(data[0].allowed),
    retryAfterSeconds: Number(data[0].retry_after_seconds || 60),
  };
}

export async function sendOtpEmail(params: {
  to: string;
  subject: string;
  otp: string;
  purposeText: string;
}): Promise<boolean> {
  const apiKey = Deno.env.get('RESEND_API_KEY') || '';
  const from = Deno.env.get('MAIL_FROM') || '';
  if (!isEmailDeliveryConfigured()) {
    console.warn('Email delivery not configured (RESEND_API_KEY / MAIL_FROM missing).');
    return false;
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject: params.subject,
      html: `<div style="font-family:sans-serif;max-width:460px;margin:auto">
        <h2>PennyFlow Student Finance</h2>
        <p>${params.purposeText}</p>
        <p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:18px 0">${params.otp}</p>
        <p style="color:#64748b;font-size:13px">This code expires in 15 minutes. If you did not request this, you can safely ignore this email.</p>
      </div>`,
    }),
  });
  return res.ok;
}

export const USERNAME_RE = /^[a-zA-Z0-9_]{3,24}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getAdminAllowlist(): Set<string> {
  const raw = (Deno.env.get('ADMIN_USER_IDS') || '').trim();
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => UUID_RE.test(s))
  );
}

export function isAdminUser(userId: string | null | undefined): boolean {
  const uid = String(userId || '').trim().toLowerCase();
  if (!UUID_RE.test(uid)) return false;
  return getAdminAllowlist().has(uid);
}

export function isPasswordChangePending(user: { app_metadata?: Record<string, unknown> } | null | undefined): boolean {
  return Boolean(user?.app_metadata?.must_change_password === true);
}

export async function isAccountLocked(
  admin: SupabaseClient,
  user: { id: string; app_metadata?: Record<string, unknown> } | null | undefined
): Promise<boolean> {
  if (!user?.id) return false;
  if (isPasswordChangePending(user)) return true;
  const { data } = await admin
    .from('profiles')
    .select('password_change_required')
    .eq('id', user.id)
    .maybeSingle();
  return Boolean(data?.password_change_required);
}

export function validateStrongPassword(pw: string): string | null {
  if (typeof pw !== 'string' || pw.length < 8 || pw.length > 128) {
    return 'Password must be between 8 and 128 characters.';
  }
  if (!/[A-Z]/.test(pw) || !/[a-z]/.test(pw) || !/\d/.test(pw) || !/[^A-Za-z0-9]/.test(pw)) {
    return 'Password must include uppercase, lowercase, a number, and a special character.';
  }
  return null;
}

function randomIndex(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}

export function generateSecureTempPassword(length = 14): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*?';
  const all = upper + lower + digits + symbols;

  const chars = [
    upper[randomIndex(upper.length)],
    lower[randomIndex(lower.length)],
    digits[randomIndex(digits.length)],
    symbols[randomIndex(symbols.length)],
  ];
  while (chars.length < length) {
    chars.push(all[randomIndex(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}
