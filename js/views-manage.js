/* Views: group overview, reports, users, feature switches, activity log, search. */
(function () {
  'use strict';
  const P = window.P, e = P.esc, V = P.views;
  const siteName = r => P.site(r.clientId).name;
  const openJob = j => !['S8', 'S9'].includes(j.status);

  /* ---------- Group overview (GRP-01 to GRP-04) ---------- */
  V.group = function () {
    if (!P.isGroupUser()) return null;
    const sites = P.sites().filter(s => P.feature('GROUP_DASHBOARD', s.id));
    if (!sites.length) return null;
    const group = P.db.groups.find(g => g.id === sites[0].groupId);
    const spendSites = sites.filter(s => P.spend(s.id));
    const stat = s => {
      const jobs = P.db.jobs.filter(j => j.clientId === s.id), open = jobs.filter(openJob), q = jobs.filter(j => j.status === 'S4');
      return { open: open.length, items: open.reduce((t, j) => t + j.items.length, 0), quotes: q.length, oldest: q.length ? Math.max(...q.map(j => -j.quoteSent)) : 0 };
    };
    const tiles = sites.map(s => {
      const x = stat(s), sp = P.spend(s.id), ch = Math.round(((s.spend.fy - s.spend.last) / s.spend.last) * 100);
      return `<article class="site-tile"><h3>${e(s.name)}</h3>
        <p>${P.chip(s.state)} ${s.agreement ? P.chip('Service agreement', 'ok') : P.chip('No agreement')}</p>
        <dl class="figures"><div><dt>Open jobs</dt><dd>${x.open}</dd></div><div><dt>Open items</dt><dd>${x.items}</dd></div>
          <div><dt>Quotes awaiting approval</dt><dd>${x.quotes}${x.quotes ? `<span class="under">oldest ${P.plural(x.oldest, 'day')}</span>` : ''}</dd></div></dl>
        ${sp ? `<p class="tile-spend"><strong>${P.money(s.spend.fy)}</strong> this financial year, ${ch >= 0 ? 'up' : 'down'} ${Math.abs(ch)}% on ${P.money(s.spend.last)} last year</p>` : ''}
        <button class="btn" data-open="${s.id}">Open ${e(s.name)}</button></article>`;
    }).join('');

    const max = Math.max(...spendSites.map(s => s.spend.fy), 1);
    const chart = spendSites.length ? `<figure class="barchart" aria-label="Spend this financial year by site">${spendSites.slice().sort((a, b) => b.spend.fy - a.spend.fy).map(s => `
        <div class="bar-row"><span class="bar-name">${e(s.name)}</span>
          <span class="bar-slot"><span class="bar" tabindex="0" style="width:${((s.spend.fy / max) * 100).toFixed(1)}%" data-tip="${e(s.name)}: ${P.money(s.spend.fy)} this year, ${P.money(s.spend.last)} last year"></span><span class="bar-value">${P.money(s.spend.fy)}</span></span></div>`).join('')}
      </figure>` : '';
    const types = Object.keys(sites[0].byType);
    const byType = spendSites.length ? P.table([
      { h: 'Site', v: s => s.name }, ...types.map(t => ({ h: t, num: true, v: s => P.money(s.byType[t]) })),
      { h: 'This year', num: true, c: s => `<strong>${P.money(s.spend.fy)}</strong>` }, { h: 'Last year', num: true, v: s => P.money(s.spend.last) }
    ], spendSites) : '';

    const html = P.page(group.name, `<div class="tiles">${tiles}</div>
      ${spendSites.length ? P.section(`Spend by site, financial year ${P.fyLabel()} to date`, chart + byType +
        `<p class="muted">Spend is ex GST and counts only the period each site has belonged to the group.</p>`) : ''}`,
      { sub: `${P.plural(sites.length, 'site')} in the group. Open a site to see its jobs, assets and trays.`, actions: `<a class="btn" href="#/reports">Cross-site reports</a>` });
    return { title: 'Group overview', html, mount(root) {
      root.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => P.setCtx(b.dataset.open)));
    } };
  };

  /* ---------- Reports (RPT-01, RPT-02, QTE-07, GRP-03) ---------- */
  const anySpend = () => P.ctxSites().some(s => P.spend(s.id));
  const REPORTS = [
    { key: 'in-progress', title: 'Items in progress', desc: 'Every item TIE has now, and the stage it is at.',
      rows: () => { const r = []; P.jobs().filter(openJob).forEach(j => j.items.forEach(it => r.push({ j, it, clientId: j.clientId }))); return r; },
      cols: [{ h: 'Job', v: r => r.j.no }, { h: 'Site', v: siteName }, { h: 'Department', v: r => P.deptName(r.j.deptId) }, { h: 'Item', v: r => P.itemDesc(r.it) },
        { h: 'Your ID', v: r => P.asset(r.it.a).instId }, { h: 'Stage', v: r => P.db.status[r.j.status].label }, { h: 'Logged', v: r => P.fmt(r.j.logged) }, { h: 'Expected back', v: r => P.fmt(r.j.eta) }] },
    { key: 'quotes', title: 'Outstanding quotes', desc: 'Quotes waiting for a decision, oldest first.',
      rows: () => P.jobs().filter(j => j.status === 'S4').sort((a, b) => a.quoteSent - b.quoteSent),
      cols: [{ h: 'Job', v: j => j.no }, { h: 'Site', v: siteName }, { h: 'Department', v: j => P.deptName(j.deptId) }, { h: 'Items', num: true, v: j => j.items.length },
        { h: 'Quote sent', v: j => P.fmt(j.quoteSent) }, { h: 'Days waiting', num: true, v: j => -j.quoteSent }, { h: 'Total ex GST', num: true, v: j => (P.spend(j.clientId, j.deptId) ? P.money(P.jobTotal(j)) : '') }] },
    { key: 'trays-due', title: 'Tray service due', desc: 'Trays overdue or due in the next 90 days.',
      rows: () => P.trays().filter(t => t.next <= 90).sort((a, b) => a.next - b.next),
      cols: [{ h: 'Tray', v: t => t.name }, { h: 'Site', v: siteName }, { h: 'Department', v: t => P.deptName(t.deptId) }, { h: 'Last service', v: t => P.fmt(t.last) },
        { h: 'Next service', v: t => P.fmt(t.next) }, { h: 'Days until due', num: true, v: t => t.next }] },
    { key: 'whereabouts', title: 'Asset whereabouts', desc: 'Where every asset is right now.',
      rows: () => P.assets(),
      cols: [{ h: 'Asset', v: a => a.desc }, { h: 'Your ID', v: a => a.instId }, { h: 'Serial', v: a => a.serial }, { h: 'Site', v: siteName }, { h: 'Department', v: a => P.deptName(a.deptId) },
        { h: 'Where it is', v: a => P.assetState(a) }, { h: 'Open job', v: a => { const j = P.jobs().find(x => x.status !== 'S9' && x.items.some(it => it.a === a.id)); return j ? j.no : ''; } }] },
    { key: 'warranty', title: 'Warranty', desc: 'Assets still inside the maker’s or TIE’s warranty.',
      rows: () => P.assets().filter(a => a.warrantyTo && P.daysFrom(a.warrantyTo) >= 0),
      cols: [{ h: 'Asset', v: a => a.desc }, { h: 'Your ID', v: a => a.instId }, { h: 'Serial', v: a => a.serial }, { h: 'Site', v: siteName }, { h: 'Department', v: a => P.deptName(a.deptId) }, { h: 'Warranty ends', v: a => P.fmt(a.warrantyTo) }] },
    { key: 'service-cost', title: 'Service history and maintenance cost', desc: 'What each asset has cost to maintain against what it cost to buy.', spend: true,
      rows: () => P.assets().filter(a => P.spend(a.clientId, a.deptId)).map(a => { const h = P.history(a.id); return { a, clientId: a.clientId, n: h.length, cost: h.reduce((t, r) => t + (r.it.decision === 'Decline' ? 0 : r.it.price || 0), 0) }; }).sort((x, y) => y.cost - x.cost),
      cols: [{ h: 'Asset', v: r => r.a.desc }, { h: 'Your ID', v: r => r.a.instId }, { h: 'Site', v: siteName }, { h: 'Jobs', num: true, v: r => r.n },
        { h: 'Maintenance ex GST', num: true, v: r => P.money(r.cost) }, { h: 'Purchase cost ex GST', num: true, v: r => P.money(r.a.cost) }, { h: 'Share of purchase cost', num: true, v: r => Math.round((r.cost / r.a.cost) * 100) + '%' }] },
    { key: 'declines', title: 'Quote decline reasons', desc: 'Why quoted work did not go ahead.',
      rows: () => P.db.declines.filter(P.inCtx).sort((a, b) => b.at - a.at),
      cols: [{ h: 'Date', v: d => P.fmt(d.at) }, { h: 'Site', v: siteName }, { h: 'Department', v: d => P.deptName(d.deptId) }, { h: 'Item', v: d => d.item }, { h: 'Reason', v: d => d.reason },
        { h: 'Quoted ex GST', num: true, v: d => (P.spend(d.clientId, d.deptId) ? P.money(d.value) : '') }] }
  ];

  V.reports = function (parts) {
    const list = REPORTS.filter(r => !r.spend || anySpend());
    if (!parts[0]) {
      return { title: 'Reports', html: P.page('Reports', `<ul class="report-list">${list.map(r => `<li><a href="#/reports/${r.key}">${e(r.title)}</a><span class="muted">${e(r.desc)}</span></li>`).join('')}</ul>`,
        { sub: e(P.ctx() === 'all' ? 'Across all your sites. Every report can be exported.' : 'For ' + P.site(P.ctx()).name + '. Every report can be exported.') }) };
    }
    const rep = list.find(r => r.key === parts[0]); if (!rep) return null;
    const rows = rep.rows();
    const html = P.page(rep.title, `<p class="count">${P.plural(rows.length, 'row')}</p>` + P.table(rep.cols, rows, 'Nothing to report.'),
      { back: ['#/reports', 'reports'], sub: e(rep.desc), actions: rows.length ? `<button class="btn" id="csv">Export to CSV</button>` : '' });
    return { title: rep.title, html, mount(root) {
      const b = root.querySelector('#csv'); if (!b) return;
      b.addEventListener('click', () => {
        const cell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
        const csv = [rep.cols.map(c => cell(c.h)).join(',')].concat(rows.map(r => rep.cols.map(c => cell(c.v(r))).join(','))).join('\r\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = rep.key + '.csv';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        P.log(`Exported the ${rep.title.toLowerCase()} report (${P.plural(rows.length, 'row')})`); P.toast('Exported. The export is logged.');
      });
    } };
  };

  /* ---------- Users (ADM-02, ADM-03) ---------- */
  V.users = function () {
    if (!P.canAny('admin')) return null;
    const me = P.user(), staff = P.isStaff();
    const sites = P.ctxSites().filter(s => P.can('admin', s.id)), siteIds = sites.map(s => s.id);
    const myGroups = P.ctx() === 'all' ? me.scopes.filter(s => s.level === 'Group' && P.db.roles[s.role].admin).map(s => s.groupId) : [];
    const rows = P.db.users.filter(u => !u.staffId && u.scopes.some(s => siteIds.includes(s.clientId) || myGroups.includes(s.groupId)));
    const groupOf = id => P.db.groups.find(g => g.id === id);
    const scopeOpts = myGroups.map(g => ['G:' + g, 'Whole group: ' + groupOf(g).name])
      .concat(sites.map(s => ['S:' + s.id, 'Whole site: ' + s.name]))
      .concat(P.db.depts.filter(d => siteIds.includes(d.clientId)).map(d => ['D:' + d.id, d.name + ', ' + P.site(d.clientId).name]));
    const roleOpts = (myGroups.length ? ['GROUP_ADMIN', 'GROUP_VIEWER'] : []).concat(['SITE_ADMIN', 'APPROVER', 'REQUESTER', 'VIEWER']).map(r => [r, P.db.roles[r].name]);
    const domainsFor = scope => {
      const kind = scope[0], id = scope.slice(2);
      if (kind === 'G') return groupOf(id).domains.concat(...P.db.sites.filter(s => s.groupId === id).map(s => s.domains));
      const site = P.site(kind === 'S' ? id : P.dept(id).clientId), g = site.groupId && groupOf(site.groupId);
      return site.domains.concat(g ? g.domains : []);
    };
    const html = P.page('Users', P.table([
      { h: 'Name', c: u => `${e(u.name)}${u.id === me.id ? ' <span class="muted">(you)</span>' : ''}<span class="under">${e(u.email)}</span>` },
      { h: 'Role and reach', v: u => P.roleSummary(u) },
      { h: 'Status', c: u => P.chip(u.status === 'Pending' ? 'Invitation sent' : u.status, u.status === 'Active' ? 'ok' : u.status === 'Pending' ? 'now' : '') },
      { h: '', c: u => (u.id === me.id ? '' : `<button class="linkish" data-toggle="${u.id}">${u.status === 'Disabled' ? 'Enable' : 'Disable'}</button>`) }
    ], rows, 'No users yet.') + P.section('Add a user', `<form id="add-user" class="panel" novalidate>
        <div id="errors" class="notice notice-alert" role="alert" tabindex="-1" hidden></div>
        <div class="grid"><label>Full name<input name="name" maxlength="80"></label><label>Work email<input name="email" type="email" maxlength="200"></label>
          <label>Role<select name="role">${P.options(roleOpts, 'REQUESTER')}</select></label><label>Reach<select name="scope">${P.options(scopeOpts, (scopeOpts.find(o => o[0][0] === 'D') || scopeOpts[0])[0])}</select></label></div>
        <p class="muted">${staff ? 'As a TIE account manager you can add any address. It is recorded as approved by you.' : 'You can add people at your organisation’s registered email domains. Your TIE account manager approves any other address.'}
          The person gets an invitation by email and sets their own password and second factor.</p>
        <button class="btn btn-primary">Send invitation</button></form>`),
      { sub: e(P.ctx() === 'all' ? 'People with access to your group and its sites.' : 'People with access to ' + P.site(P.ctx()).name + '.') });
    return { title: 'Users', html, mount(root) {
      root.querySelectorAll('[data-toggle]').forEach(b => b.addEventListener('click', () => {
        const u = P.db.users.find(x => x.id === b.dataset.toggle), off = u.status !== 'Disabled';
        u.status = off ? 'Disabled' : 'Active';
        P.log(`${off ? 'Disabled' : 'Enabled'} user ${u.name}`); P.save(); P.toast(off ? `${u.name} can no longer sign in. It takes effect on their next action.` : `${u.name} can sign in again.`); P.render();
      }));
      const f = root.querySelector('#add-user');
      f.addEventListener('submit', ev => {
        ev.preventDefault();
        const errs = [], name = f.name.value.trim(), email = f.email.value.trim().toLowerCase(), role = f.role.value, scope = f.scope.value, kind = scope[0];
        if (!name) errs.push('Enter the person’s full name.');
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errs.push('Enter a valid work email address.');
        else if (P.db.users.some(u => u.email.toLowerCase() === email)) errs.push('Someone with that email address already has access.');
        else if (!staff && !domainsFor(scope).includes(email.split('@')[1])) errs.push(`Only addresses at ${domainsFor(scope).join(' or ')} can be added here. Ask your TIE account manager to approve any other address.`);
        const need = { GROUP_ADMIN: 'G', GROUP_VIEWER: 'G', SITE_ADMIN: 'S', APPROVER: 'SD', REQUESTER: 'D', VIEWER: 'D' }[role];
        if (!need.includes(kind)) errs.push(`A ${P.db.roles[role].name.toLowerCase()} needs a reach of ${need === 'G' ? 'the whole group' : need === 'S' ? 'a whole site' : need === 'D' ? 'one department' : 'a whole site or one department'}.`);
        if (errs.length) { const box = root.querySelector('#errors'); box.hidden = false; box.innerHTML = `<strong>Fix ${P.plural(errs.length, 'thing')} before sending.</strong><ul>${errs.map(x => `<li>${e(x)}</li>`).join('')}</ul>`; box.focus(); return; }
        const id = scope.slice(2), sc = kind === 'G' ? { role, level: 'Group', groupId: id } : kind === 'S' ? { role, level: 'Site', clientId: id } : { role, level: 'Department', clientId: P.dept(id).clientId, deptId: id };
        P.db.users.push({ id: 'u' + P.db.nextUser++, name, email, status: 'Pending', scopes: [sc] });
        P.log(`Invited ${name} as ${P.db.roles[role].name.toLowerCase()}`); P.save(); P.toast(`Invitation queued for ${email}.`); P.render();
      });
    } };
  };

  /* ---------- Feature switches (TIE staff only) ---------- */
  V.features = function () {
    if (!P.isStaff() || P.ctx() === 'all') return null;
    const site = P.site(P.ctx());
    const html = P.page('Feature switches', P.table([
      { h: 'Feature', c: f => `${e(f.name)}<span class="under id">${e(f.code)}</span>` },
      { h: 'For this site', c: f => { const i = P.featureInfo(f.code, site.id); return P.chip(i.on ? 'On' : 'Off', i.on ? 'ok' : ''); } },
      { h: 'Comes from', v: f => P.featureInfo(f.code, site.id).source },
      { h: '', c: f => { const i = P.featureInfo(f.code, site.id); return `<button class="linkish" data-set="${f.code}" data-on="${i.on ? 0 : 1}">Turn ${i.on ? 'off' : 'on'}</button>${i.source === 'Site setting' ? ` <button class="linkish" data-clear="${f.code}">Use the default</button>` : ''}`; } }
    ], P.db.features), { sub: `What ${e(site.name)} can see and do. A site setting wins over the group’s setting, which wins over the default. Changes apply straight away.` });
    return { title: 'Feature switches', html, mount(root) {
      const drop = code => { P.db.featureSettings = P.db.featureSettings.filter(x => !(x.code === code && x.clientId === site.id)); };
      root.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => {
        drop(b.dataset.set); const on = b.dataset.on === '1'; P.db.featureSettings.push({ code: b.dataset.set, clientId: site.id, on });
        P.log(`Turned ${b.dataset.set} ${on ? 'on' : 'off'} for ${site.name}`); P.save(); P.render();
      }));
      root.querySelectorAll('[data-clear]').forEach(b => b.addEventListener('click', () => { drop(b.dataset.clear); P.log(`Reset ${b.dataset.clear} to the default for ${site.name}`); P.save(); P.render(); }));
    } };
  };

  /* ---------- Activity log (ADM-04) ---------- */
  V.activity = function () {
    if (!P.canAny('admin')) return null;
    const ids = P.ctxSites().map(s => s.id), me = P.user();
    const rows = P.db.log.filter(l => l.userId === me.id || ids.includes(l.clientId));
    const html = P.page('Activity log', P.table([
      { h: 'When', v: l => new Date(l.at).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) },
      { h: 'Who', v: l => P.personName(l.userId) }, { h: 'What', v: l => l.what }, { h: 'Site', v: l => (l.clientId ? P.site(l.clientId).name : '') },
      { h: 'On the customer’s behalf', c: l => (l.onBehalf ? P.chip('TIE staff', 'now') : '') }
    ], rows, 'Nothing recorded yet.'), { sub: 'Sign-ins, decisions, downloads, exports and user changes made in this demo session.' });
    return { title: 'Activity log', html };
  };

  /* ---------- Search across jobs, items, assets and trays (JOB-06) ---------- */
  V.search = function (parts, q) {
    const term = (q.q || '').trim(), t = term.toLowerCase();
    const has = (...xs) => xs.join(' ').toLowerCase().includes(t);
    const jobs = t ? P.jobs().filter(j => has(j.no, j.order, j.request, ...j.items.map(it => { const a = P.asset(it.a); return [a.desc, a.mfr, a.model, a.serial, a.instId, a.id].join(' '); }))) : [];
    const assets = t ? P.assets().filter(a => has(a.desc, a.mfr, a.model, a.serial, a.instId, a.id, a.gtin, (P.tray(a.trayId) || {}).name)) : [];
    const trays = t ? P.trays().filter(x => has(x.name, x.faculty)) : [];
    const total = jobs.length + assets.length + trays.length;
    const body = !t ? `<p class="empty">Type a job number, instrument name, manufacturer, model, tray name, your ID, a serial or a UDI in the search box.</p>`
      : !total ? `<p class="empty">Nothing matches “${e(term)}” in the sites and departments you can see.</p>`
      : (jobs.length ? P.section(`Jobs (${jobs.length})`, P.table([{ h: 'Job', c: j => `<a class="id" href="#/jobs/${j.no}">${j.no}</a>` }, P.siteCol(), { h: 'Items', v: j => j.items.map(P.itemDesc).join(', ') }, { h: 'Stage', c: j => P.track(j) + P.statusText(j) }], jobs)) : '') +
        (assets.length ? P.section(`Assets (${assets.length})`, P.table([{ h: 'Asset', c: a => `<a href="#/assets/${a.id}">${e(a.desc)}</a><span class="under">${e(a.mfr)} ${e(a.model)}</span>` }, P.siteCol(), { h: 'Your ID', c: a => `<span class="id">${e(a.instId)}</span>` }, { h: 'Serial', c: a => `<span class="id">${e(a.serial)}</span>` }, { h: 'Where it is', v: a => P.assetState(a) }], assets)) : '') +
        (trays.length ? P.section(`Trays (${trays.length})`, P.table([{ h: 'Tray', c: x => `<a href="#/trays/${x.id}">${e(x.name)}</a>` }, P.siteCol(), { h: 'Department', v: x => P.deptName(x.deptId) }, { h: 'Next service', c: x => P.due(x.next) }], trays)) : '');
    return { title: 'Search', html: P.page(t ? `Results for “${term}”` : 'Search', body, { sub: t ? P.plural(total, 'result') : '' }) };
  };
})();
