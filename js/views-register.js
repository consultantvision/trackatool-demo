/* Views: asset register and trays. */
(function () {
  'use strict';
  const P = window.P, e = P.esc, V = P.views;

  const stateChip = a => P.chip(P.assetState(a), a.status === 'Decommissioned' ? 'alert' : a.status === 'In service' ? '' : 'now');
  const inWarranty = a => a.warrantyTo && P.daysFrom(a.warrantyTo) >= 0;
  /* Service history is filtered by scope too, so a department user never sees another department's jobs through an asset. */
  P.history = function (assetId) {
    const rows = [];
    P.db.jobs.filter(P.inScope).forEach(j => j.items.filter(it => it.a === assetId).forEach(it => rows.push({ j, it })));
    return rows.sort((a, b) => b.j.logged - a.j.logged);
  };

  /* ---------- Asset register (AST-01) ---------- */
  V.assets = function (parts) {
    if (!P.featureAny('ASSETS')) return null;
    if (parts[0]) return assetDetail(parts[0]);
    const all = P.assets();
    const uniq = k => [...new Set(all.map(a => a[k]).filter(Boolean))].sort();
    const html = P.page('Assets', `
      <form class="filters" id="asset-filters">
        <label class="grow">Find<input type="search" name="q" placeholder="Description, manufacturer, model, serial, your ID or TIE UDI"></label>
        <label>Department<select name="dept">${P.options(P.depts().map(d => [d.id, d.name + (P.ctx() === 'all' ? ', ' + P.site(d.clientId).name : '')]), '', 'All departments')}</select></label>
        <label>Specialty<select name="faculty">${P.options(uniq('faculty'), '', 'All specialties')}</select></label>
        <label>Where it is<select name="status">${P.options([['In service', 'At your site'], ['In for service', 'At TIE'], ['In transit to you', 'On its way back'], ['Decommissioned', 'Decommissioned']], '', 'Anywhere')}</select></label>
      </form><p class="count" id="count" aria-live="polite"></p><div id="list"></div>`);
    return { title: 'Assets', html, mount(root) {
      const form = root.querySelector('#asset-filters'), box = root.querySelector('#list');
      const draw = () => {
        const q = form.q.value.trim().toLowerCase();
        const rows = all.filter(a => (!form.dept.value || a.deptId === form.dept.value) && (!form.faculty.value || a.faculty === form.faculty.value) &&
          (!form.status.value || a.status === form.status.value) &&
          (!q || [a.desc, a.mfr, a.model, a.serial, a.instId, a.id, (P.tray(a.trayId) || {}).name].join(' ').toLowerCase().includes(q)));
        root.querySelector('#count').textContent = P.plural(rows.length, 'asset') + (rows.length === all.length ? '' : ' of ' + all.length);
        box.innerHTML = P.table([
          { h: 'Asset', c: a => `<a href="#/assets/${a.id}">${e(a.desc)}</a><span class="under">${e(a.mfr)} ${e(a.model)}</span>` },
          P.siteCol(),
          { h: 'Serial', c: a => `<span class="id">${e(a.serial)}</span>` },
          { h: 'Your ID', c: a => `<span class="id">${e(a.instId)}</span>` },
          { h: 'Tray', c: a => { const t = P.tray(a.trayId); return t ? `<a href="#/trays/${t.id}">${e(t.name)}</a>` : ''; } },
          { h: 'Department', v: a => P.deptName(a.deptId) },
          { h: 'Where it is', c: stateChip },
          { h: 'Next service', c: a => (a.status === 'In service' ? P.due(a.next) : '') }
        ], rows, 'No assets match. Try fewer words or clear the filters.');
      };
      form.addEventListener('input', draw); form.addEventListener('submit', ev => ev.preventDefault()); draw();
    } };
  };

  /* ---------- Asset detail (AST-02 to AST-06) ---------- */
  function assetDetail(id) {
    const a = P.asset(id);
    if (!a || !P.inScope(a) || !P.feature('ASSETS', a.clientId)) return null;
    const spend = P.spend(a.clientId, a.deptId), write = P.can('write', a.clientId, a.deptId), hist = P.history(a.id), tray = P.tray(a.trayId);
    const lifetime = hist.reduce((t, r) => t + (r.it.decision === 'Decline' ? 0 : r.it.price || 0), 0) + a.events.reduce((t, x) => t + (x.cost || 0), 0);
    const live = a.status !== 'Decommissioned';
    const onReq = P.openRequestFor(a.id);
    const actions = (live && write && P.feature('REQUESTS', a.clientId) && a.status === 'In service' && !onReq ? `<a class="btn btn-primary" href="#/requests/new?asset=${a.id}">Request a service</a>` : '') +
      (onReq && P.feature('REQUESTS', a.clientId) ? `<a class="btn" href="#/requests/${onReq}">On request ${e(onReq)}</a>` : '') +
      (write && P.feature('ENQUIRY', a.clientId) ? `<a class="btn" href="#/enquiries/new?asset=${a.id}">Ask about this asset</a>` : '') +
      (!live && write && P.feature('VENDOR_QUOTE', a.clientId) ? `<button class="btn" id="replace">Ask vendors for a replacement quote</button>` : '');

    const cost = spend ? P.section('Cost of ownership', `<p class="lead">Maintenance to date is <strong>${P.money(lifetime)}</strong>, ${Math.round((lifetime / a.cost) * 100)}% of the ${P.money(a.cost)} purchase cost.</p>
      <p class="muted">Prices are ex GST and include maintenance by other vendors that you have logged here.</p>`) : '';

    const ext = P.feature('EXTERNAL_VENDOR_LOG', a.clientId) ? P.section('Maintenance by other vendors', P.table([
      { h: 'Date', v: x => P.fmt(x.at) }, { h: 'Vendor', v: x => x.vendor }, { h: 'Type', v: x => x.type },
      spend ? { h: 'Cost ex GST', num: true, v: x => P.money(x.cost) } : null
    ], a.events, 'Nothing logged. Add work done by a vendor other than TIE so this asset’s history is complete.') +
      (write ? `<form id="ext" class="panel inline-form"><label>Date<input type="date" name="at" required></label><label>Vendor<input name="vendor" required maxlength="80"></label>
        <label>Type<select name="type">${P.options(['Repair', 'Scheduled service', 'Calibration', 'Inspection'])}</select></label>
        <label>Cost ex GST<input name="cost" type="number" min="0" step="1"></label><button class="btn">Add to log</button></form>` : '')) : '';

    const html = P.page(a.desc, `
      <p class="asset-state">${stateChip(a)} ${inWarranty(a) ? P.chip('In warranty until ' + P.fmt(a.warrantyTo), 'ok') : ''}</p>
      ${P.facts([
        ['Manufacturer and model', `${e(a.mfr)} ${e(a.model)}`], ['Serial', `<span class="id">${e(a.serial)}</span>`], ['Your ID', `<span class="id">${e(a.instId)}</span>`],
        ['TIE UDI', `<span class="id">${e(a.id)}</span>`], ['GTIN', `<span class="id">${e(a.gtin)}</span>`],
        ['Site', e(P.site(a.clientId).name)], ['Department', e(P.deptName(a.deptId))], ['Specialty', e(a.faculty)],
        tray ? ['Tray', `<a href="#/trays/${tray.id}">${e(tray.name)}</a>`] : null,
        ['Purchased', P.fmt(a.purchased)], spend ? ['Purchase cost ex GST', P.money(a.cost)] : null,
        ['Warranty', inWarranty(a) ? 'Until ' + P.fmt(a.warrantyTo) : 'Ended ' + P.fmt(a.warrantyTo)], ['Agreement', e(a.contract)],
        ['Last service', a.last != null ? P.fmt(a.last) : '<span class="muted">None recorded</span>'], live ? ['Next service', a.status === 'In service' ? P.due(a.next) : '<span class="muted">Set when it comes back</span>'] : null
      ])}
      ${P.section('Service history', P.table([
        { h: 'Job', c: r => `<a class="id" href="#/jobs/${r.j.no}">${r.j.no}</a>` }, { h: 'Logged', v: r => P.fmt(r.j.logged) },
        { h: 'Work', c: r => e(r.it.work || r.it.finding || '') + (['S8', 'S9'].includes(r.j.status) ? '' : ' ' + P.chip('In progress', 'now')) },
        spend ? { h: 'Price ex GST', num: true, c: r => (r.it.decision === 'Decline' || r.j.quoteSent == null ? '' : P.money(r.it.price)) } : null
      ], hist, 'TIE has not serviced this asset yet.'))}${cost}${ext}`, { back: ['#/assets', 'assets'], actions });

    return { title: a.desc, html, mount(root) {
      const rep = root.querySelector('#replace');
      if (rep) rep.addEventListener('click', () => { P.log(`Asked vendors for a replacement quote for ${a.desc} (${a.instId})`, a.clientId); P.toast('In the live portal you choose vendors here, after your site has agreed to share item details with them.'); });
      const f = root.querySelector('#ext');
      if (f) f.addEventListener('submit', ev => {
        ev.preventDefault();
        a.events.unshift({ at: f.at.value, vendor: f.vendor.value.trim(), type: f.type.value, cost: Number(f.cost.value) || 0 });
        P.log(`Logged maintenance by ${f.vendor.value.trim()} on ${a.desc} (${a.instId})`, a.clientId); P.save(); P.toast('Added to the maintenance log.'); P.render();
      });
    } };
  }

  /* ---------- Trays (TRY-01 to TRY-04) ---------- */
  const trayAway = t => P.trayAssets(t.id).some(a => a.status === 'In for service');
  const TRAY_TABS = [['all', 'All trays', () => true], ['away', 'In for service now', trayAway], ['30', 'Due in 30 days', t => t.next <= 30], ['60', 'Due in 60 days', t => t.next <= 60], ['90', 'Due in 90 days', t => t.next <= 90]];

  V.trays = function (parts, q) {
    if (!P.featureAny('TRAYS')) return null;
    if (parts[0]) return trayDetail(parts[0]);
    const all = P.trays().sort((a, b) => a.next - b.next), tab = TRAY_TABS.find(t => t[0] === q.tab) || TRAY_TABS[0];
    const canReq = t => P.can('write', t.clientId, t.deptId) && P.feature('REQUESTS', t.clientId);
    const html = P.page('Trays', `
      <nav class="tabs" aria-label="Tray lists">${TRAY_TABS.map(t => `<a href="#/trays?tab=${t[0]}"${t === tab ? ' aria-current="page"' : ''}>${t[1]} <b>${all.filter(t[2]).length}</b></a>`).join('')}</nav>
      ${P.table([
        { h: 'Tray', c: t => `<a href="#/trays/${t.id}">${e(t.name)}</a>` }, P.siteCol(),
        { h: 'Department', v: t => P.deptName(t.deptId) }, { h: 'Specialty', v: t => t.faculty },
        { h: 'Instruments tracked', num: true, v: t => P.trayAssets(t.id).length },
        { h: 'Last service', v: t => P.fmt(t.last) }, { h: 'Next service', c: t => P.due(t.next) + (trayAway(t) ? ' ' + P.chip('Part of it is at TIE', 'now') : '') },
        all.some(canReq) ? { h: '', c: t => (canReq(t) ? `<a href="#/requests/new?tray=${t.id}">Request service</a>` : '') } : null
      ], all.filter(tab[2]), 'No trays in this list.')}`, { sub: 'Overdue and soonest due are listed first.' });
    return { title: 'Trays', html };
  };

  function trayDetail(id) {
    const t = P.tray(id);
    if (!t || !P.inScope(t) || !P.feature('TRAYS', t.clientId)) return null;
    const canReq = P.can('write', t.clientId, t.deptId) && P.feature('REQUESTS', t.clientId);
    const html = P.page(t.name, `
      ${P.facts([['Site', e(P.site(t.clientId).name)], ['Department', e(P.deptName(t.deptId))], ['Specialty', e(t.faculty)], ['Last service', P.fmt(t.last)], ['Next service', P.due(t.next)]])}
      ${P.section('Contents', P.table([
        { h: 'Instrument', c: a => `<a href="#/assets/${a.id}">${e(a.desc)}</a><span class="under">${e(a.mfr)} ${e(a.model)}</span>` },
        { h: 'Your ID', c: a => `<span class="id">${e(a.instId)}</span>` }, { h: 'Serial', c: a => `<span class="id">${e(a.serial)}</span>` },
        { h: 'Where it is', c: stateChip }
      ], P.trayAssets(t.id).filter(P.inScope), 'No instruments are tracked on this tray yet.'))}`,
      { back: ['#/trays', 'trays'], actions: canReq ? `<a class="btn btn-primary" href="#/requests/new?tray=${t.id}">Request a tray service</a>` : '' });
    return { title: t.name, html };
  }
})();
