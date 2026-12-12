(() => {
  const CATS = ['Food', 'Transport', 'Education', 'Shopping', 'Entertainment', 'Bills', 'Health', 'Other'];
  const COL = ['#7A2338', '#C89B3C', '#2D7A56', '#C85A53', '#4A6FA5', '#8E6C88', '#A87C4F', '#6E6266'];
  const IC = {
    Overview: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
    Transactions: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3l4 4-4 4"/><path d="M20 7H4"/><path d="M8 21l-4-4 4-4"/><path d="M4 17h16"/></svg>',
    Budgets: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>',
    Analytics: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 16v-4"/><path d="M12 16V8"/><path d="M17 16v-7"/></svg>',
    Savings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l2.4 5.2 5.6.8-4 3.9.9 5.6L12 14.8l-4.9 2.7.9-5.6-4-3.9 5.6-.8z"/></svg>',
    Settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c0 .69.4 1.31 1.03 1.58.29.12.6.17.91.17H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    Admin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  };
  const PAGES = ['Overview', 'Transactions', 'Budgets', 'Analytics', 'Savings', 'Settings'];
  const nowInit = new Date();
  let calYear = nowInit.getFullYear();
  let calMonth = nowInit.getMonth();
  let calSelectedDate = `${nowInit.getFullYear()}-${String(nowInit.getMonth() + 1).padStart(2, '0')}-${String(nowInit.getDate()).padStart(2, '0')}`;
  const TIPS = [
    'Pay yourself first: move savings aside the day money arrives.',
    'Track every small purchase; chai and snacks add up.',
    'Cook twice, eat thrice. Meal prep cuts food costs.',
    'Check student discounts before buying software or travel.',
    'Review your budget every Sunday for two minutes.',
  ];

  const ENV = window.__ENV__ || {};
  const SUPABASE_URL = (ENV.SUPABASE_URL || '').trim();
  const SUPABASE_ANON_KEY = (ENV.SUPABASE_ANON_KEY || '').trim();
  const isConfigured =
    SUPABASE_URL.startsWith('http') &&
    !SUPABASE_URL.includes('your-project-ref') &&
    SUPABASE_ANON_KEY.length > 20 &&
    !SUPABASE_ANON_KEY.includes('your-supabase');

  const sb = isConfigured && window.supabase
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

  function getAuthRedirectUrl() {
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      return window.location.origin;
    }
    return (ENV.SITE_URL || '').trim() || window.location.origin;
  }

  let session = null;
  let demoMode = false;
  let needsProfileName = false;
  let needsUsername = false;
  let mustChangePassword = false;
  let isAdmin = false;
  let adminSearchUser = '';
  let adminLookupAcct = null;
  let adminTempPass = '';
  let adminStatusMsg = '';
  let adminErrorMsg = '';
  let authView = 'login'; // 'login' | 'signup' | 'forgot' | 'recovery'
  let forgotStep = 'request'; // 'request' | 'confirm' | 'verified'
  let forgotPrefillUsername = '';
  let forgotPrefillEmail = '';
  let resetIdentifier = '';
  let resendCooldown = 0;
  let resendTimer = null;
  let authError = '';
  let authSuccess = '';
  let authLoading = false;
  let authLampLit = false;
  let appLoading = true;
  let S = null; // { name, username, email, recoveryEmail, recoveryVerified, pendingRecoveryEmail, cur, budget, txs: [], budgets: {}, goals: [] }

  async function callEdgeFunction(fnName, payload, accessToken = null) {
    if (!isConfigured) throw new Error('Supabase is not configured.');
    const token = accessToken || SUPABASE_ANON_KEY;
    const res = await fetch(`${SUPABASE_URL}/functions/v1/${fnName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status}).`);
    }
    return data;
  }
  let page = 'Overview';
  let col = false;
  let rng = 'm6';
  let F = { q: '', c: '', t: '', d: '', o: 'new' };

  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const fm = (n) => {
    const c = (S && S.cur) || 'INR';
    const v = round2(n || 0);
    const hasDec = Math.abs(v % 1) > 0.001;
    const loc = { INR: 'en-IN', USD: 'en-US', EUR: 'de-DE' }[c] || 'en-IN';
    return new Intl.NumberFormat(loc, {
      style: 'currency',
      currency: c,
      minimumFractionDigits: hasDec ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(v);
  };
  const ds = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = () => ds(new Date());
  const isValidDate = (s) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
    const [y, m, d] = s.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  };
  const mk = (i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    return ds(d).slice(0, 7);
  };
  const mn = (k) => new Date(`${k}-15T00:00:00`).toLocaleString('en', { month: 'short' });
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const sum = (a, t) => round2(a.filter((x) => x.type === t).reduce((s, x) => s + Number(x.amount || 0), 0));
  const inM = (k) => (S?.txs || []).filter((x) => x.date.startsWith(k));

  let toastTimer;
  let toastExitTimer;
  function toast(msg, type = 'ok') {
    const root = $('toast-root');
    if (!root) return;
    clearTimeout(toastTimer);
    clearTimeout(toastExitTimer);
    root.innerHTML = `<div class="toast ${type}" role="status">${esc(msg)}</div>`;
    toastTimer = setTimeout(() => {
      const el = root.querySelector('.toast');
      if (!el) { root.innerHTML = ''; return; }
      el.classList.add('pf-toast-out');
      toastExitTimer = setTimeout(() => {
        root.innerHTML = '';
      }, 220);
    }, 3300);
  }

  function handleSupabaseError(err, fallbackMsg = 'Something went wrong.') {
    const msg = err?.message || fallbackMsg;
    if (/jwt|expired|not authenticated|invalid token|refresh_token/i.test(msg)) {
      session = null;
      S = null;
      authView = 'login';
      authError = 'Your session expired. Please sign in again.';
      render();
      return;
    }
    toast(msg, 'bad');
  }

  function requireUserId() {
    if (demoMode) return 'demo';
    if (!sb || !session?.user?.id) {
      session = null;
      S = null;
      authView = 'login';
      authError = 'Please sign in to continue.';
      render();
      return null;
    }
    return session.user.id;
  }

  /* ---------- Demo Data (strictly isolated from real user data) ---------- */
  function buildDemoState() {
    const t = [];
    const ex = [
      ['Groceries', 'Food', 900],
      ['Metro pass', 'Transport', 500],
      ['Textbooks', 'Education', 1800],
      ['Headphones', 'Shopping', 2200],
      ['Movie night', 'Entertainment', 600],
      ['Phone recharge', 'Bills', 399],
      ['Pharmacy', 'Health', 350],
      ['Canteen lunch', 'Food', 250],
      ['Cab ride', 'Transport', 320],
      ['Online course', 'Education', 1200],
    ];
    for (let i = 0; i < 6; i++) {
      const k = mk(i);
      t.push({ id: uid(), name: 'Monthly allowance', amount: 15000, type: 'income', cat: 'Other', date: `${k}-02`, desc: '' });
      if (i % 2 === 0) {
        t.push({ id: uid(), name: 'Freelance project', amount: 3000 + i * 400, type: 'income', cat: 'Other', date: `${k}-12`, desc: '' });
      }
      for (let j = 0; j < 5 + (i % 3); j++) {
        const e = ex[(i * 3 + j * 2) % ex.length];
        t.push({
          id: uid(),
          name: e[0],
          amount: e[2] + i * 40,
          type: 'expense',
          cat: e[1],
          date: `${k}-${String(4 + j * 4).padStart(2, '0')}`,
          desc: '',
        });
      }
    }
    t.forEach((x) => {
      if (x.date > today()) x.date = today();
    });
    return {
      name: 'Demo Student',
      email: 'demo@studentfinance.local',
      cur: 'INR',
      budget: 12000,
      txs: t,
      budgets: { Food: 3000, Transport: 1200, Education: 2500, Shopping: 2000, Entertainment: 1000 },
      goals: [{ id: uid(), name: 'New laptop', target: 60000, saved: 15000, date: '2027-06-30' }],
    };
  }

  /* ---------- Supabase Data Loading ---------- */
  let loadingUserId = null;
  let loadUserPromise = null;

  async function loadUserData(activeSession) {
    if (!sb || !activeSession?.user?.id) return;
    if (loadUserPromise && loadingUserId === activeSession.user.id) {
      return await loadUserPromise;
    }

    const user = activeSession.user;
    if (user.app_metadata?.must_change_password === true) {
      mustChangePassword = true;
      isAdmin = false;
      S = null;
      appLoading = false;
      loadingUserId = null;
      loadUserPromise = null;
      render();
      return;
    }
    mustChangePassword = false;
    loadingUserId = user.id;
    appLoading = true;
    render();

    loadUserPromise = (async () => {
      try {
        let { data: profile, error: pErr } = await sb
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();

        if (pErr) throw pErr;

        if (!profile) {
          try {
            const st = await callEdgeFunction('complete-password-change', { action: 'status' }, activeSession.access_token);
            if (st?.mustChangePassword) {
              mustChangePassword = true;
              isAdmin = false;
              S = null;
              return;
            }
          } catch {
            // If status check is unavailable, fail closed by not unlocking dashboard
            mustChangePassword = true;
            isAdmin = false;
            S = null;
            return;
          }
          // Missing profile for an unlocked legacy user: route to server-side set-username
          needsUsername = true;
          S = { name: (user.user_metadata?.display_name || '').trim() || 'Student', username: '', email: user.email || '', cur: 'INR', budget: 0, txs: [], budgets: {}, goals: [] };
          return;
        }
        if (profile?.password_change_required) {
          mustChangePassword = true;
          isAdmin = false;
          S = null;
          return;
        }

        const [txRes, budRes, goalRes] = await Promise.all([
          sb.from('transactions').select('*').eq('user_id', user.id).order('date', { ascending: false }),
          sb.from('category_budgets').select('*').eq('user_id', user.id),
          sb.from('savings_goals').select('*').eq('user_id', user.id).order('created_at', { ascending: true }),
        ]);

        if (txRes.error) throw txRes.error;
        if (budRes.error) throw budRes.error;
        if (goalRes.error) throw goalRes.error;

        if (session?.user?.id !== user.id) return;

        const budgetsMap = {};
        for (const b of budRes.data || []) {
          budgetsMap[b.category] = Number(b.monthly_limit);
        }

        const displayEmail =
          profile.recovery_email ||
          (user.email && !user.email.endsWith('@users.pennyflow.internal') ? user.email : '');

        needsProfileName = !(profile.display_name || '').trim();
        needsUsername = !(profile.username || '').trim();
        S = {
          name: (profile.display_name || '').trim() || 'Student',
          username: (profile.username || '').trim(),
          email: displayEmail,
          recoveryEmail: profile.recovery_email || '',
          recoveryVerified: Boolean(profile.recovery_email_verified),
          pendingRecoveryEmail: profile.pending_recovery_email || '',
          cur: profile.currency || 'INR',
          budget: Number(profile.monthly_budget || 0),
          txs: (txRes.data || []).map((x) => ({
            id: x.id,
            name: x.name,
            amount: Number(x.amount),
            type: x.type,
            cat: x.category,
            date: x.date,
            desc: x.description || '',
          })),
          budgets: budgetsMap,
          goals: (goalRes.data || []).map((g) => ({
            id: g.id,
            name: g.name,
            target: Number(g.target_amount),
            saved: Number(g.saved_amount || 0),
            date: g.target_date || '',
          })),
        };
        try {
          await callEdgeFunction('admin-recovery', { action: 'check' }, activeSession.access_token);
          isAdmin = true;
        } catch {
          isAdmin = false;
        }
      } catch (err) {
        handleSupabaseError(err, 'Failed to load your financial data.');
      } finally {
        appLoading = false;
        loadingUserId = null;
        loadUserPromise = null;
        render();
      }
    })();

    return await loadUserPromise;
  }

  /* ---------- Modal & UI Helpers ---------- */
  function openM(h) {
    $('m').innerHTML = `<div>${h}</div>`;
    $('m').classList.add('o');
  }
  function closeM() {
    $('m').classList.remove('o');
  }
  $('m').onclick = (e) => {
    if (e.target.id === 'm') closeM();
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeM();
  });

  function confirmM(msg, fn) {
    window._cf = fn;
    openM(
      `<h2>Are you sure?</h2><p class="mut">${esc(msg)}</p><div class="row"><button class="btn d" id="cf-btn">Confirm</button><button class="btn g" id="cf-cancel">Cancel</button></div>`
    );
    $('cf-cancel').onclick = closeM;
    $('cf-btn').onclick = async () => {
      closeM();
      await window._cf();
    };
  }

  const bc = (p) => (p >= 100 ? 'var(--bad)' : p >= 80 ? 'var(--warn)' : 'var(--ok)');
  const prog = (p, c) =>
    `<div class="bar"><i data-w="${Math.min(100, Math.max(0, p))}" style="background:${c || 'linear-gradient(90deg,var(--p),var(--s))'}"></i></div>`;
  const empty = (m) => `<div class="empty"><div class="e">🪙</div><p>${esc(m)}</p></div>`;

  function txRow(x, act) {
    return `<div class="tx"><div><div class="n">${esc(x.name)}</div><div class="mut"><span class="pill">${esc(x.cat)}</span> ${new Date(`${x.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div></div><div class="row"><b class="${x.type === 'income' ? 'inc' : 'exp'}">${x.type === 'income' ? '+' : '−'}${fm(x.amount)}</b>${act ? `<button class="btn g sm" aria-label="Edit" data-edit-tx="${esc(x.id)}">✎</button><button class="btn g sm" aria-label="Delete" data-del-tx="${esc(x.id)}">🗑</button>` : ''}</div></div>`;
  }

  /* ---------- Charts ---------- */
  function bars(keys, series, h = 190) {
    const w = Math.max(300, keys.length * 60);
    const mx = Math.max(1, ...series.flat().map(Math.abs));
    const bw = Math.min(20, w / keys.length / 3);
    let o = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Bar chart">`;
    keys.forEach((k, i) => {
      const cx = ((i + 0.5) * w) / keys.length;
      series.forEach((s, j) => {
        const v = Math.max(0, s[i]);
        const bh = (v / mx) * (h - 30);
        o += `<rect class="pf-bar-rect" style="animation-delay:${i * 45 + j * 25}ms" x="${cx + (j ? 2 : -bw - 2)}" y="${h - 20 - bh}" width="${bw}" height="${bh}" rx="4" fill="${j ? '#C89B3C' : '#7A2338'}"><title>${fm(v)}</title></rect>`;
      });
      o += `<text x="${cx}" y="${h - 4}" text-anchor="middle">${esc(k)}</text>`;
    });
    return `${o}</svg>`;
  }

  function donut(data) {
    const tot = round2(data.reduce((s, d) => s + d.v, 0));
    if (!tot) return empty('No expenses in this period.');
    let a = 0;
    const r = 52;
    const c = 2 * Math.PI * r;
    let o = '<svg viewBox="0 0 140 140" width="160" role="img" aria-label="Expense donut chart"><g transform="rotate(-90 70 70)">';
    data.forEach((d, idx) => {
      const l = (d.v / tot) * c;
      o += `<circle class="pf-donut-seg" style="animation-delay:${idx * 55}ms" cx="70" cy="70" r="${r}" fill="none" stroke="${d.c}" stroke-width="18" stroke-dasharray="${l} ${c - l}" stroke-dashoffset="${-a}"><title>${esc(d.n)}: ${fm(d.v)}</title></circle>`;
      a += l;
    });
    return `<div class="row" style="justify-content:center">${o}</g><text x="70" y="74" text-anchor="middle" style="fill:var(--t);font-size:12px;font-weight:700">${fm(tot)}</text></svg><div class="legend">${data.map((d) => `<div><span><i style="background:${d.c}"></i>${esc(d.n)} · ${fm(d.v)}</span></div>`).join('')}</div></div>`;
  }

  function line(keys, vals, h = 170) {
    const w = Math.max(300, keys.length * 60);
    const mx = Math.max(1, ...vals.map(Math.abs));
    const pts = vals.map((v, i) => [((i + 0.5) * w) / keys.length, h - 30 - (Math.max(0, v) / mx) * (h - 50)]);
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Savings trend"><polyline class="pf-line-path" fill="none" stroke="#2D7A56" stroke-width="3" points="${pts.map((p) => p.join(',')).join(' ')}"/>${pts
      .map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#2D7A56"><title>${fm(vals[i])}</title></circle><text x="${p[0]}" y="${h - 6}" text-anchor="middle">${esc(keys[i])}</text>`)
      .join('')}</svg>`;
  }

  function catData(txs) {
    return CATS.map((n, i) => ({
      n,
      c: COL[i],
      v: round2(txs.filter((x) => x.type === 'expense' && x.cat === n).reduce((s, x) => s + Number(x.amount), 0)),
    })).filter((d) => d.v > 0);
  }

  /* ---------- Interactive Overview Calendar ---------- */
  function calDateLabel(dateStr) {
    const t = today();
    if (dateStr === t) return 'Today';
    const ydt = new Date();
    ydt.setDate(ydt.getDate() - 1);
    if (dateStr === ds(ydt)) return 'Yesterday';
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function renderCalendarInner() {
    const tStr = today();
    const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    const firstDow = (new Date(calYear, calMonth, 1).getDay() + 6) % 7; // Mon=0..Sun=6
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const ymPrefix = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-`;

    const dayMap = {};
    S.txs.forEach((x) => {
      if (x.date && x.date.startsWith(ymPrefix)) {
        if (!dayMap[x.date]) dayMap[x.date] = { inc: false, exp: false };
        if (x.type === 'income') dayMap[x.date].inc = true;
        else dayMap[x.date].exp = true;
      }
    });

    let cells = '';
    for (let i = 0; i < firstDow; i++) cells += '<div class="pf-cal-pad" aria-hidden="true"></div>';
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${ymPrefix}${String(d).padStart(2, '0')}`;
      const flags = dayMap[dateStr];
      const cls = ['pf-cal-day', dateStr === tStr ? 'today' : '', dateStr === calSelectedDate ? 'selected' : ''].filter(Boolean).join(' ');
      const dots = flags
        ? `${flags.inc ? '<i class="pf-cal-dot inc"></i>' : ''}${flags.exp ? '<i class="pf-cal-dot exp"></i>' : ''}`
        : '';
      cells += `<button type="button" class="${cls}" data-cal-date="${dateStr}" aria-pressed="${dateStr === calSelectedDate ? 'true' : 'false'}" aria-label="${dateStr}">${d}<span class="pf-cal-dots" aria-hidden="true">${dots}</span></button>`;
    }

    const selTxs = S.txs.filter((x) => x.date === calSelectedDate);
    const selInc = sum(selTxs, 'income');
    const selExp = sum(selTxs, 'expense');
    const selNet = round2(selInc - selExp);

    return `<div class="pf-cal-layout">
  <div>
    <div class="pf-cal-head">
      <div><h2 style="margin:0">Activity Calendar</h2><div class="mut" style="font-size:12px">${esc(monthLabel)}</div></div>
      <div class="pf-cal-nav">
        <button type="button" class="btn g sm" id="cal-prev" aria-label="Previous month">‹</button>
        <button type="button" class="btn g sm" id="cal-today">Today</button>
        <button type="button" class="btn g sm" id="cal-next" aria-label="Next month">›</button>
      </div>
    </div>
    <div class="pf-cal-weekdays"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div>
    <div class="pf-cal-grid">${cells}</div>
  </div>
  <div class="pf-cal-detail">
    <div class="row sp"><b>${esc(calDateLabel(calSelectedDate))}</b><span class="mut">${selTxs.length} ${selTxs.length === 1 ? 'transaction' : 'transactions'}</span></div>
    <div class="pf-cal-stats">
      <div class="pf-cal-stat"><span>Income</span><b class="inc">+${fm(selInc)}</b></div>
      <div class="pf-cal-stat"><span>Expenses</span><b class="exp">−${fm(selExp)}</b></div>
      <div class="pf-cal-stat"><span>Net</span><b class="${selNet >= 0 ? 'inc' : 'exp'}">${selNet >= 0 ? '+' : '−'}${fm(Math.abs(selNet))}</b></div>
    </div>
    <div>${selTxs.map((x) => txRow(x, false)).join('') || empty('No transactions on this date.')}</div>
  </div>
</div>`;
  }

  /* ---------- Dashboard Views ---------- */
  function overview() {
    const k = mk(0);
    const pk = mk(1);
    const m = inM(k);
    const pm = inM(pk);
    const inc = sum(m, 'income');
    const ex = sum(m, 'expense');
    const pi = sum(pm, 'income');
    const pe = sum(pm, 'expense');
    const bal = round2(sum(S.txs, 'income') - sum(S.txs, 'expense'));
    const sav = round2(inc - ex);

    const cmp = (a, b, bad) => {
      if (!b) return '<span class="mut">no prior data</span>';
      const p = Math.round(((a - b) / b) * 100);
      return `<span style="color:${(p > 0) !== !!bad ? 'var(--ok)' : 'var(--bad)'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p)}% vs last month</span>`;
    };
    const card = (l, v, ic, c) =>
      `<div class="card"><div class="row sp"><span class="mut">${l}</span><span class="pf-stat-ic">${ic}</span></div><div class="big" data-count-val="${v}">${fm(v)}</div><div class="mut">${c}</div></div>`;

    const keys = [5, 4, 3, 2, 1, 0].map(mk);
    const hl = S.budget ? (ex / S.budget) * 100 : 0;
    const hs = hl < 70 ? ['Healthy', 'var(--ok)'] : hl < 100 ? ['Watch out', 'var(--warn)'] : ['Overspent', 'var(--bad)'];

    const bl =
      Object.keys(S.budgets)
        .map((c) => {
          const sp = round2(m.filter((x) => x.type === 'expense' && x.cat === c).reduce((s, x) => s + Number(x.amount), 0));
          const limit = S.budgets[c];
          const p = (sp / limit) * 100;
          const rem = round2(limit - sp);
          return `<div><div class="row sp"><span>${esc(c)}</span><span class="mut">${rem >= 0 ? fm(rem) + ' left' : fm(Math.abs(rem)) + ' over'}</span></div>${prog(p, bc(p))}</div>`;
        })
        .join('') || empty('No category budgets yet.');

    const h = new Date().getHours();
    return `<div class="pf-hero-card">
  <div>
    <h2>${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, ${esc(S.name)}! 👋</h2>
    <p class="pf-hero-sub">${S.txs.length ? TIPS[new Date().getDate() % TIPS.length] : 'Your account is ready with ₹0 balance. Add your first income or expense to get started.'}</p>
  </div>
  <div class="pf-hero-bal">
    <div class="pf-hero-lbl">Total Balance</div>
    <div class="pf-hero-num" data-count-val="${bal}">${fm(bal)}</div>
    <span class="pf-hero-pill">${sav >= 0 ? 'Saved' : 'Overspent'} ${fm(Math.abs(sav))} this month</span>
  </div>
</div>
<div class="grid g4">${card('Total Balance', bal, '💼', 'All time')}${card('Monthly Income', inc, '📥', cmp(inc, pi))}${card('Monthly Expenses', ex, '📤', cmp(ex, pe, 1))}${card('Monthly Savings', sav, '🐷', sav >= 0 ? 'Nice, you saved this month' : 'Spending exceeds income')}</div>
<div class="grid g2" style="margin-top:16px">
  <div class="card pf-cal-card" id="pf-cal-card">${renderCalendarInner()}</div>
  <div class="card"><h2>Income vs Expenses</h2><div class="legend"><span><i style="background:#7A2338"></i>Income</span><span><i style="background:#C89B3C"></i>Expense</span></div><div class="sw">${bars(keys.map(mn), [keys.map((q) => sum(inM(q), 'income')), keys.map((q) => sum(inM(q), 'expense'))])}</div></div>
  <div class="card"><h2>Expense breakdown</h2>${donut(catData(m))}</div>
  <div class="card"><div class="row sp"><h2>Recent transactions</h2><button class="btn g sm" data-nav="Transactions">View all</button></div>${[...S.txs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map((x) => txRow(x, false)).join('') || empty('No transactions yet.')}</div>
  <div class="card"><h2>Budget overview</h2>${bl}</div>
  <div class="card"><h2>Spending health</h2><div class="big" style="color:${hs[1]}">${hs[0]}</div><div class="mut">${S.budget ? Math.round(hl) + '% of your ' + fm(S.budget) + ' monthly budget used' : 'Set a monthly budget in Budgets'}</div>${prog(hl, hs[1])}</div>
</div>`;
  }

  function filteredTxs() {
    const l = S.txs.filter(
      (x) =>
        (!F.q || (x.name + ' ' + x.desc).toLowerCase().includes(F.q.toLowerCase())) &&
        (!F.c || x.cat === F.c) &&
        (!F.t || x.type === F.t) &&
        (!F.d || x.date === F.d)
    );
    l.sort((a, b) => (F.o === 'new' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
    return l;
  }

  function tlist(l) {
    return l.map((x) => txRow(x, true)).join('') || (S.txs.length ? empty('No transactions match your filters.') : empty('No transactions yet. Add your first income or expense!'));
  }

  function txs() {
    const l = filteredTxs();
    const m = inM(mk(0));
    return `<div class="row sp" style="margin-bottom:14px"><div class="mut">This month: <span class="inc">+${fm(sum(m, 'income'))}</span> · −${fm(sum(m, 'expense'))}</div><div class="fab"><button class="btn" id="btn-add-inc">+ Income</button><button class="btn" id="btn-add-exp">+ Expense</button></div></div>
<div class="card" style="margin-bottom:14px"><div class="grid g4" style="gap:10px"><input id="fq" placeholder="Search…" value="${esc(F.q)}" aria-label="Search"><select id="fc" aria-label="Category"><option value="">All categories</option>${CATS.map((c) => `<option ${F.c === c ? 'selected' : ''}>${c}</option>`).join('')}</select><select id="ft" aria-label="Type"><option value="">Income & expense</option><option value="income" ${F.t === 'income' ? 'selected' : ''}>Income</option><option value="expense" ${F.t === 'expense' ? 'selected' : ''}>Expense</option></select><input id="fd" type="date" aria-label="Date" value="${esc(F.d)}"><select id="fo" aria-label="Sort"><option value="new" ${F.o === 'new' ? 'selected' : ''}>Newest first</option><option value="old" ${F.o === 'old' ? 'selected' : ''}>Oldest first</option></select></div></div>
<div class="card" id="tl">${tlist(l)}</div>`;
  }

  function budgets() {
    const m = inM(mk(0));
    const ex = sum(m, 'expense');
    const p = S.budget ? (ex / S.budget) * 100 : 0;
    const rows = Object.keys(S.budgets)
      .map((c) => {
        const sp = round2(m.filter((x) => x.type === 'expense' && x.cat === c).reduce((s, x) => s + Number(x.amount), 0));
        const b = S.budgets[c];
        const q = (sp / b) * 100;
        const rem = round2(b - sp);
        return `<div class="card"><div class="row sp"><b>${esc(c)}</b><span><button class="btn g sm" data-edit-b="${esc(c)}">✎</button> <button class="btn g sm" data-del-b="${esc(c)}">🗑</button></span></div>${prog(q, bc(q))}<div class="row sp mut"><span>${fm(sp)} of ${fm(b)}</span><span>${Math.round(q)}%</span></div><div style="font-size:13px;color:${bc(q)}">${q >= 100 ? 'Exceeded by ' + fm(Math.abs(rem)) : q >= 80 ? 'Close to the limit, only ' + fm(rem) + ' left' : fm(rem) + ' remaining, on track'}</div></div>`;
      })
      .join('');
    return `<div class="card" style="margin-bottom:16px"><div class="row sp"><h2>Overall monthly budget</h2><button class="btn sm" id="btn-edit-ob">Edit</button></div><div class="big">${fm(S.budget)}</div>${prog(p, bc(p))}<div class="row sp mut"><span>Spent ${fm(ex)}</span><span>${S.budget ? Math.round(p) + '% used · ' + (S.budget >= ex ? fm(S.budget - ex) + ' left' : fm(ex - S.budget) + ' over') : 'No budget set'}</span></div></div>
<div class="row sp" style="margin-bottom:12px"><h2 style="margin:0">Category budgets</h2><button class="btn" id="btn-add-b">+ Add budget</button></div><div class="grid g2">${rows || '<div class="card">' + empty('No category budgets. Add one to stay on track.') + '</div>'}</div>`;
  }

  function range() {
    const n = new Date();
    const y = n.getFullYear();
    let a;
    let b = today();
    if (rng === 'm1') a = `${mk(0)}-01`;
    else if (rng === 'lm') {
      const lm = mk(1);
      const [ly, lmon] = lm.split('-').map(Number);
      const lastDay = new Date(ly, lmon, 0).getDate();
      a = `${lm}-01`;
      b = `${lm}-${String(lastDay).padStart(2, '0')}`;
    } else if (rng === 'm3') a = `${mk(2)}-01`;
    else if (rng === 'm6') a = `${mk(5)}-01`;
    else a = `${y}-01-01`;
    return [a, b];
  }

  function analytics() {
    const [a, b] = range();
    const l = S.txs.filter((x) => x.date >= a && x.date <= b);
    const ex = l.filter((x) => x.type === 'expense');
    const days = Math.max(1, Math.round((Math.min(new Date(), new Date(`${b}T00:00:00`)) - new Date(`${a}T00:00:00`)) / 864e5) + 1);
    const keys = [...new Set(l.map((x) => x.date.slice(0, 7)))].sort();
    const ek = keys.length ? keys : [mk(0)];
    const cd = catData(l).sort((p, q) => q.v - p.v);
    const wk = [3, 2, 1, 0].map((i) => {
      const e = new Date();
      e.setDate(e.getDate() - i * 7);
      const s = new Date(e);
      s.setDate(s.getDate() - 6);
      return [ds(s), ds(e)];
    });
    const R = [
      ['m1', 'This month'],
      ['lm', 'Last month'],
      ['m3', 'Last 3 months'],
      ['m6', 'Last 6 months'],
      ['y', 'This year'],
    ];
    const st = (t, v) => `<div class="card"><span class="mut">${t}</span><div class="big" style="font-size:20px">${v}</div></div>`;
    const totalInc = sum(l, 'income');
    const totalExp = sum(l, 'expense');
    const netSav = round2(totalInc - totalExp);

    return `<div class="row" style="margin-bottom:14px">${R.map((r) => `<button class="btn ${rng === r[0] ? '' : 'g'} sm" data-rng="${r[0]}">${r[1]}</button>`).join('')}</div>
<div class="grid g4">${st('Highest category', cd[0] ? esc(cd[0].n) + ' · ' + fm(cd[0].v) : '—')}${st('Avg daily spending', fm(totalExp / days))}${st('Transactions', l.length)}${st('Net savings', fm(netSav))}</div>
<div class="grid g2" style="margin-top:16px"><div class="card"><h2>Income vs expense</h2><div class="sw">${bars(ek.map(mn), [ek.map((k) => sum(l.filter((x) => x.date.startsWith(k)), 'income')), ek.map((k) => sum(l.filter((x) => x.date.startsWith(k)), 'expense'))])}</div></div>
<div class="card"><h2>Category breakdown</h2>${donut(cd)}</div>
<div class="card"><h2>Weekly spending (last 4 weeks)</h2><div class="sw">${bars(['3w ago', '2w ago', 'Last wk', 'This wk'], [wk.map((w) => round2(S.txs.filter((x) => x.type === 'expense' && x.date >= w[0] && x.date <= w[1]).reduce((s, x) => s + Number(x.amount), 0)))])}</div></div>
<div class="card"><h2>Monthly savings trend</h2><div class="sw">${line(ek.map(mn), ek.map((k) => { const m = l.filter((x) => x.date.startsWith(k)); return round2(sum(m, 'income') - sum(m, 'expense')); }))}</div></div>
<div class="card"><h2>Summary</h2><p>Income <b class="inc">${fm(totalInc)}</b><br>Expenses <b>${fm(totalExp)}</b><br>Saved <b>${fm(netSav)}</b></p></div></div>`;
  }

  function savings() {
    const g = S.goals
      .map((x) => {
        const rawP = x.target > 0 ? (x.saved / x.target) * 100 : 0;
        const p = Math.min(100, Math.max(0, rawP));
        const rem = Math.max(0, round2(x.target - x.saved));
        return `<div class="card"><div class="row sp"><b>${esc(x.name)}</b><span><button class="btn g sm" aria-label="Edit goal" data-edit-g="${esc(x.id)}">✎</button> <button class="btn g sm" aria-label="Delete goal" data-del-g="${esc(x.id)}">🗑</button></span></div><div class="big">${Math.round(rawP)}%</div>${prog(p)}<div class="row sp mut"><span>${fm(x.saved)} of ${fm(x.target)}</span><span>${fm(rem)} to go</span></div><div class="row sp" style="margin-top:10px;align-items:center"><span class="mut">Target: ${x.date ? new Date(`${x.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'no date'}</span><button type="button" class="btn sm" data-add-g="${esc(x.id)}" ${rem <= 0 ? 'disabled' : ''}>${rem <= 0 ? 'Goal Reached ✓' : '+ Add Money'}</button></div><p style="font-size:13px;margin:8px 0 0">${rawP >= 100 ? '🎉 Goal reached!' : rawP >= 50 ? 'Over halfway, keep going!' : 'Every contribution counts.'}</p></div>`;
      })
      .join('');
    return `<div class="row sp" style="margin-bottom:12px"><h2 style="margin:0">Savings goals</h2><button class="btn" id="btn-add-g">+ New goal</button></div><div class="grid g2">${g || '<div class="card">' + empty('No goals yet. Start saving for something you want!') + '</div>'}</div>`;
  }

  function settings() {
    const recStatus = S.recoveryEmail
      ? S.recoveryVerified
        ? `<span class="inc">Verified: ${esc(S.recoveryEmail)}</span>`
        : `<span class="mut">Unverified: ${esc(S.recoveryEmail)}</span>`
      : '<span class="mut">No verified recovery email set</span>';
    const pendingBox = S.pendingRecoveryEmail
      ? `<div class="alert info-box" style="margin-top:12px">
  Pending verification: <b>${esc(S.pendingRecoveryEmail)}</b>${S.recoveryEmail && S.recoveryVerified ? ' (your existing verified email remains active until you verify this one)' : ''}
  <form id="rec-verify-form" class="row" style="margin-top:10px" novalidate>
    <input id="rec-otp" type="text" inputmode="numeric" pattern="\\d{6}" maxlength="6" placeholder="6-digit code" style="flex:1" required>
    <button type="submit" class="btn sm" id="btn-rec-verify">Verify</button>
  </form>
</div>`
      : '';

    return `<div class="grid g2"><div class="card"><h2>Profile & Preferences</h2>
<form id="settings-form" novalidate>
<label for="s1">Display name</label><input id="s1" value="${esc(S.name)}" autocomplete="name" required>
<label>Username</label><input value="${S.username ? '@' + esc(S.username) : 'Not set'}" disabled>
<label for="s2">Currency</label><select id="s2">${[['INR', '₹ Indian Rupee'], ['USD', '$ US Dollar'], ['EUR', '€ Euro']].map((c) => `<option value="${c[0]}" ${S.cur === c[0] ? 'selected' : ''}>${c[1]}</option>`).join('')}</select>
<label>Theme</label><input value="Warm Ivory & Burgundy" disabled>
<div class="row" style="margin-top:16px"><button type="submit" class="btn" id="btn-save-settings">Save profile</button></div>
</form></div>
<div class="card"><h2>Recovery Email (Optional)</h2>
<p class="mut" style="margin-top:0">Used only if you forget your password. Status: ${recStatus}</p>
${demoMode ? '<p class="mut">Disabled in Demo Mode.</p>' : `<form id="rec-request-form" novalidate>
<label for="rec-email">${S.recoveryEmail ? 'Change recovery email' : 'Add recovery email'}</label>
<input id="rec-email" type="email" autocomplete="email" spellcheck="false" placeholder="student@college.edu" required>
<div class="row" style="margin-top:12px"><button type="submit" class="btn sm" id="btn-rec-request">Send verification code</button></div>
</form>${pendingBox}`}
<h2 style="margin-top:22px">Account & Data</h2><p class="mut">${demoMode ? 'You are currently exploring Demo Mode. Sign in to save data to your personal cloud account.' : 'Your financial data is securely stored in your personal Supabase account.'}</p>
<div class="row" style="margin-top:12px">
${demoMode ? `<button class="btn" id="btn-exit-demo">Sign in / Create Account</button>` : `<button class="btn g" id="btn-logout-settings">Log out</button>`}
${!demoMode && isAdmin ? `<button class="btn" data-nav="Admin">Open Admin Panel</button>` : ''}
<button class="btn d" id="btn-clear-all">Clear all data</button>
</div></div></div>`;
  }

  function admin() {
    if (demoMode || !isAdmin) {
      return `<div class="card"><h2>Access Denied</h2><p class="mut">Administrator access is restricted to authorized accounts.</p></div>`;
    }
    const errBox = adminErrorMsg ? `<div class="alert err-box" role="alert">${esc(adminErrorMsg)}</div>` : '';
    const okBox = adminStatusMsg ? `<div class="alert ok-box" role="status">${esc(adminStatusMsg)}</div>` : '';
    const acctBox = adminLookupAcct
      ? `<div class="card" style="margin-top:16px">
  <h2>Student Account Found</h2>
  <div class="pf-add-summary" style="margin-top:10px">
    <div class="row sp"><span>Username</span><b>@${esc(adminLookupAcct.username)}</b></div>
    <div class="row sp mut" style="margin-top:6px"><span>Display Name</span><span>${esc(adminLookupAcct.displayName)}</span></div>
    <div class="row sp mut" style="margin-top:6px"><span>Recovery Email</span><span>${adminLookupAcct.recoveryEmail ? `${esc(adminLookupAcct.recoveryEmail)} (${adminLookupAcct.recoveryEmailVerified ? 'Verified' : 'Unverified'})` : 'Not set'}</span></div>
  </div>
  <label style="display:flex;align-items:center;gap:8px;cursor:pointer;margin-top:12px">
    <input type="checkbox" id="adm-verified-chk" style="width:auto;min-height:auto">
    <span>I have verified this student's identity and want to issue a one-time temporary password.</span>
  </label>
  <div class="row" style="margin-top:14px">
    <button type="button" class="btn" id="adm-gen-btn" disabled>Generate Temporary Password</button>
  </div>
</div>`
      : '';
    const tempBox = adminTempPass
      ? `<div class="card" style="margin-top:16px;border-color:var(--s)">
  <h2>One-Time Temporary Password</h2>
  <p class="mut" style="margin-top:0">Share this securely with the student. It will not be shown again once you leave this page, and the student will be forced to set a new password upon login.</p>
  <div class="row" style="gap:10px;align-items:center">
    <input id="adm-temp-val" type="text" readonly value="${esc(adminTempPass)}" style="font-family:ui-monospace,monospace;font-weight:700;letter-spacing:.04em">
    <button type="button" class="btn" id="adm-copy-btn">Copy Password</button>
  </div>
</div>`
      : '';

    return `<div class="card">
  <h2>Administrator Password Recovery</h2>
  <p class="mut" style="margin-top:0">Look up a student account by username to issue a temporary password. Student financial records are never exposed here.</p>
  ${errBox}${okBox}
  <form id="admin-lookup-form" class="row" style="gap:10px;align-items:flex-end" novalidate>
    <div style="flex:1;min-width:200px">
      <label for="adm-username">Student Username</label>
      <input id="adm-username" type="text" pattern="[a-zA-Z0-9_]{3,24}" spellcheck="false" autocapitalize="none" placeholder="e.g. aarav_24" value="${esc(adminSearchUser)}" required>
    </div>
    <button type="submit" class="btn" id="adm-search-btn">Search Student</button>
  </form>
</div>
${acctBox}
${tempBox}`;
  }

  /* ---------- CRUD Modals ---------- */
  function txForm(id, type) {
    const x = S.txs.find((t) => t.id === id) || { type: type || 'expense', name: '', amount: '', cat: 'Food', date: today(), desc: '' };
    openM(`<form id="tx-form" novalidate><h2>${id ? 'Edit' : 'Add'} transaction</h2>
<label for="f1">Name</label><input id="f1" value="${esc(x.name)}" required><div class="err" id="e1"></div>
<div class="row"><div style="flex:1"><label for="f2">Amount</label><input id="f2" type="number" min="0.01" step="0.01" value="${x.amount}" required><div class="err" id="e2"></div></div>
<div style="flex:1"><label for="f3">Type</label><select id="f3"><option value="expense" ${x.type === 'expense' ? 'selected' : ''}>Expense</option><option value="income" ${x.type === 'income' ? 'selected' : ''}>Income</option></select></div></div>
<div class="row"><div style="flex:1"><label for="f4">Category</label><select id="f4">${CATS.map((c) => `<option ${x.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
<div style="flex:1"><label for="f5">Date</label><input id="f5" type="date" value="${esc(x.date)}" required><div class="err" id="e5"></div></div></div>
<label for="f6">Description (optional)</label><textarea id="f6" rows="2">${esc(x.desc)}</textarea>
<div class="row" style="margin-top:14px"><button type="submit" class="btn" id="tx-save-btn">Save</button><button type="button" class="btn g" id="tx-cancel-btn">Cancel</button></div></form>`);
    $('f1').focus();
    $('tx-cancel-btn').onclick = closeM;
    $('tx-form').onsubmit = async (e) => {
      e.preventDefault();
      await saveTx(id || '');
    };
  }

  async function saveTx(id) {
    const uidVal = requireUserId();
    if (!uidVal) return;
    const n = $('f1').value.trim();
    const a = round2(parseFloat($('f2').value));
    const d = $('f5').value;
    let ok = true;
    $('e1').textContent = n ? '' : ((ok = false), 'Name is required');
    $('e2').textContent = Number.isFinite(a) && a > 0 ? '' : ((ok = false), 'Amount must be greater than zero');
    $('e5').textContent = isValidDate(d) ? '' : ((ok = false), 'Enter a valid date');
    if (!ok) return;

    const payload = {
      name: n,
      amount: a,
      type: $('f3').value === 'income' ? 'income' : 'expense',
      category: $('f4').value,
      date: d,
      description: $('f6').value.trim(),
    };

    const btn = $('tx-save-btn');
    btn.disabled = true;
    btn.textContent = 'Saving…';

    try {
      if (demoMode) {
        const o = { id: id || uid(), name: payload.name, amount: payload.amount, type: payload.type, cat: payload.category, date: payload.date, desc: payload.description };
        if (id) S.txs = S.txs.map((t) => (t.id === id ? o : t));
        else S.txs.unshift(o);
      } else if (id) {
        const { data, error } = await sb.from('transactions').update(payload).eq('id', id).eq('user_id', uidVal).select().single();
        if (error) throw error;
        const updated = { id: data.id, name: data.name, amount: Number(data.amount), type: data.type, cat: data.category, date: data.date, desc: data.description || '' };
        S.txs = S.txs.map((t) => (t.id === id ? updated : t));
      } else {
        const { data, error } = await sb.from('transactions').insert({ ...payload, user_id: uidVal }).select().single();
        if (error) throw error;
        S.txs.unshift({ id: data.id, name: data.name, amount: Number(data.amount), type: data.type, cat: data.category, date: data.date, desc: data.description || '' });
      }
      closeM();
      toast(id ? 'Transaction updated.' : 'Transaction added.');
      render();
    } catch (err) {
      handleSupabaseError(err, 'Could not save transaction.');
      btn.disabled = false;
      btn.textContent = 'Save';
    }
  }

  function delTx(id) {
    confirmM('This transaction will be permanently deleted.', async () => {
      const uidVal = requireUserId();
      if (!uidVal) return;
      try {
        if (!demoMode) {
          const { error } = await sb.from('transactions').delete().eq('id', id).eq('user_id', uidVal);
          if (error) throw error;
        }
        S.txs = S.txs.filter((t) => t.id !== id);
        toast('Transaction deleted.');
        render();
      } catch (err) {
        handleSupabaseError(err, 'Could not delete transaction.');
      }
    });
  }

  function oForm() {
    openM(`<form id="ob-form" novalidate><h2>Overall monthly budget</h2><label for="b1">Amount</label><input id="b1" type="number" min="0.01" step="0.01" value="${S.budget || ''}" required><div class="err" id="e1"></div><div class="row" style="margin-top:14px"><button type="submit" class="btn" id="ob-save">Save</button><button type="button" class="btn g" id="ob-cancel">Cancel</button></div></form>`);
    $('b1').focus();
    $('ob-cancel').onclick = closeM;
    $('ob-form').onsubmit = async (e) => {
      e.preventDefault();
      const uidVal = requireUserId();
      if (!uidVal) return;
      const v = round2(parseFloat($('b1').value));
      if (!(Number.isFinite(v) && v > 0)) {
        $('e1').textContent = 'Enter an amount above zero';
        return;
      }
      const btn = $('ob-save');
      btn.disabled = true;
      btn.textContent = 'Saving…';
      try {
        if (!demoMode) {
          const { error } = await sb.from('profiles').update({ monthly_budget: v }).eq('id', uidVal);
          if (error) throw error;
        }
        S.budget = v;
        closeM();
        toast('Monthly budget updated.');
        render();
      } catch (err) {
        handleSupabaseError(err, 'Could not update monthly budget.');
        btn.disabled = false;
        btn.textContent = 'Save';
      }
    };
  }

  function bForm(c) {
    openM(`<form id="cb-form" novalidate><h2>${c ? 'Edit' : 'Add'} category budget</h2><label for="b2">Category</label><select id="b2" ${c ? 'disabled' : ''}>${CATS.map((x) => `<option ${x === c ? 'selected' : ''}>${x}</option>`).join('')}</select><label for="b3">Monthly limit</label><input id="b3" type="number" min="0.01" step="0.01" value="${c ? S.budgets[c] : ''}" required><div class="err" id="e1"></div><div class="row" style="margin-top:14px"><button type="submit" class="btn" id="cb-save">Save</button><button type="button" class="btn g" id="cb-cancel">Cancel</button></div></form>`);
    $('b3').focus();
    $('cb-cancel').onclick = closeM;
    $('cb-form').onsubmit = async (e) => {
      e.preventDefault();
      const uidVal = requireUserId();
      if (!uidVal) return;
      const cat = $('b2').value;
      const v = round2(parseFloat($('b3').value));
      if (!(Number.isFinite(v) && v > 0)) {
        $('e1').textContent = 'Enter an amount above zero';
        return;
      }
      const btn = $('cb-save');
      btn.disabled = true;
      btn.textContent = 'Saving…';
      try {
        if (!demoMode) {
          const { error } = await sb
            .from('category_budgets')
            .upsert({ user_id: uidVal, category: cat, monthly_limit: v }, { onConflict: 'user_id,category' });
          if (error) throw error;
        }
        S.budgets[cat] = v;
        closeM();
        toast('Category budget saved.');
        render();
      } catch (err) {
        handleSupabaseError(err, 'Could not save category budget.');
        btn.disabled = false;
        btn.textContent = 'Save';
      }
    };
  }

  function delB(c) {
    confirmM(`Delete the ${c} budget?`, async () => {
      const uidVal = requireUserId();
      if (!uidVal) return;
      try {
        if (!demoMode) {
          const { error } = await sb.from('category_budgets').delete().eq('user_id', uidVal).eq('category', c);
          if (error) throw error;
        }
        delete S.budgets[c];
        toast('Category budget deleted.');
        render();
      } catch (err) {
        handleSupabaseError(err, 'Could not delete category budget.');
      }
    });
  }

  function gForm(id) {
    const x = S.goals.find((g) => g.id === id) || { name: '', target: '', saved: 0, date: '' };
    openM(`<form id="g-form" novalidate><h2>${id ? 'Edit' : 'New'} savings goal</h2>
<label for="g1">Goal name</label><input id="g1" value="${esc(x.name)}" required>
<label for="g2">Target amount</label><input id="g2" type="number" min="0.01" step="0.01" value="${x.target}" required>
<label for="g3">Saved so far</label><input id="g3" type="number" min="0" step="0.01" value="${x.saved}">
<label for="g4">Target date (optional)</label><input id="g4" type="date" value="${esc(x.date)}">
<div class="err" id="e1"></div><div class="row" style="margin-top:14px"><button type="submit" class="btn" id="g-save">Save</button><button type="button" class="btn g" id="g-cancel">Cancel</button></div></form>`);
    $('g1').focus();
    $('g-cancel').onclick = closeM;
    $('g-form').onsubmit = async (e) => {
      e.preventDefault();
      const uidVal = requireUserId();
      if (!uidVal) return;
      const n = $('g1').value.trim();
      const t = round2(parseFloat($('g2').value));
      const sRaw = $('g3').value.trim();
      const s = sRaw === '' ? 0 : round2(parseFloat(sRaw));
      const d = $('g4').value;
      if (!n) { $('e1').textContent = 'Goal name is required'; return; }
      if (!(Number.isFinite(t) && t > 0)) { $('e1').textContent = 'Target must be above zero'; return; }
      if (!Number.isFinite(s) || s < 0) { $('e1').textContent = 'Saved amount cannot be negative'; return; }
      if (d && !isValidDate(d)) { $('e1').textContent = 'Enter a valid target date'; return; }

      const btn = $('g-save');
      btn.disabled = true;
      btn.textContent = 'Saving…';
      const payload = { name: n, target_amount: t, saved_amount: s, target_date: d || null };

      try {
        if (demoMode) {
          const o = { id: id || uid(), name: n, target: t, saved: s, date: d };
          if (id) S.goals = S.goals.map((g) => (g.id === id ? o : g));
          else S.goals.push(o);
        } else if (id) {
          const { data, error } = await sb.from('savings_goals').update(payload).eq('id', id).eq('user_id', uidVal).select().single();
          if (error) throw error;
          const updated = { id: data.id, name: data.name, target: Number(data.target_amount), saved: Number(data.saved_amount || 0), date: data.target_date || '' };
          S.goals = S.goals.map((g) => (g.id === id ? updated : g));
        } else {
          const { data, error } = await sb.from('savings_goals').insert({ ...payload, user_id: uidVal }).select().single();
          if (error) throw error;
          S.goals.push({ id: data.id, name: data.name, target: Number(data.target_amount), saved: Number(data.saved_amount || 0), date: data.target_date || '' });
        }
        closeM();
        toast(id ? 'Savings goal updated.' : 'Savings goal created.');
        render();
      } catch (err) {
        handleSupabaseError(err, 'Could not save goal.');
        btn.disabled = false;
        btn.textContent = 'Save';
      }
    };
  }

  function gAddMoney(id) {
    const x = S.goals.find((g) => g.id === id);
    if (!x) return;
    const rem = Math.max(0, round2(x.target - x.saved));
    if (rem <= 0) {
      toast('This savings goal has already reached its target!', 'ok');
      return;
    }
    const presets = [100, 200, 500, 1000];
    let selectedAmt = Math.min(500, rem);
    let submitting = false;

    openM(`<form id="gm-form" novalidate>
  <h2 style="margin-bottom:4px">Add Money to ${esc(x.name)}</h2>
  <div class="pf-add-summary">
    <div class="row sp"><span>Currently saved</span><b>${fm(x.saved)}</b></div>
    <div class="row sp mut" style="margin-top:4px"><span>Target: ${fm(x.target)}</span><span>Remaining: ${fm(rem)}</span></div>
  </div>
  <label>Choose an amount</label>
  <div class="pf-preset-grid">
    ${presets.map((p) => `<button type="button" class="pf-preset-btn${p === selectedAmt ? ' active' : ''}" data-gm-preset="${p}" ${p > rem ? 'disabled title="Exceeds remaining target"' : ''}>+${fm(p)}</button>`).join('')}
  </div>
  <label for="gm-custom">Or enter custom amount</label>
  <input id="gm-custom" type="number" min="0.01" max="${rem}" step="0.01" value="${selectedAmt > 0 ? selectedAmt : ''}" placeholder="Enter amount">
  <div class="pf-add-preview" id="gm-preview"></div>
  <div class="err" id="gm-err"></div>
  <div class="row" style="margin-top:14px">
    <button type="submit" class="btn" id="gm-confirm">Confirm Add Money</button>
    <button type="button" class="btn g" id="gm-cancel">Cancel</button>
  </div>
</form>`);

    const updatePreview = () => {
      const val = round2(parseFloat($('gm-custom').value));
      const pv = $('gm-preview');
      const err = $('gm-err');
      err.textContent = '';
      if (!Number.isFinite(val) || val <= 0) {
        pv.innerHTML = `<span class="mut">Enter an amount between ${fm(1)} and ${fm(rem)}.</span>`;
        return null;
      }
      if (val > rem) {
        err.textContent = `Amount exceeds remaining target (${fm(rem)}).`;
        pv.innerHTML = `<span class="mut">Maximum allowed: ${fm(rem)}</span>`;
        return null;
      }
      const nextSaved = round2(x.saved + val);
      const nextRem = Math.max(0, round2(x.target - nextSaved));
      const nextPct = x.target > 0 ? Math.min(100, Math.round((nextSaved / x.target) * 100)) : 0;
      pv.innerHTML = `<div class="row sp"><span>New saved: <b>${fm(nextSaved)}</b></span><span><b>${nextPct}%</b> of goal</span></div><div class="mut" style="margin-top:3px">Remaining after deposit: ${fm(nextRem)}</div>`;
      return val;
    };

    updatePreview();
    $('gm-cancel').onclick = closeM;
    document.querySelectorAll('[data-gm-preset]').forEach((btn) => {
      btn.onclick = () => {
        const val = Number(btn.dataset.gmPreset);
        selectedAmt = val;
        $('gm-custom').value = String(val);
        document.querySelectorAll('[data-gm-preset]').forEach((b) => b.classList.toggle('active', b === btn));
        updatePreview();
      };
    });
    $('gm-custom').addEventListener('input', () => {
      const val = round2(parseFloat($('gm-custom').value));
      document.querySelectorAll('[data-gm-preset]').forEach((b) => b.classList.toggle('active', Number(b.dataset.gmPreset) === val));
      updatePreview();
    });

    $('gm-form').onsubmit = async (e) => {
      e.preventDefault();
      if (submitting) return;
      const uidVal = requireUserId();
      if (!uidVal) return;
      const addAmt = updatePreview();
      if (!addAmt) return;

      submitting = true;
      const btn = $('gm-confirm');
      btn.disabled = true;
      btn.textContent = 'Adding…';
      const newSaved = round2(x.saved + addAmt);

      try {
        if (demoMode) {
          S.goals = S.goals.map((g) => (g.id === id ? { ...g, saved: newSaved } : g));
        } else {
          const { data, error } = await sb
            .from('savings_goals')
            .update({ saved_amount: newSaved })
            .eq('id', id)
            .eq('user_id', uidVal)
            .select()
            .single();
          if (error) throw error;
          S.goals = S.goals.map((g) => (g.id === id ? { ...g, saved: Number(data.saved_amount || 0) } : g));
        }
        closeM();
        toast(`Added ${fm(addAmt)} to ${x.name}!`);
        render();
      } catch (err) {
        submitting = false;
        handleSupabaseError(err, 'Could not add money to goal.');
        btn.disabled = false;
        btn.textContent = 'Confirm Add Money';
      }
    };
  }

  function delG(id) {
    confirmM('Delete this savings goal?', async () => {
      const uidVal = requireUserId();
      if (!uidVal) return;
      try {
        if (!demoMode) {
          const { error } = await sb.from('savings_goals').delete().eq('id', id).eq('user_id', uidVal);
          if (error) throw error;
        }
        S.goals = S.goals.filter((g) => g.id !== id);
        toast('Savings goal deleted.');
        render();
      } catch (err) {
        handleSupabaseError(err, 'Could not delete savings goal.');
      }
    });
  }

  /* ---------- Auth Views ---------- */
  function buildAdminResetMailto(usernameVal, emailVal) {
    const to = 'pennyflow@gmail.com';
    const subject = 'PennyFlow – Password Reset Request';
    const usernameLine = String(usernameVal || '').trim() || 'Not provided';
    const emailLine = String(emailVal || '').trim() || 'Not provided';
    const body = [
      'Hello PennyFlow Administrator,',
      '',
      'I need assistance resetting my PennyFlow account password.',
      '',
      'My account details:',
      `Username: ${usernameLine}`,
      `Registered Email: ${emailLine}`,
      '',
      'Please help me securely reset my account password.',
      '',
      'Thank you,',
      'PennyFlow User',
    ].join('\n');
    return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function maskIdentifier(val) {
    const s = String(val || '').trim();
    if (!s) return '';
    const at = s.indexOf('@');
    if (at === -1) return `@${s}`;
    const local = s.slice(0, at);
    const domain = s.slice(at + 1);
    const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
    return `${visible}${'*'.repeat(Math.max(3, local.length - visible.length))}@${domain}`;
  }

  function stopResendCooldown() {
    if (resendTimer) {
      clearInterval(resendTimer);
      resendTimer = null;
    }
    resendCooldown = 0;
  }

  function startResendCooldown(seconds = 60) {
    stopResendCooldown();
    resendCooldown = seconds;
    resendTimer = setInterval(() => {
      resendCooldown = Math.max(0, resendCooldown - 1);
      const btn = $('btn-resend-otp');
      if (btn) {
        btn.disabled = resendCooldown > 0 || authLoading;
        btn.textContent = resendCooldown > 0 ? `Resend Code (${resendCooldown}s)` : 'Resend Code';
      }
      if (resendCooldown <= 0) {
        clearInterval(resendTimer);
        resendTimer = null;
      }
    }, 1000);
  }

  function renderAuth() {
    const initialLit = authLampLit || authView !== 'login' || Boolean(authError) || Boolean(authSuccess);
    if (initialLit) authLampLit = true;

    const configNotice = !isConfigured
      ? `<div class="alert err-box">Supabase is not configured yet. Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to <code>.env</code> and restart the server. You can still explore Demo Mode below.</div>`
      : '';
    const errBox = authError ? `<div class="alert err-box" role="alert">${esc(authError)}</div>` : '';
    const okBox = authSuccess ? `<div class="alert ok-box" role="status">${esc(authSuccess)}</div>` : '';

    let heading = 'Welcome Back';
    let subtitle = 'Your finances, all in one place.';
    let formHtml = '';
    const iconUser = `<svg class="pf-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
    const iconLock = `<svg class="pf-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
    const iconMail = `<svg class="pf-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`;

    if (authView === 'login' || authView === 'signup') {
      const isSignup = authView === 'signup';
      if (isSignup) {
        heading = 'Create Account';
        subtitle = 'Start tracking your student finances in seconds.';
      }
      formHtml = `<form id="auth-form" novalidate>
  ${isSignup ? `<div class="field"><label for="a-name">Full Name</label><div class="pf-input-wrap">${iconUser}<input id="a-name" name="name" type="text" autocomplete="name" placeholder="Your full name" enterkeyhint="next" required data-error="a-name-err"></div><div id="a-name-err" class="error-msg">Please enter your full name.</div></div>` : ''}
  <div class="field">
    <label for="a-username">Username</label>
    ${isSignup ? `<span id="username-hint" class="hint">3–24 characters: letters, numbers, or underscores</span>` : ''}
    <div class="pf-input-wrap">${iconUser}<input id="a-username" name="username" type="text" autocomplete="username" placeholder="${isSignup ? 'Choose a username' : 'Enter your username'}" spellcheck="false" autocapitalize="none" enterkeyhint="next" ${isSignup ? 'aria-describedby="username-hint" pattern="[a-zA-Z0-9_]{3,24}"' : ''} data-error="a-username-err" required></div>
    <div id="a-username-err" class="error-msg">${isSignup ? 'Username must be 3–24 letters, numbers, or underscores.' : 'Please enter your username.'}</div>
  </div>
  <div class="field">
    <label for="a-pw">${isSignup ? 'New Password (min 6 characters)' : 'Password'}</label>
    <div class="pf-input-wrap pw-wrap">
      ${iconLock}
      <input id="a-pw" name="password" type="password" autocomplete="${isSignup ? 'new-password' : 'current-password'}" placeholder="${isSignup ? 'Create a password' : 'Enter your password'}" minlength="6" enterkeyhint="${isSignup ? 'next' : 'done'}" data-error="a-pw-err" required>
      <button type="button" class="pw-toggle" id="pw-toggle" aria-label="Show password">Show</button>
    </div>
    <div id="a-pw-err" class="error-msg">Password must be at least 6 characters.</div>
  </div>
  ${isSignup ? `<div class="field"><label for="a-email">Recovery Email (Optional)</label><span id="email-hint" class="hint">Optional — used only if you forget your password</span><div class="pf-input-wrap">${iconMail}<input id="a-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" spellcheck="false" enterkeyhint="done" aria-describedby="email-hint" data-error="a-email-err"></div><div id="a-email-err" class="error-msg">Enter a valid email address.</div></div>` : ''}
  ${!isSignup ? `<div class="row sp" style="margin-top:10px"><span></span><button type="button" class="link-btn" id="btn-forgot">Forgot Password?</button></div>` : ''}
  <button type="submit" class="pf-btn-primary" id="auth-submit" ${authLoading || !isConfigured ? 'disabled' : ''}>${authLoading ? '<span class="spinner"></span> Please wait…' : isSignup ? 'Create Account' : 'Sign In'}</button>
</form>
<div class="pf-auth-switch">
  ${isSignup ? `Already have an account?<button type="button" class="link-btn" id="tab-login">Sign in</button>` : `Don't have an account?<button type="button" class="link-btn" id="tab-signup">Create one</button>`}
</div>`;
    } else if (authView === 'forgot') {
      heading = 'Password Recovery';
      subtitle = 'Automatic password recovery is currently unavailable. Contact the PennyFlow administrator for secure assistance.';
      const initMailto = buildAdminResetMailto(forgotPrefillUsername, forgotPrefillEmail);
      formHtml = `<div class="alert info-box" style="margin:0 0 12px">
  To protect your account, password resets are handled directly by the PennyFlow administrator at <strong>pennyflow@gmail.com</strong>. Review your details below and click <strong>Contact Administrator</strong> to open your email app.
</div>
<div class="field">
  <label for="f-username">Username (optional)</label>
  <div class="pf-input-wrap">${iconUser}<input id="f-username" type="text" autocomplete="username" spellcheck="false" autocapitalize="none" placeholder="Your PennyFlow username" value="${esc(forgotPrefillUsername)}"></div>
</div>
<div class="field">
  <label for="f-email">Registered Email (optional)</label>
  <div class="pf-input-wrap">${iconMail}<input id="f-email" type="email" autocomplete="email" spellcheck="false" placeholder="Your registered email (if any)" value="${esc(forgotPrefillEmail)}"></div>
</div>
<a id="btn-contact-admin" class="pf-btn-primary" style="text-decoration:none" href="${esc(initMailto)}">Contact Administrator</a>
<button type="button" class="btn g full" style="margin-top:8px" id="btn-back-login">Back to Sign In</button>`;
    } else if (authView === 'recovery') {
      heading = 'Set a new password';
      subtitle = 'Choose a strong new password for your PennyFlow account.';
      formHtml = `<form id="recovery-form" novalidate>
  <label for="r-pw">New Password (min 6 characters)</label>
  <div class="pw-wrap">
    <input id="r-pw" name="password" type="password" autocomplete="new-password" minlength="6" required>
    <button type="button" class="pw-toggle" id="pw-toggle">Show</button>
  </div>
  <button type="submit" class="pf-btn-primary" id="rec-submit" ${authLoading ? 'disabled' : ''}>${authLoading ? '<span class="spinner"></span> Updating…' : 'Update Password'}</button>
</form>`;
    }

    $('app').innerHTML = `<div id="pf-auth-bg" class="pf-auth-bg${initialLit ? ' pf-lamp-lit' : ''}">
  <div class="pf-stage">
    <div id="pf-lamp-zone" class="pf-lamp-zone"></div>
    <div id="pf-card" class="pf-card">
      <div class="pf-brand-pill"><span class="pf-brand-orb" aria-hidden="true"></span>PennyFlow</div>
      <h1 class="pf-title">${heading}</h1>
      <p class="pf-sub">${subtitle}</p>
      ${configNotice}${errBox}${okBox}${formHtml}
      <div class="pf-demo-wrap">
        <button type="button" class="btn g full pf-demo-btn" id="btn-demo">Explore with Demo Data (No Account Needed)</button>
      </div>
    </div>
  </div>
</div>`;

    bindAuthEvents();

    const initialMood = authError
      ? 'error'
      : authSuccess
        ? 'success'
        : authView === 'signup'
          ? 'signup'
          : authView === 'recovery'
            ? 'recovery'
            : authView === 'forgot'
              ? 'forgot'
              : 'lit';

    const mountLamp = () => {
      if (!window.PennyFlowLamp || !$('pf-auth-bg') || !$('pf-lamp-zone')) return;
      window.PennyFlowLamp.mount({
        bgEl: $('pf-auth-bg'),
        zoneEl: $('pf-lamp-zone'),
        initialLit,
        initialMood,
        onLightChange: (lit) => {
          authLampLit = lit;
        },
      });
    };
    if (window.PennyFlowLamp) {
      mountLamp();
    } else {
      window.addEventListener('pflamp-ready', mountLamp, { once: true });
    }
  }

  function bindAuthEvents() {
    $('tab-login')?.addEventListener('click', () => { authView = 'login'; authError = ''; authSuccess = ''; renderAuth(); });
    $('tab-signup')?.addEventListener('click', () => { authView = 'signup'; authError = ''; authSuccess = ''; renderAuth(); });
    $('btn-forgot')?.addEventListener('click', () => {
      stopResendCooldown();
      forgotPrefillUsername = ($('a-username')?.value || S?.username || '').trim();
      forgotPrefillEmail = (S?.recoveryEmail || S?.email || '').trim();
      authView = 'forgot';
      forgotStep = 'request';
      authError = '';
      authSuccess = '';
      renderAuth();
    });
    $('btn-forgot-restart')?.addEventListener('click', () => { stopResendCooldown(); forgotStep = 'request'; authError = ''; authSuccess = ''; renderAuth(); });
    $('btn-back-login')?.addEventListener('click', () => { stopResendCooldown(); authView = 'login'; forgotStep = 'request'; resetIdentifier = ''; authError = ''; authSuccess = ''; renderAuth(); });

    const syncMailtoLink = () => {
      const link = $('btn-contact-admin');
      if (!link) return;
      forgotPrefillUsername = ($('f-username')?.value || '').trim();
      forgotPrefillEmail = ($('f-email')?.value || '').trim();
      link.setAttribute('href', buildAdminResetMailto(forgotPrefillUsername, forgotPrefillEmail));
    };
    $('f-username')?.addEventListener('input', syncMailtoLink);
    $('f-email')?.addEventListener('input', syncMailtoLink);

    $('pw-toggle')?.addEventListener('click', () => {
      const inp = $('a-pw') || $('r-pw') || $('f-pw');
      const btn = $('pw-toggle');
      if (!inp) return;
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Hide' : 'Show';
      window.PennyFlowLamp?.setReaction(show ? 'password-visible' : 'password');
    });

    ['a-username', 'a-name', 'f-ident', 'a-email'].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('focus', () => window.PennyFlowLamp?.setReaction('username'));
      el.addEventListener('input', () => window.PennyFlowLamp?.setReaction('username'));
    });

    ['a-pw', 'f-pw', 'r-pw'].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('focus', () => {
        window.PennyFlowLamp?.setReaction(el.type === 'text' ? 'password-visible' : 'password');
      });
      el.addEventListener('input', () => {
        window.PennyFlowLamp?.setReaction(el.type === 'text' ? 'password-visible' : 'password');
      });
    });

    $('auth-form')?.addEventListener('focusout', () => {
      setTimeout(() => {
        if (!$('auth-form') || (authView !== 'login' && authView !== 'signup')) return;
        const active = document.activeElement?.id || '';
        if (['a-username', 'a-name', 'a-email', 'a-pw', 'pw-toggle'].includes(active)) return;
        if (!authError && !authSuccess) {
          window.PennyFlowLamp?.setReaction(authView === 'signup' ? 'signup' : 'lit');
        }
      }, 40);
    });

    $('btn-demo')?.addEventListener('click', () => {
      demoMode = true;
      needsProfileName = false;
      needsUsername = false;
      S = buildDemoState();
      page = 'Overview';
      render();
    });

    $('auth-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      if (!form.reportValidity()) return;

      const usernameOrIdent = $('a-username')?.value.trim() || '';
      const password = $('a-pw')?.value || '';
      const displayName = $('a-name')?.value.trim() || '';
      const email = $('a-email')?.value.trim() || '';

      authError = '';
      authSuccess = '';
      authLoading = true;
      renderAuth();

      try {
        if (authView === 'signup') {
          const data = await callEdgeFunction('auth-signup', {
            fullName: displayName,
            username: usernameOrIdent,
            password,
            email: email || undefined,
          });
          if (data.session) {
            demoMode = false;
            session = data.session;
            const { error: setErr } = await sb.auth.setSession({
              access_token: data.session.access_token,
              refresh_token: data.session.refresh_token,
            });
            if (setErr) {
              session = null;
              throw setErr;
            }
            await loadUserData(session);
            if (email) {
              toast(
                data.verificationSent
                  ? 'Account created! Check your email for the verification code to verify recovery.'
                  : 'Account created! You can verify your recovery email in Settings.',
                'ok'
              );
            }
            return;
          }
          authView = 'login';
          authSuccess = data.message || 'Account created! Please log in with your username and password.';
        } else {
          const data = await callEdgeFunction('auth-login', {
            identifier: usernameOrIdent,
            password,
          });
          demoMode = false;
          session = data.session;
          const { error: setErr } = await sb.auth.setSession({
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
          });
          if (setErr) {
            session = null;
            throw setErr;
          }
          await loadUserData(session);
          return;
        }
      } catch (err) {
        authError = err?.message || 'Authentication failed.';
      } finally {
        authLoading = false;
        if (!session || (!S && !mustChangePassword)) renderAuth();
      }
    });

    $('forgot-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (authLoading || !e.currentTarget.reportValidity()) return;
      const identifier = $('f-ident').value.trim();
      authError = '';
      authSuccess = '';
      authLoading = true;
      renderAuth();
      try {
        const data = await callEdgeFunction('password-reset', { action: 'request', identifier });
        resetIdentifier = identifier;
        forgotStep = 'confirm';
        startResendCooldown(60);
        authSuccess = data.message || 'If a verified recovery email is linked to that account, reset instructions have been sent.';
      } catch (err) {
        authError = err?.message || 'Could not send reset code.';
      } finally {
        authLoading = false;
        renderAuth();
      }
    });

    const otpBoxes = [...document.querySelectorAll('.pf-otp-box')];
    if (otpBoxes.length === 6) {
      const syncOtpHidden = () => {
        const val = otpBoxes.map((b) => b.value).join('');
        if ($('f-otp')) $('f-otp').value = val;
        otpBoxes.forEach((b) => b.classList.toggle('filled', Boolean(b.value)));
        return val;
      };

      if (!authLoading) {
        setTimeout(() => $('otp-0')?.focus(), 30);
      }

      otpBoxes.forEach((box, idx) => {
        box.addEventListener('input', () => {
          const digits = box.value.replace(/\D/g, '');
          if (digits.length > 1) {
            digits.slice(0, 6 - idx).split('').forEach((ch, offset) => {
              if (otpBoxes[idx + offset]) otpBoxes[idx + offset].value = ch;
            });
            const nextIdx = Math.min(5, idx + digits.length);
            otpBoxes[nextIdx].focus();
          } else {
            box.value = digits;
            if (digits && idx < 5) {
              otpBoxes[idx + 1].focus();
            }
          }
          const fullOtp = syncOtpHidden();
          if (fullOtp.length === 6) {
            const pwEl = $('f-pw');
            if (pwEl && pwEl.value.length >= 6 && !authLoading) {
              $('forgot-confirm-form')?.requestSubmit();
            } else if (pwEl) {
              pwEl.focus();
            }
          }
        });

        box.addEventListener('keydown', (e) => {
          if (e.key === 'Backspace') {
            if (box.value) {
              box.value = '';
              syncOtpHidden();
            } else if (idx > 0) {
              otpBoxes[idx - 1].value = '';
              syncOtpHidden();
              otpBoxes[idx - 1].focus();
            }
            e.preventDefault();
          } else if (e.key === 'ArrowLeft' && idx > 0) {
            otpBoxes[idx - 1].focus();
            e.preventDefault();
          } else if (e.key === 'ArrowRight' && idx < 5) {
            otpBoxes[idx + 1].focus();
            e.preventDefault();
          }
        });

        box.addEventListener('paste', (e) => {
          const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
          if (!pasted) return;
          e.preventDefault();
          pasted.split('').forEach((ch, i) => {
            if (otpBoxes[i]) otpBoxes[i].value = ch;
          });
          for (let i = pasted.length; i < 6; i++) otpBoxes[i].value = '';
          const fullOtp = syncOtpHidden();
          otpBoxes[Math.min(5, Math.max(0, pasted.length - 1))].focus();
          if (fullOtp.length === 6) {
            const pwEl = $('f-pw');
            if (pwEl && pwEl.value.length >= 6 && !authLoading) {
              $('forgot-confirm-form')?.requestSubmit();
            } else if (pwEl) {
              pwEl.focus();
            }
          }
        });
      });
    }

    $('btn-resend-otp')?.addEventListener('click', async () => {
      if (authLoading || resendCooldown > 0 || !resetIdentifier) return;
      authError = '';
      authSuccess = '';
      authLoading = true;
      renderAuth();
      try {
        const data = await callEdgeFunction('password-reset', { action: 'request', identifier: resetIdentifier });
        startResendCooldown(60);
        authSuccess = data.message || 'A new verification code has been sent.';
      } catch (err) {
        authError = err?.message || 'Could not resend verification code.';
      } finally {
        authLoading = false;
        renderAuth();
      }
    });

    $('forgot-confirm-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (authLoading) return;
      const otp = ($('f-otp')?.value || '').trim();
      if (!/^\d{6}$/.test(otp)) {
        authError = 'Please enter the complete 6-digit verification code.';
        authSuccess = '';
        renderAuth();
        return;
      }
      if (!e.currentTarget.reportValidity()) return;
      const newPassword = $('f-pw').value;
      authError = '';
      authSuccess = '';
      authLoading = true;
      renderAuth();
      try {
        await callEdgeFunction('password-reset', {
          action: 'confirm',
          identifier: resetIdentifier,
          otp,
          newPassword,
        });
        stopResendCooldown();
        forgotStep = 'verified';
        resetIdentifier = '';
        authError = '';
        authSuccess = '';
      } catch (err) {
        authError = err?.message || 'Could not update password.';
      } finally {
        authLoading = false;
        renderAuth();
      }
    });

    $('recovery-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!e.currentTarget.reportValidity()) return;
      const password = $('r-pw').value;
      authError = '';
      authSuccess = '';
      authLoading = true;
      renderAuth();
      try {
        const { error } = await sb.auth.updateUser({ password });
        if (error) throw error;
        authView = 'login';
        authSuccess = 'Password updated! Opening your dashboard…';
        await loadUserData(session);
        return;
      } catch (err) {
        authError = err?.message || 'Could not update password.';
      } finally {
        authLoading = false;
        if (!session || (!S && !mustChangePassword)) renderAuth();
      }
    });
  }

  /* ---------- Profile Completion (for new users without display_name) ---------- */
  function renderProfileSetup() {
    $('app').innerHTML = `<div class="auth-wrap"><div class="card auth-card">
<h2>Welcome to Student Finance! 👋</h2>
<p class="mut">Let's set up your personal profile before opening your dashboard.</p>
<form id="profile-setup-form" novalidate>
  <label for="ps-name">Your Display Name</label>
  <input id="ps-name" type="text" autocomplete="name" required placeholder="e.g. Aarav Sharma">
  <label for="ps-budget">Monthly Spending Budget (INR, optional)</label>
  <input id="ps-budget" type="number" min="0" step="0.01" placeholder="e.g. 12000">
  <div class="err" id="ps-err"></div>
  <button type="submit" class="btn full" style="margin-top:14px" id="ps-submit">Open My Dashboard</button>
</form></div></div>`;

    $('ps-name').focus();
    $('profile-setup-form').onsubmit = async (e) => {
      e.preventDefault();
      const uidVal = requireUserId();
      if (!uidVal) return;
      const name = $('ps-name').value.trim();
      const budgetRaw = $('ps-budget').value.trim();
      const budget = budgetRaw === '' ? 0 : round2(parseFloat(budgetRaw));
      if (!name) { $('ps-err').textContent = 'Please enter your name.'; return; }
      if (!Number.isFinite(budget) || budget < 0) { $('ps-err').textContent = 'Budget cannot be negative.'; return; }

      const btn = $('ps-submit');
      btn.disabled = true;
      btn.textContent = 'Saving…';
      try {
        const { error } = await sb
          .from('profiles')
          .update({ display_name: name, monthly_budget: budget })
          .eq('id', uidVal);
        if (error) throw error;
        S.name = name;
        S.budget = budget;
        needsProfileName = false;
        toast('Profile saved!');
        render();
      } catch (err) {
        handleSupabaseError(err, 'Could not save profile.');
        btn.disabled = false;
        btn.textContent = 'Open My Dashboard';
      }
    };
  }

  function renderUsernameSetup() {
    $('app').innerHTML = `<div class="auth-wrap"><div class="card auth-card">
<h2>Choose your PennyFlow username</h2>
<p class="mut">Your existing account and finance data are safe. Pick a unique username so you can log in with it going forward.</p>
<form id="username-setup-form" novalidate>
  <label for="us-name">Username (3–24 letters, numbers, or underscores)</label>
  <input id="us-name" type="text" pattern="[a-zA-Z0-9_]{3,24}" autocomplete="username" spellcheck="false" autocapitalize="none" required placeholder="e.g. aarav_01">
  <div class="err" id="us-err"></div>
  <button type="submit" class="btn full" style="margin-top:14px" id="us-submit">Save Username</button>
</form></div></div>`;

    $('us-name').focus();
    $('username-setup-form').onsubmit = async (e) => {
      e.preventDefault();
      if (!e.currentTarget.reportValidity()) return;
      const uidVal = requireUserId();
      if (!uidVal) return;
      const username = $('us-name').value.trim().toLowerCase();
      const btn = $('us-submit');
      $('us-err').textContent = '';
      btn.disabled = true;
      btn.textContent = 'Saving…';
      try {
        const { data: sessData } = await sb.auth.getSession();
        const activeToken = sessData?.session?.access_token || session?.access_token;
        const data = await callEdgeFunction('set-username', { username }, activeToken);
        S.username = data.username;
        needsUsername = false;
        toast('Username saved!');
        render();
      } catch (err) {
        $('us-err').textContent = err?.message || 'Could not save username.';
        btn.disabled = false;
        btn.textContent = 'Save Username';
      }
    };
  }

  function renderForcePasswordChange() {
    $('app').innerHTML = `<div class="auth-wrap"><div class="card auth-card">
<h2>Password Change Required</h2>
<p class="mut">You signed in with a temporary password. Choose a strong new password to unlock your PennyFlow dashboard.</p>
<form id="force-pw-form" novalidate>
  <label for="fp-pw">New Password</label>
  <div class="pw-wrap">
    <input id="fp-pw" type="password" autocomplete="new-password" minlength="8" maxlength="128" required placeholder="Min 8 chars, upper, lower, number, symbol">
    <button type="button" class="pw-toggle" id="fp-toggle" aria-label="Show password">Show</button>
  </div>
  <label for="fp-pw2">Confirm New Password</label>
  <input id="fp-pw2" type="password" autocomplete="new-password" minlength="8" maxlength="128" required placeholder="Re-enter new password">
  <div class="err" id="fp-err"></div>
  <div class="row" style="margin-top:14px">
    <button type="submit" class="btn" style="flex:1" id="fp-submit">Update Password & Continue</button>
    <button type="button" class="btn g" id="fp-logout">Log out</button>
  </div>
</form></div></div>`;

    $('fp-pw').focus();
    $('fp-toggle').onclick = () => {
      const i1 = $('fp-pw');
      const i2 = $('fp-pw2');
      const show = i1.type === 'password';
      i1.type = show ? 'text' : 'password';
      i2.type = show ? 'text' : 'password';
      $('fp-toggle').textContent = show ? 'Hide' : 'Show';
    };
    $('fp-logout').onclick = logout;
    $('force-pw-form').onsubmit = async (e) => {
      e.preventDefault();
      const pw = $('fp-pw').value;
      const pw2 = $('fp-pw2').value;
      const errEl = $('fp-err');
      errEl.textContent = '';

      if (pw !== pw2) {
        errEl.textContent = 'Passwords do not match.';
        return;
      }
      if (pw.length < 8 || pw.length > 128 || !/[A-Z]/.test(pw) || !/[a-z]/.test(pw) || !/\d/.test(pw) || !/[^A-Za-z0-9]/.test(pw)) {
        errEl.textContent = 'Use 8–128 characters with uppercase, lowercase, a number, and a special character.';
        return;
      }

      const btn = $('fp-submit');
      btn.disabled = true;
      btn.textContent = 'Updating…';
      try {
        const { data: sessData } = await sb.auth.getSession();
        const activeToken = sessData?.session?.access_token || session?.access_token;
        const res = await callEdgeFunction('complete-password-change', { newPassword: pw, confirmPassword: pw2 }, activeToken);

        if (!res?.session?.access_token || !res?.session?.refresh_token) {
          await sb.auth.signOut({ scope: 'local' }).catch(() => {});
          session = null;
          S = null;
          mustChangePassword = false;
          authView = 'login';
          authError = '';
          authSuccess = res?.message || 'Password updated. Please sign in with your new password.';
          render();
          return;
        }

        const { data: setData, error: setErr } = await sb.auth.setSession({
          access_token: res.session.access_token,
          refresh_token: res.session.refresh_token,
        });
        if (setErr || !setData?.session) {
          await sb.auth.signOut({ scope: 'local' }).catch(() => {});
          session = null;
          S = null;
          mustChangePassword = false;
          authView = 'login';
          authError = '';
          authSuccess = 'Password updated. Please sign in with your new password.';
          render();
          return;
        }
        if (setData.session.user?.app_metadata?.must_change_password === true) {
          throw new Error('Password change flag is still active. Please try again.');
        }

        session = setData.session;
        mustChangePassword = false;
        toast('Password updated! Opening your dashboard…', 'ok');
        await loadUserData(session);
      } catch (err) {
        errEl.textContent = err?.message || 'Could not update password.';
        btn.disabled = false;
        btn.textContent = 'Update Password & Continue';
      }
    };
  }

  /* ---------- Main Shell & Event Wiring ---------- */
  const VIEWS = { Overview: overview, Transactions: txs, Budgets: budgets, Analytics: analytics, Savings: savings, Settings: settings, Admin: admin };

  const seenAnimSections = new Set();

  function syncNavIndicators() {
    const nextIdx = Math.max(0, PAGES.indexOf(page));
    const slider = $('pf-pogo-slider');
    if (slider) {
      requestAnimationFrame(() => {
        slider.style.setProperty('--pogo-idx', String(nextIdx));
      });
    }
    lastPogoIdx = nextIdx;

    const pill = $('pf-nav-pill');
    const activeBtn = document.querySelector(`nav.pf-sidebar [data-nav="${page}"]`);
    if (pill && activeBtn) {
      pill.style.transform = `translateY(${activeBtn.offsetTop}px)`;
      pill.style.height = `${activeBtn.offsetHeight}px`;
      pill.style.opacity = '1';
    } else if (pill) {
      pill.style.opacity = '0';
    }
  }

  function go(p) {
    if (p === 'Admin' && (demoMode || !isAdmin)) return;
    if (page === 'Admin' && p !== 'Admin') {
      adminTempPass = '';
      adminStatusMsg = '';
      adminErrorMsg = '';
    }
    page = p;
    const stage = $('pf-view-stage');
    if (document.body.classList.contains('pf-dash-mode') && stage && $('pf-sidebar')) {
      const titleEl = $('pf-page-title');
      if (titleEl) titleEl.textContent = page;

      document.querySelectorAll('nav.pf-sidebar [data-nav], nav.pf-mobile-nav [data-nav]').forEach((btn) => {
        const isActive = btn.dataset.nav === page;
        btn.classList.toggle('a', isActive);
        if (isActive) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      });

      const firstVisit = !seenAnimSections.has(page);
      seenAnimSections.add(page);
      const nextStage = document.createElement('div');
      nextStage.id = 'pf-view-stage';
      nextStage.className = `pf-view-stage${firstVisit ? ' pf-anim-charts' : ''}`;
      nextStage.innerHTML = VIEWS[page]();
      stage.replaceWith(nextStage);

      syncNavIndicators();
      bindDashboardEvents();
      if (firstVisit) animateCountUps();
      requestAnimationFrame(() =>
        setTimeout(() => document.querySelectorAll('.bar i').forEach((e) => { e.style.width = `${e.dataset.w}%`; }), 30)
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function logout() {
    seenAnimSections.clear();
    mustChangePassword = false;
    isAdmin = false;
    adminSearchUser = '';
    adminLookupAcct = null;
    adminTempPass = '';
    adminStatusMsg = '';
    adminErrorMsg = '';
    if (demoMode) {
      demoMode = false;
      S = null;
      authView = 'login';
      authSuccess = 'Exited Demo Mode.';
      render();
      return;
    }
    if (sb) {
      await sb.auth.signOut();
    }
    session = null;
    S = null;
    needsProfileName = false;
    authView = 'login';
    authError = '';
    authSuccess = 'You have been logged out.';
    render();
  }

  let lastPogoIdx = 0;

  function animateCountUps() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const els = document.querySelectorAll('[data-count-val]');
    if (!els.length) return;
    const start = performance.now();
    const dur = 440;
    const targets = Array.from(els).map((el) => ({ el, target: Number(el.dataset.countVal || 0) }));
    const step = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      targets.forEach(({ el, target }) => {
        el.textContent = fm(t < 1 ? target * eased : target);
      });
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function render() {
    if (appLoading) {
      document.body.classList.remove('pf-dash-mode');
      $('app').innerHTML = `<div class="pf-skel-page">
  <div class="pf-skel" style="height:108px;margin-bottom:16px"></div>
  <div class="grid g4" style="margin-bottom:16px">
    <div class="pf-skel" style="height:98px"></div>
    <div class="pf-skel" style="height:98px"></div>
    <div class="pf-skel" style="height:98px"></div>
    <div class="pf-skel" style="height:98px"></div>
  </div>
  <div class="grid g2">
    <div class="pf-skel" style="height:240px"></div>
    <div class="pf-skel" style="height:240px"></div>
  </div>
</div>`;
      return;
    }

    if (authView === 'recovery' && session) {
      document.body.classList.remove('pf-dash-mode');
      renderAuth();
      return;
    }

    if (!demoMode && session && mustChangePassword) {
      document.body.classList.remove('pf-dash-mode');
      window.PennyFlowLamp?.unmount();
      renderForcePasswordChange();
      return;
    }

    if (!demoMode && (!session || !S)) {
      document.body.classList.remove('pf-dash-mode');
      renderAuth();
      return;
    }

    if (!demoMode && needsProfileName) {
      document.body.classList.remove('pf-dash-mode');
      window.PennyFlowLamp?.unmount();
      renderProfileSetup();
      return;
    }

    if (!demoMode && needsUsername) {
      document.body.classList.remove('pf-dash-mode');
      window.PennyFlowLamp?.unmount();
      renderUsernameSetup();
      return;
    }

    window.PennyFlowLamp?.unmount();
    document.body.classList.add('pf-dash-mode');

    if (page === 'Admin' && (demoMode || !isAdmin)) {
      page = 'Overview';
    }
    const visiblePages = !demoMode && isAdmin ? [...PAGES, 'Admin'] : PAGES;

    const initials = (S.name || 'S').trim().slice(0, 1).toUpperCase();
    const subLabel = S.username ? `@${S.username}` : S.email;
    const demoBanner = demoMode
      ? `<div class="demo-banner"><span><strong>Demo Mode:</strong> Sample data only — not saved to any account.</span><button class="btn sm" id="banner-signin">Sign in to save real data</button></div>`
      : '';

    const firstVisit = !seenAnimSections.has(page);
    seenAnimSections.add(page);

    $('app').innerHTML = `<nav class="pf-sidebar ${col ? 'c' : ''}" id="pf-sidebar" aria-label="Main">
  <div class="brand"><span class="pf-brand-orb" aria-hidden="true"></span><span><b>Penny</b>Flow</span></div>
  <div class="pf-nav-list" id="pf-nav-list">
    <span class="pf-nav-pill" id="pf-nav-pill" aria-hidden="true"></span>
    ${visiblePages.map((p) => `<button class="${p === page ? 'a' : ''}" data-nav="${p}" ${p === page ? 'aria-current="page"' : ''}><span class="pf-nav-ic">${IC[p]}</span><span class="l">${p}</span></button>`).join('')}
  </div>
  <div class="nav-footer">
    <div class="user-chip"><div class="avatar">${esc(initials)}</div><div class="user-meta"><div class="uname">${esc(S.name)}</div><div class="uemail">${esc(subLabel)}</div></div></div>
    <button id="nav-logout" aria-label="Log out"><span class="pf-nav-ic">↪</span><span class="l">${demoMode ? 'Exit Demo' : 'Log out'}</span></button>
    <button id="tg" aria-label="Collapse sidebar"><span class="pf-nav-ic">${col ? '»' : '«'}</span><span class="l">Collapse</span></button>
  </div>
</nav>
<main>
  ${demoBanner}
  <header>
    <div><h1 id="pf-page-title">${page}</h1><div class="mut">${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div></div>
    <div class="pf-hdr-actions">
      <button class="btn" id="hdr-exp">+ Quick expense</button>
      <button class="btn g" id="hdr-inc">+ Quick income</button>
      <button class="btn g sm pf-mob-logout" id="mob-logout" aria-label="${demoMode ? 'Exit Demo' : 'Log out'}">${demoMode ? 'Exit Demo' : 'Log out'}</button>
    </div>
  </header>
  <div class="pf-view-stage${firstVisit ? ' pf-anim-charts' : ''}" id="pf-view-stage">${VIEWS[page]()}</div>
</main>
<nav class="pf-mobile-nav" aria-label="Mobile navigation">
  <span class="pf-pogo-slider" id="pf-pogo-slider" style="--pogo-idx:${lastPogoIdx}" aria-hidden="true"></span>
  ${PAGES.map((p) => `<button class="${p === page ? 'a' : ''}" data-nav="${p}" ${p === page ? 'aria-current="page"' : ''}><span class="pf-pogo-ic">${IC[p]}</span><span class="pf-pogo-lbl">${p === 'Transactions' ? 'Txns' : p}</span></button>`).join('')}
</nav>`;

    syncNavIndicators();
    bindDashboardEvents();
    if (firstVisit) animateCountUps();
    requestAnimationFrame(() =>
      setTimeout(() => document.querySelectorAll('.bar i').forEach((e) => { e.style.width = `${e.dataset.w}%`; }), 30)
    );
  }

  function bindCalendarEvents() {
    const refreshCal = () => {
      const card = $('pf-cal-card');
      if (!card) return;
      card.innerHTML = renderCalendarInner();
      bindCalendarEvents();
    };
    $('cal-prev')?.addEventListener('click', () => {
      calMonth -= 1;
      if (calMonth < 0) { calMonth = 11; calYear -= 1; }
      refreshCal();
    });
    $('cal-next')?.addEventListener('click', () => {
      calMonth += 1;
      if (calMonth > 11) { calMonth = 0; calYear += 1; }
      refreshCal();
    });
    $('cal-today')?.addEventListener('click', () => {
      const now = new Date();
      calYear = now.getFullYear();
      calMonth = now.getMonth();
      calSelectedDate = ds(now);
      refreshCal();
    });
    document.querySelectorAll('[data-cal-date]').forEach((b) => {
      b.onclick = () => {
        calSelectedDate = b.dataset.calDate;
        refreshCal();
      };
    });
  }

  function bindDashboardEvents() {
    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.onclick = () => go(btn.dataset.nav);
    });
    const tgBtn = $('tg');
    if (tgBtn) {
      tgBtn.onclick = () => {
        col = !col;
        const sbEl = $('pf-sidebar');
        if (sbEl) {
          sbEl.classList.toggle('c', col);
          const ic = tgBtn.querySelector('.pf-nav-ic');
          if (ic) ic.textContent = col ? '»' : '«';
          requestAnimationFrame(syncNavIndicators);
        } else {
          render();
        }
      };
    }
    if ($('nav-logout')) $('nav-logout').onclick = logout;
    if ($('mob-logout')) $('mob-logout').onclick = logout;
    if ($('banner-signin')) $('banner-signin').onclick = logout;
    bindCalendarEvents();
    if ($('hdr-exp')) $('hdr-exp').onclick = () => txForm(null, 'expense');
    if ($('hdr-inc')) $('hdr-inc').onclick = () => txForm(null, 'income');

    $('btn-add-inc')?.addEventListener('click', () => txForm(null, 'income'));
    $('btn-add-exp')?.addEventListener('click', () => txForm(null, 'expense'));

    $('fq')?.addEventListener('input', (e) => { F.q = e.target.value; $('tl').innerHTML = tlist(filteredTxs()); bindTxRowEvents(); });
    $('fc')?.addEventListener('change', (e) => { F.c = e.target.value; $('tl').innerHTML = tlist(filteredTxs()); bindTxRowEvents(); });
    $('ft')?.addEventListener('change', (e) => { F.t = e.target.value; $('tl').innerHTML = tlist(filteredTxs()); bindTxRowEvents(); });
    $('fd')?.addEventListener('change', (e) => { F.d = e.target.value; $('tl').innerHTML = tlist(filteredTxs()); bindTxRowEvents(); });
    $('fo')?.addEventListener('change', (e) => { F.o = e.target.value; $('tl').innerHTML = tlist(filteredTxs()); bindTxRowEvents(); });

    bindTxRowEvents();

    $('btn-edit-ob')?.addEventListener('click', oForm);
    $('btn-add-b')?.addEventListener('click', () => bForm());
    document.querySelectorAll('[data-edit-b]').forEach((b) => { b.onclick = () => bForm(b.dataset.editB); });
    document.querySelectorAll('[data-del-b]').forEach((b) => { b.onclick = () => delB(b.dataset.delB); });

    document.querySelectorAll('[data-rng]').forEach((b) => { b.onclick = () => { rng = b.dataset.rng; render(); }; });

    $('btn-add-g')?.addEventListener('click', () => gForm());
    document.querySelectorAll('[data-add-g]').forEach((b) => { b.onclick = () => gAddMoney(b.dataset.addG); });
    document.querySelectorAll('[data-edit-g]').forEach((b) => { b.onclick = () => gForm(b.dataset.editG); });
    document.querySelectorAll('[data-del-g]').forEach((b) => { b.onclick = () => delG(b.dataset.delG); });

    $('settings-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const uidVal = requireUserId();
      if (!uidVal) return;
      const name = $('s1').value.trim() || 'Student';
      const cur = $('s2').value;
      const btn = $('btn-save-settings');
      btn.disabled = true;
      btn.textContent = 'Saving…';
      try {
        if (!demoMode) {
          const { error } = await sb
            .from('profiles')
            .update({ display_name: name, currency: cur })
            .eq('id', uidVal);
          if (error) throw error;
        }
        S.name = name;
        S.cur = cur;
        toast('Settings saved.');
        render();
      } catch (err) {
        handleSupabaseError(err, 'Could not save settings.');
        btn.disabled = false;
        btn.textContent = 'Save profile';
      }
    });

    $('btn-logout-settings')?.addEventListener('click', logout);
    $('btn-exit-demo')?.addEventListener('click', logout);

    $('rec-request-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!e.currentTarget.reportValidity()) return;
      if (!requireUserId() || demoMode) return;
      const email = $('rec-email').value.trim().toLowerCase();
      const btn = $('btn-rec-request');
      btn.disabled = true;
      btn.textContent = 'Sending…';
      try {
        const data = await callEdgeFunction('recovery-email', { action: 'request', email }, session.access_token);
        S.pendingRecoveryEmail = data.pendingEmail || email;
        toast(data.message || 'Verification code sent.', 'ok');
        render();
      } catch (err) {
        toast(err?.message || 'Could not send verification code.', 'bad');
        btn.disabled = false;
        btn.textContent = 'Send verification code';
      }
    });

    $('rec-verify-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!e.currentTarget.reportValidity()) return;
      if (!requireUserId() || demoMode) return;
      const otp = $('rec-otp').value.trim();
      const btn = $('btn-rec-verify');
      btn.disabled = true;
      btn.textContent = 'Verifying…';
      try {
        const data = await callEdgeFunction('recovery-email', { action: 'verify', otp }, session.access_token);
        S.recoveryEmail = data.recoveryEmail || S.pendingRecoveryEmail;
        S.recoveryVerified = true;
        S.pendingRecoveryEmail = '';
        S.email = S.recoveryEmail;
        toast(data.message || 'Recovery email verified!', 'ok');
        render();
      } catch (err) {
        toast(err?.message || 'Verification failed.', 'bad');
        btn.disabled = false;
        btn.textContent = 'Verify';
      }
    });
    $('admin-lookup-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!e.currentTarget.reportValidity()) return;
      if (demoMode || !isAdmin || !requireUserId()) return;
      const username = $('adm-username').value.trim().toLowerCase();
      adminSearchUser = username;
      adminLookupAcct = null;
      adminTempPass = '';
      adminStatusMsg = '';
      adminErrorMsg = '';
      const btn = $('adm-search-btn');
      btn.disabled = true;
      btn.textContent = 'Searching…';
      try {
        const { data: sessData } = await sb.auth.getSession();
        const activeToken = sessData?.session?.access_token || session?.access_token;
        const data = await callEdgeFunction('admin-recovery', { action: 'lookup', username }, activeToken);
        adminLookupAcct = data.account;
      } catch (err) {
        adminErrorMsg = err?.message || 'Could not look up student account.';
      } finally {
        render();
      }
    });

    $('adm-verified-chk')?.addEventListener('change', (e) => {
      const btn = $('adm-gen-btn');
      if (btn) btn.disabled = !e.target.checked;
    });

    $('adm-gen-btn')?.addEventListener('click', async () => {
      if (demoMode || !isAdmin || !adminLookupAcct?.username || !requireUserId()) return;
      const btn = $('adm-gen-btn');
      btn.disabled = true;
      btn.textContent = 'Generating…';
      adminErrorMsg = '';
      adminStatusMsg = '';
      try {
        const { data: sessData } = await sb.auth.getSession();
        const activeToken = sessData?.session?.access_token || session?.access_token;
        const data = await callEdgeFunction(
          'admin-recovery',
          { action: 'reset-password', username: adminLookupAcct.username },
          activeToken
        );
        adminTempPass = data.temporaryPassword || '';
        adminStatusMsg = `Temporary password issued for @${data.username}. Existing sessions were revoked.`;
      } catch (err) {
        adminErrorMsg = err?.message || 'Could not issue temporary password.';
      } finally {
        render();
      }
    });

    $('adm-copy-btn')?.addEventListener('click', async () => {
      const inp = $('adm-temp-val');
      if (!inp?.value) return;
      try {
        await navigator.clipboard.writeText(inp.value);
        toast('Temporary password copied!', 'ok');
      } catch {
        inp.select();
        toast('Select and copy the temporary password.', 'ok');
      }
    });

    $('btn-clear-all')?.addEventListener('click', () => {
      confirmM('This deletes all your transactions, category budgets, and savings goals.', async () => {
        const uidVal = requireUserId();
        if (!uidVal) return;
        try {
          if (!demoMode) {
            const [r1, r2, r3, r4] = await Promise.all([
              sb.from('transactions').delete().eq('user_id', uidVal),
              sb.from('category_budgets').delete().eq('user_id', uidVal),
              sb.from('savings_goals').delete().eq('user_id', uidVal),
              sb.from('profiles').update({ monthly_budget: 0 }).eq('id', uidVal),
            ]);
            if (r1.error) throw r1.error;
            if (r2.error) throw r2.error;
            if (r3.error) throw r3.error;
            if (r4.error) throw r4.error;
          }
          S.txs = [];
          S.budgets = {};
          S.goals = [];
          S.budget = 0;
          toast('All data cleared.');
          render();
        } catch (err) {
          handleSupabaseError(err, 'Could not clear data.');
        }
      });
    });
  }

  function bindTxRowEvents() {
    document.querySelectorAll('[data-edit-tx]').forEach((b) => { b.onclick = () => txForm(b.dataset.editTx); });
    document.querySelectorAll('[data-del-tx]').forEach((b) => { b.onclick = () => delTx(b.dataset.delTx); });
  }

  /* ---------- Bootstrap & Auth Listener ---------- */
  function readAuthCallbackParams() {
    const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
    const hashParams = new URLSearchParams(hash);
    const queryParams = new URLSearchParams(window.location.search);
    const type = hashParams.get('type') || queryParams.get('type') || '';
    const code = queryParams.get('code') || '';
    const errDesc = hashParams.get('error_description') || queryParams.get('error_description') || '';
    const errCode = hashParams.get('error') || queryParams.get('error') || '';
    const hasAuthCallback =
      Boolean(type || code || errDesc || errCode || hashParams.has('access_token') || hashParams.has('refresh_token'));
    return { type, code, errDesc, errCode, hasAuthCallback };
  }

  function clearAuthUrlParams() {
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }

  async function init() {
    if (!sb) {
      appLoading = false;
      render();
      return;
    }

    const cb = readAuthCallbackParams();
    if (cb.errDesc || cb.errCode) {
      authError = cb.errDesc ? cb.errDesc.replace(/\+/g, ' ') : 'Email verification link is invalid or has expired.';
      clearAuthUrlParams();
    }

    sb.auth.onAuthStateChange(async (event, newSession) => {
      if (event === 'PASSWORD_RECOVERY') {
        session = newSession;
        authView = 'recovery';
        appLoading = false;
        render();
        return;
      }
      if (event === 'SIGNED_OUT') {
        session = null;
        if (!demoMode) S = null;
        appLoading = false;
        render();
        return;
      }
      if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && newSession) {
        const prevUid = session?.user?.id;
        session = newSession;
        if (!demoMode && (!S || prevUid !== newSession.user.id) && !(mustChangePassword && prevUid === newSession.user.id)) {
          await loadUserData(newSession);
        }
      }
    });

    try {
      let { data, error } = await sb.auth.getSession();
      if (error) throw error;

      if (!data.session && cb.code) {
        const exRes = await sb.auth.exchangeCodeForSession(cb.code);
        if (exRes.error) throw exRes.error;
        data = { session: exRes.data.session };
      }

      session = data.session;

      if (cb.hasAuthCallback) {
        clearAuthUrlParams();
      }

      if (session) {
        if (cb.type === 'recovery') {
          authView = 'recovery';
          appLoading = false;
          render();
          return;
        }
        await loadUserData(session);
        if (cb.type === 'signup' || cb.type === 'email') {
          toast('Email verified! Welcome to Student Finance.', 'ok');
        }
      } else {
        if ((cb.type === 'signup' || cb.type === 'email') && !authError) {
          authSuccess = 'Email verified! Please log in to open your dashboard.';
        }
        appLoading = false;
        render();
      }
    } catch (err) {
      if (cb.hasAuthCallback) {
        clearAuthUrlParams();
      }
      authError = err?.message || 'Could not restore session.';
      appLoading = false;
      render();
    }
  }

  init();
})();
