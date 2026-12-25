/* Core of the demo: stored state, scope and feature-switch rules, shared components, router and page shell.
   In the live portal the scope and switch rules below are enforced on the server, not in the browser. */
(function () {
  'use strict';
  const KEY = 'trackatool-demo-v1';
  const P = (window.P = { views: {} });

  function fresh() { return { db: JSON.parse(JSON.stringify(window.SEED)), userId: null, ctx: null }; }
  let store;
  try { store = JSON.parse(sessionStorage.getItem(KEY)) || fresh(); } catch (err) { store = fresh(); }
  P.db = store.db;
  P.save = function () { try { sessionStorage.setItem(KEY, JSON.stringify(store)); } catch (err) { /* private mode: keep going in memory */ } };

  /* ---------- formatting ---------- */
  const DAY = 864e5;
  const esc = (P.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  P.day = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
  P.asDate = v => (typeof v === 'number' ? P.day(v) : new Date(v + 'T00:00:00'));
  P.fmt = v => (v == null || v === '' ? '' : P.asDate(v).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/ /g, '\u00a0'));
  P.daysFrom = v => Math.round((P.asDate(v) - P.day(0)) / DAY);
  const aud = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 });
  P.money = n => aud.format(n || 0);
  P.plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  P.fyLabel = function () { const d = new Date(), y = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1; return y + '–' + String(y + 1).slice(2); };

  /* ---------- lookups ---------- */
  P.user = () => P.db.users.find(u => u.id === store.userId) || null;
  P.ctx = () => store.ctx;
  P.site = id => P.db.sites.find(s => s.id === id);
  P.dept = id => P.db.depts.find(d => d.id === id);
  P.deptName = id => (P.dept(id) || {}).name || '';
  P.asset = id => P.db.assets.find(a => a.id === id);
  P.tray = id => P.db.trays.find(t => t.id === id);
  P.job = no => P.db.jobs.find(j => String(j.no) === String(no));
  P.personName = id => (P.db.users.find(u => u.id === id) || {}).name || id || '';
  P.itemDesc = it => it.desc || (P.asset(it.a) || {}).desc || 'Item';
  P.assetState = a => ({ 'In service': 'At your site', 'In for service': 'At TIE', 'In transit to you': 'On its way back to you', Decommissioned: 'Decommissioned' }[a.status] || a.status);

  /* ---------- scope: which sites and departments a user can reach ---------- */
  P.scopeRows = function (u) {
    u = u || P.user();
    const rows = [];
    if (!u || u.status !== 'Active') return rows;
    u.scopes.forEach(s => {
      const role = P.db.roles[s.role];
      const add = (clientId, deptId) => rows.push({ clientId, deptId: deptId || null, role, roleCode: s.role });
      if (s.level === 'Group') P.db.sites.filter(x => x.groupId === s.groupId).forEach(x => add(x.id));
      else if (s.level === 'Site') add(s.clientId);
      else if (s.level === 'Department') add(s.clientId, s.deptId);
      else if (s.level === 'Rep') P.db.sites.filter(x => x.repId === u.staffId).forEach(x => add(x.id));
    });
    return rows;
  };
  P.rowsFor = (clientId, deptId) => P.scopeRows().filter(r => r.clientId === clientId && (!r.deptId || !deptId || r.deptId === deptId));
  P.inScope = rec => !!rec && P.rowsFor(rec.clientId, rec.deptId).length > 0;
  P.inCtx = rec => P.inScope(rec) && (store.ctx === 'all' || rec.clientId === store.ctx);
  P.can = (flag, clientId, deptId) => P.rowsFor(clientId, deptId).some(r => r.role[flag]);
  P.sites = function () { const ids = P.scopeRows().map(r => r.clientId); return P.db.sites.filter(s => ids.includes(s.id)); };
  P.ctxSites = () => (store.ctx === 'all' ? P.sites() : P.sites().filter(s => s.id === store.ctx));
  P.canAny = flag => P.ctxSites().some(s => P.can(flag, s.id));
  P.depts = () => P.db.depts.filter(d => P.inCtx({ clientId: d.clientId, deptId: d.id }));
  P.isStaff = () => !!(P.user() || {}).staffId;
  P.isGroupUser = () => (P.user() || { scopes: [] }).scopes.some(s => s.level === 'Group');
  P.roleSummary = function (u) {
    return u.scopes.map(s => {
      const where = s.level === 'Group' ? (P.db.groups.find(g => g.id === s.groupId) || {}).name
        : s.level === 'Site' ? P.site(s.clientId).name
        : s.level === 'Department' ? P.deptName(s.deptId)
        : (P.db.staff.find(t => t.id === u.staffId) || {}).region;
      return P.db.roles[s.role].name + (where ? ', ' + where : '');
    }).join('; ');
  };

  /* ---------- feature switches: site setting, then group setting, then the default ---------- */
  P.featureInfo = function (code, clientId) {
    const fs = P.db.featureSettings, site = P.site(clientId);
    const own = fs.find(x => x.code === code && x.clientId === clientId);
    if (own) return { on: own.on, source: 'Site setting' };
    const grp = site && site.groupId && fs.find(x => x.code === code && x.groupId === site.groupId);
    if (grp) return { on: grp.on, source: 'Group setting' };
    return { on: !!(P.db.features.find(f => f.code === code) || {}).on, source: 'Default' };
  };
  P.feature = (code, clientId) => P.featureInfo(code, clientId).on;
  P.featureAny = code => P.ctxSites().some(s => P.feature(code, s.id));
  P.spend = (clientId, deptId) => P.can('spend', clientId, deptId) && P.feature('SPEND', clientId);

  /* ---------- record lists, always filtered by scope, working site and switch ---------- */
  const list = (key, code) => () => P.db[key].filter(r => P.inCtx(r) && P.feature(code, r.clientId));
  P.jobs = list('jobs', 'JOBS');
  P.assets = list('assets', 'ASSETS');
  P.trays = list('trays', 'TRAYS');
  P.requests = list('requests', 'REQUESTS');
  P.ncrs = list('ncrs', 'NCR');
  P.enquiries = list('enquiries', 'ENQUIRY');
  P.jobTotal = j => j.items.reduce((t, it) => t + (it.decision === 'Decline' ? 0 : it.price || 0), 0);
  P.trayAssets = id => P.db.assets.filter(a => a.trayId === id);
  P.docs = function (j) {
    const d = [];
    if (j.quoteSent != null) d.push({ name: 'Quote', priced: true });
    if (['S8', 'S9'].includes(j.status)) d.push({ name: 'Service report' }, { name: 'Delivery docket' }, { name: 'Conformance certificate' }, { name: 'Invoice', priced: true });
    return d.filter(x => !x.priced || P.spend(j.clientId, j.deptId));
  };

  /* ---------- audit trail and messages ---------- */
  P.log = function (what, clientId) {
    const u = P.user(); if (!u) return;
    P.db.log.unshift({ at: new Date().toISOString(), userId: u.id, what, clientId: clientId || (store.ctx !== 'all' ? store.ctx : null), onBehalf: !!u.staffId });
    P.save();
  };
  let toastTimer;
  P.toast = function (msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 5200);
  };

  /* ---------- shared components ---------- */
  P.page = (title, body, o) => {
    o = o || {};
    return `${o.back ? `<a class="back" href="${o.back[0]}">Back to ${esc(o.back[1])}</a>` : ''}
      <div class="page-head"><div><h1>${esc(title)}</h1>${o.sub ? `<p class="sub">${o.sub}</p>` : ''}</div>${o.actions ? `<div class="page-actions">${o.actions}</div>` : ''}</div>${body}`;
  };
  P.table = function (cols, rows, empty) {
    cols = cols.filter(Boolean);
    if (!rows.length) return `<p class="empty">${empty || 'Nothing to show here yet.'}</p>`;
    const cell = (c, r) => (c.c ? c.c(r) : esc(c.v(r)));
    return `<div class="table-wrap"><table><thead><tr>${cols.map(c => `<th scope="col"${c.num ? ' class="num"' : ''}>${esc(c.h)}</th>`).join('')}</tr></thead><tbody>${
      rows.map(r => `<tr>${cols.map(c => `<td${c.num ? ' class="num"' : ''}>${cell(c, r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  };
  P.siteCol = () => (store.ctx === 'all' ? { h: 'Site', v: r => P.site(r.clientId).name } : null);
  P.facts = pairs => `<dl class="facts">${pairs.filter(Boolean).map(p => `<div><dt>${esc(p[0])}</dt><dd>${p[1]}</dd></div>`).join('')}</dl>`;
  P.chip = (text, kind) => `<span class="chip${kind ? ' chip-' + kind : ''}">${esc(text)}</span>`;
  P.section = (title, body, extra) => `<section class="block"><div class="block-head"><h2>${esc(title)}</h2>${extra || ''}</div>${body}</section>`;
  P.options = (items, selected, blank) => (blank != null ? `<option value="">${esc(blank)}</option>` : '') +
    items.map(i => { const v = Array.isArray(i) ? i[0] : i, l = Array.isArray(i) ? i[1] : i; return `<option value="${esc(v)}"${String(v) === String(selected) ? ' selected' : ''}>${esc(l)}</option>`; }).join('');

  /* The stage track: solid = done, striped = where it is now (amber when it is waiting on the customer). */
  P.steps = function (names, idx, mode, big) {
    const cls = i => (i < idx ? 'done' : i === idx ? mode : 'ahead');
    const label = `Stage ${idx + 1} of ${names.length}: ${names[idx]}`;
    if (!big) return `<span class="track" role="img" aria-label="${esc(label)}">${names.map((n, i) => `<i class="${cls(i)}"></i>`).join('')}</span>`;
    return `<ol class="track-big" aria-label="${esc(label)}">${names.map((n, i) => `<li class="${cls(i)}"${i === idx ? ' aria-current="step"' : ''}><i></i><span>${esc(n)}</span></li>`).join('')}</ol>`;
  };
  P.STAGES = ['Received', 'Assessed', 'Quote', 'Repair', 'Quality check', 'Despatched'];
  P.track = function (job, big) {
    const st = P.db.status[job.status];
    return P.steps(P.STAGES, st.step, st.done ? 'done' : st.wait ? 'wait' : 'now', big);
  };
  P.statusText = function (job) {
    const st = P.db.status[job.status];
    return `<span class="status${st.wait ? ' is-wait' : ''}">${esc(st.label)}</span>`;
  };
  P.due = function (next) {
    if (next == null) return '';
    if (next < 0) return P.chip('Overdue by ' + P.plural(-next, 'day'), 'alert');
    if (next <= 30) return P.chip('Due in ' + P.plural(next, 'day'), 'wait');
    return `<span class="muted">Due ${P.fmt(next)}</span>`;
  };

  /* ---------- sign-in ---------- */
  function pickCtx() {
    const sites = P.sites(), u = P.user();
    store.ctx = (u && u.staffId) || sites.length === 1 ? (sites[0] || {}).id : 'all';
  }
  P.signIn = function (id) {
    store.userId = id; pickCtx(); if (P.user().status === 'Active') P.log('Signed in'); P.save();
    location.hash = P.isGroupUser() && P.featureAny('GROUP_DASHBOARD') ? '#/group' : '#/home';
    render();
  };
  P.setCtx = function (v) { store.ctx = v; P.save(); location.hash = '#/home'; render(); };
  P.reset = function () { try { sessionStorage.removeItem(KEY); } catch (err) { /* ignore */ } location.href = location.pathname + '#/signin'; location.reload(); };

  function signinView(refused) {
    const demo = { no: 0, status: 'S5', items: [] };
    return `<div class="signin">
      <div class="signin-intro">
        <p class="wordmark">TrackATool <span>Customer portal</span></p>
        <h1>Every instrument, from your bench to ours and back.</h1>
        <p class="lead">See where each job, tray and instrument is, approve quotes, book pickups and raise requests without phoning TIE Surgical.</p>
        <div class="signin-sample" aria-hidden="true">
          <p><strong>Job 61840</strong> Kerrison rongeurs, Theatre CSSD</p>${P.track(demo, true)}
        </div>
        <p class="note">This is a demo. The hospitals, people, instruments and prices are made up, and nothing you do is saved or sent.</p>
      </div>
      <div class="signin-users">
        ${refused ? `<p class="notice notice-alert" role="alert"><strong>Sign-in refused.</strong> ${esc(refused)}’s access has been disabled. Choose someone else, or use “Start again” below to reset the demo.</p>` : ''}
        <h2>Choose who to sign in as</h2>
        <p class="muted">The live portal signs customers in with their email, a password and a second factor. Here, pick a person to see what their role can see and do.</p>
        <ul>${P.db.users.filter(u => u.demo).map(u => `<li><button class="user-pick" data-act="signin" data-id="${u.id}">
          <strong>${esc(u.name)}</strong><span>${esc(P.roleSummary(u))}</span><em>${esc(u.blurb)}</em></button></li>`).join('')}</ul>
        <p class="muted signin-reset"><button class="linkish" data-act="reset">Start again</button> to undo every change made in this demo.</p>
      </div></div>`;
  }

  /* ---------- shell ---------- */
  function navItems() {
    const any = P.featureAny, items = [];
    if (P.isGroupUser() && P.sites().some(s => P.feature('GROUP_DASHBOARD', s.id))) items.push(['group', 'Group overview']);
    items.push(['home', 'Home']);
    if (any('JOBS')) items.push(['jobs', 'Jobs']);
    if (any('QUOTE_APPROVAL') && any('JOBS')) items.push(['quotes', 'Quotes', P.jobs().filter(j => j.status === 'S4' && P.feature('QUOTE_APPROVAL', j.clientId)).length]);
    if (any('ASSETS')) items.push(['assets', 'Assets']);
    if (any('TRAYS')) items.push(['trays', 'Trays']);
    if (any('REQUESTS')) items.push(['requests', 'Requests']);
    if (any('NCR')) items.push(['issues', 'Reported issues']);
    if (any('ENQUIRY')) items.push(['enquiries', 'Enquiries']);
    items.push(['reports', 'Reports']);
    if (P.canAny('admin')) items.push(['users', 'Users'], ['activity', 'Activity log']);
    if (P.isStaff()) items.push(['features', 'Feature switches']);
    return items;
  }
  function shell(name, out) {
    const u = P.user(), sites = P.sites(), site = store.ctx !== 'all' ? P.site(store.ctx) : null;
    const picker = sites.length > 1
      ? `<label class="ctx"><span>${P.isStaff() ? 'Customer' : 'Site'}</span><select id="ctx">${P.isStaff() ? '' : '<option value="all"' + (store.ctx === 'all' ? ' selected' : '') + '>All your sites</option>'}${
          sites.map(s => `<option value="${s.id}"${s.id === store.ctx ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>`
      : `<p class="ctx"><span>Site</span><strong>${esc(site ? site.name : '')}</strong></p>`;
    return `<div class="demo-strip">Demo with made-up hospitals, people and instruments. Nothing is saved or sent.
        <button class="linkish" data-act="reset">Start again</button></div>
      <div class="frame">
        <nav class="side" aria-label="Main">
          <a class="brand" href="#/home">TrackATool <span>Customer portal</span></a>
          <div class="nav-links">${navItems().map(n => `<a href="#/${n[0]}"${n[0] === name ? ' aria-current="page"' : ''}>${esc(n[1])}${n[2] ? `<b>${n[2]}</b>` : ''}</a>`).join('')}</div>
          <p class="side-foot">TIE Surgical</p>
        </nav>
        <div class="body">
          <header class="top">
            ${picker}
            <form id="search-form" role="search"><input type="search" name="q" aria-label="Search jobs, instruments, serials and trays" placeholder="Search jobs, instruments, serials, trays"></form>
            <div class="who"><div><strong>${esc(u.name)}</strong><span>${esc(P.roleSummary(u))}</span></div><button class="btn btn-quiet" data-act="signout">Sign out</button></div>
          </header>
          ${P.isStaff() && site ? `<div class="acting" role="note">You are acting for <strong>${esc(site.name)}</strong> as a TIE account manager. Everything you do here is recorded as done on the customer’s behalf.</div>` : ''}
          <main id="main" tabindex="-1">${out.html}</main>
        </div>
      </div>`;
  }

  /* ---------- router ---------- */
  function parse() {
    const h = location.hash.replace(/^#\/?/, ''), i = h.indexOf('?');
    const path = i < 0 ? h : h.slice(0, i), q = {};
    new URLSearchParams(i < 0 ? '' : h.slice(i + 1)).forEach((v, k) => { q[k] = v; });
    return { parts: path.split('/').filter(Boolean).map(decodeURIComponent), q };
  }
  let lastHash = null;
  function render() {
    const app = document.getElementById('app'), route = parse();
    let u = P.user(), refused = '';
    /* Signed in but not an active portal user: refused, as the live portal does on the next request. */
    if (u && u.status !== 'Active') { refused = u.name; store.userId = null; P.save(); u = null; }
    if (!u || route.parts[0] === 'signin') {
      if (u && route.parts[0] === 'signin') { store.userId = null; P.save(); }
      app.innerHTML = signinView(refused); document.title = 'Sign in | TrackATool demo'; return;
    }
    if (!P.ctxSites().length) pickCtx();
    const name = route.parts[0] || 'home';
    const view = P.views[name] || P.views.notfound;
    const out = view(route.parts.slice(1), route.q) || P.views.notfound();
    app.innerHTML = shell(name, out);
    document.title = out.title + ' | TrackATool demo';
    if (out.mount) out.mount(document.getElementById('main'));
    if (lastHash !== location.hash) { window.scrollTo(0, 0); lastHash = location.hash; }
  }
  P.render = render;
  P.go = function (hash) { if (location.hash === hash) render(); else location.hash = hash; };

  P.start = function () {
    const want = new URLSearchParams(location.search).get('user');
    if (want && P.db.users.some(x => x.id === want && x.demo) && store.userId !== want) { store.userId = want; pickCtx(); }
    window.addEventListener('hashchange', render);
    document.addEventListener('click', function (ev) {
      if (ev.target.closest('.skip')) { ev.preventDefault(); const m = document.getElementById('main'); if (m) m.focus(); return; }
      const b = ev.target.closest('[data-act]'); if (!b) return;
      const act = b.dataset.act;
      if (act === 'signin') P.signIn(b.dataset.id);
      else if (act === 'signout') { P.log('Signed out'); store.userId = null; P.save(); P.go('#/signin'); }
      else if (act === 'reset') P.reset();
    });
    document.addEventListener('change', function (ev) { if (ev.target.id === 'ctx') P.setCtx(ev.target.value); });
    document.addEventListener('submit', function (ev) {
      if (ev.target.id !== 'search-form') return;
      ev.preventDefault();
      const q = ev.target.q.value.trim();
      if (q) P.go('#/search?q=' + encodeURIComponent(q));
    });
    render();
  };
})();
