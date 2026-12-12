const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const ASSETS = ['index.html', 'styles.css', 'app.js', 'lamp.js'];

function loadDotEnv() {
  const env = {};
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return env;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

function getPublicConfig() {
  const fileEnv = loadDotEnv();
  const url =
    process.env.VITE_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    fileEnv.VITE_SUPABASE_URL ||
    fileEnv.SUPABASE_URL ||
    '';
  const anonKey =
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    fileEnv.VITE_SUPABASE_ANON_KEY ||
    fileEnv.SUPABASE_ANON_KEY ||
    '';

  return {
    SUPABASE_URL: url.trim(),
    SUPABASE_ANON_KEY: anonKey.trim(),
  };
}

function build() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  for (const file of ASSETS) {
    const src = path.join(SRC, file);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing required asset: src/${file}`);
    }
    fs.copyFileSync(src, path.join(DIST, file));
  }

  const srcAssets = path.join(SRC, 'assets');
  if (fs.existsSync(srcAssets)) {
    fs.cpSync(srcAssets, path.join(DIST, 'assets'), { recursive: true });
  }

  const cfg = getPublicConfig();
  if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
    console.warn('Warning: VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is empty. Set them in .env or Vercel Environment Variables.');
  }

  const envJs = `window.__ENV__ = ${JSON.stringify(cfg)};\n`;
  fs.writeFileSync(path.join(DIST, 'env.js'), envJs, 'utf8');

  console.log(`Build complete -> ${DIST}`);
  console.log(`Assets copied: ${ASSETS.join(', ')}, env.js`);
  console.log(`SUPABASE_URL configured: ${Boolean(cfg.SUPABASE_URL)}`);
  console.log(`SUPABASE_ANON_KEY configured: ${Boolean(cfg.SUPABASE_ANON_KEY)}`);
}

build();
