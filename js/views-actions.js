/* Views: service requests and pickups, reported issues (non-conformance), enquiries. */
(function () {
  'use strict';
  const P = window.P, e = P.esc, V = P.views;

  const lineDesc = l => (l.a ? P.asset(l.a).desc : l.desc);
  const linesSummary = r => (r.lines.length ? e(lineDesc(r.lines[0])) + (r.lines.length > 1 ? ` <span class="muted">and ${r.lines.length - 1} more</span>` : '') : '<span class="muted">No lines yet</span>');
  const reqSteps = r => (r.pickup ? ['Submitted', 'Pickup booked', 'In transit', 'Received', 'Logged'] : ['Submitted', 'Received', 'Logged']);
  const reqTrack = (r, big) => { if (r.status === 'Draft') return P.chip('Draft'); const s = reqSteps(r), i = Math.max(0, s.indexOf(r.status)); return P.steps(s, i, i === s.length - 1 ? 'done' : 'now', big) + (big ? '' : `<span class="status">${e(r.status)}</span>`); };
  const errorBox = (box, errs) => { box.hidden = false; box.innerHTML = `<strong>Fix ${P.plural(errs.length, 'thing')} before you continue.</strong><ul>${errs.map(x => `<li>${e(x)}</li>`).join('')}</ul>`; box.focus(); };
  const PATIENT_NOTE = 'Photos must not show patients, or labels with patient details.';
  /* An instrument on a request that TIE has not yet logged cannot go on a second one. */
  P.openRequestFor = assetId => (P.db.requests.find(r => !['Draft', 'Logged'].includes(r.status) && r.lines.some(l => l.a === assetId)) || {}).id || '';

  /* ---------- Requests (REQ-01 to REQ-08) ---------- */
  V.requests = function (parts, q) {
    if (!P.featureAny('REQUESTS')) return null;
    if (parts[0] === 'new') return requestNew(q);
    if (parts[0]) return requestDetail(parts[0]);
    const canNew = P.canAny('write');
    const html = P.page('Requests', P.table([
      { h: 'Request', c: r => `<a class="id" href="#/requests/${r.id}">${e(r.id)}</a>` }, P.siteCol(),
      { h: 'Department', v: r => P.deptName(r.deptId) }, { h: 'Type', v: r => r.type },
      { h: 'Lines', c: linesSummary }, { h: 'Status', c: r => reqTrack(r) },
      { h: 'Submitted', v: r => P.fmt(r.submitted) },
      { h: 'Con note', c: r => (r.pickup && r.pickup.conNote ? `<span class="id">${e(r.pickup.conNote)}</span>` : '') },
      { h: 'Jobs', c: r => r.jobs.map(n => `<a class="id" href="#/jobs/${n}">${n}</a>`).join(', ') }
    ], P.requests(), canNew ? 'No requests yet. Request a service to send instruments to TIE.' : 'No requests yet.'),
      { actions: canNew ? `<a class="btn btn-primary" href="#/requests/new">Request a service</a>${P.featureAny('PICKUP') ? '<a class="btn" href="#/requests/new?pickup=1">Book a pickup</a>' : ''}` : '' });
    return { title: 'Requests', html };
  };

  function requestNew(q) {
    const u = P.user(), back = { back: ['#/requests', 'requests'] };
    const depts = P.depts().filter(d => P.can('write', d.clientId, d.id) && P.feature('REQUESTS', d.clientId));
    if (!depts.length) return { title: 'New request', html: P.page('New request', `<p class="notice">Your role can view requests but not raise them. Ask your site administrator if you need to.</p>`, back) };

    const d = { deptId: depts[0].id, type: 'Repair', lines: [], ncr: null };
    const skipped = [];
    const add = (id, fault) => {
      const a = P.asset(id); if (!a || !P.inScope(a) || d.lines.some(l => l.a === id)) return false;
      const on = P.openRequestFor(id); if (on) { skipped.push(`${a.desc} is already on request ${on}`); return false; }
      d.lines.push({ a: id, fault: fault || '' }); return true;
    };
    const useDept = id => { if (depts.some(x => x.id === id)) d.deptId = id; };
    if (q.asset && add(q.asset)) useDept(P.asset(q.asset).deptId);
    const t0 = q.tray && P.tray(q.tray);
    if (t0 && P.inScope(t0)) { P.trayAssets(t0.id).filter(a => a.status === 'In service').forEach(a => add(a.id, 'Scheduled tray service.')); d.type = 'Tray service'; useDept(t0.deptId); }
    const n0 = q.ncr && P.db.ncrs.find(x => x.id === q.ncr);
    if (n0 && P.inScope(n0)) { const it = P.job(n0.job).items.find(i => i.tr === n0.tr); add(it.a, `Warranty return for reported issue ${n0.id}.`); d.type = 'Warranty return'; d.ncr = n0.id; useDept(n0.deptId); }
    const r0 = q.repeat && P.db.requests.find(x => x.id === q.repeat);
    if (r0 && P.inScope(r0)) { r0.lines.forEach(l => (l.a ? add(l.a, l.fault) : d.lines.push(Object.assign({}, l)))); d.type = r0.type; useDept(r0.deptId); }

    const html = P.page(q.pickup && !d.lines.length ? 'Book a pickup' : 'Request a service', `<form id="req" novalidate>
      <div id="errors" class="notice notice-alert" role="alert" tabindex="-1" hidden></div>
      ${skipped.length ? `<p class="notice">Not added: ${e(skipped.join('; '))}.</p>` : ''}
      <section class="block"><div class="block-head"><h2>Who and where</h2></div><div class="grid">
        <label>Department<select name="dept">${P.options(depts.map(x => [x.id, x.name + (P.ctx() === 'all' ? ', ' + P.site(x.clientId).name : '')]), d.deptId)}</select></label>
        <label>Contact for this request<input name="contact" value="${e(u.name)}" maxlength="80"></label>
        <label>Your order number (optional)<input name="order" maxlength="50"></label>
        <label>Request type<select name="type">${P.options(P.db.requestTypes, d.type)}</select></label>
        <label>Priority<select name="priority">${P.options(['Standard', 'Urgent'])}</select></label>
        <label>Needed back by (optional)<input type="date" name="required"></label></div></section>
      <section class="block"><div class="block-head"><h2>What you are sending</h2></div>
        <div id="lines"></div>
        <div class="adders">
          <div><label>Add from your asset register<input type="search" id="pick-q" placeholder="Description, your ID or serial" autocomplete="off"></label><div id="pick-results"></div></div>
          <div><label>Scan or type a label<input id="scan" placeholder="TIE UDI or your ID, for example RID-SC-201" autocomplete="off"></label><button type="button" class="btn" id="scan-add">Add by ID</button>
            <p class="muted">The live portal reads the label with your device’s camera.</p></div>
          <div><label>Add a whole tray<select id="tray-pick"></select></label><button type="button" class="btn" id="tray-add">Add tray</button></div>
          <div><label>Something not in your register<input id="free-desc" placeholder="What is it?" maxlength="120"></label>
            <label>Manufacturer<input id="free-mfr" list="mfrs" maxlength="80"></label><datalist id="mfrs">${P.db.vendors.map(v => `<option value="${e(v)}">`).join('')}</datalist>
            <label>Model<input id="free-model" maxlength="60"></label><button type="button" class="btn" id="free-add">Add item</button></div>
        </div></section>
      <section class="block"><div class="block-head"><h2>Decontamination declaration</h2></div>
        <fieldset><legend>Before these items leave your site, they are:</legend>
          <label class="check"><input type="radio" name="declaration" value="Cleaned"> Cleaned and decontaminated</label>
          <label class="check"><input type="radio" name="declaration" value="Brand new"> Brand new and never used</label>
          <label class="check"><input type="radio" name="declaration" value="Unable to clean"> Unable to be cleaned, and packed and labelled to say so</label></fieldset>
        <p class="muted">Recorded as declared by ${e(u.name)} on ${P.fmt(0)} when you submit.</p></section>
      <section class="block" id="pickup-block"><div class="block-head"><h2>Pickup</h2></div>
        <label class="check"><input type="checkbox" name="pickup"${q.pickup ? ' checked' : ''}> Book a courier pickup for this request</label>
        <div id="pickup-more" class="grid"${q.pickup ? '' : ' hidden'}>
          <p class="span">Collect from <strong id="pickup-address"></strong></p>
          <label>Ready<select name="ready">${P.options(['Ready now', 'Ready tomorrow morning'])}</select></label>
          <label>Boxes<input type="number" name="boxes" min="1" max="20" value="1"></label>
          <label class="span">Use a different address, or add a note for the courier (optional)<input name="note" maxlength="200"></label></div></section>
      <section class="block"><div class="block-head"><h2>Photos and files (optional)</h2></div>
        <label>Attach JPEG, PNG, HEIC or PDF files, up to 15 MB each<input type="file" name="files" multiple accept=".jpg,.jpeg,.png,.heic,.pdf"></label><p class="muted">${PATIENT_NOTE}</p></section>
      <div class="form-actions"><button class="btn btn-primary" data-how="submit">Submit request</button><button class="btn" data-how="draft">Save as draft</button></div></form>`, back);

    return { title: 'New request', html, mount(root) {
      const f = root.querySelector('#req'), $ = s => root.querySelector(s);
      const dept = () => P.dept(f.dept.value);
      const siteAssets = () => P.db.assets.filter(a => a.clientId === dept().clientId && P.inScope(a) && a.status === 'In service' && !P.openRequestFor(a.id) && !d.lines.some(l => l.a === a.id));
      const drawLines = () => {
        $('#lines').innerHTML = d.lines.length ? `<ul class="lines">${d.lines.map((l, i) => { const a = l.a && P.asset(l.a); return `<li><div><strong>${e(lineDesc(l))}</strong>
          <span class="under">${a ? `${e(a.mfr)} ${e(a.model)}, your ID ${e(a.instId)}` : `${e(l.mfr || 'Manufacturer not given')} ${e(l.model || '')}, not in your register`}</span></div>
          <label>What is wrong, or what do you need?<input data-fault="${i}" value="${e(l.fault)}" maxlength="200"></label>
          <button type="button" class="linkish" data-remove="${i}" aria-label="Remove ${e(lineDesc(l))}">Remove</button></li>`; }).join('')}</ul>`
          : `<p class="empty">Nothing added yet. Add instruments with any of the four ways below.</p>`;
        drawPicker();
      };
      const drawPicker = () => {
        const q2 = $('#pick-q').value.trim().toLowerCase();
        const hits = q2 ? siteAssets().filter(a => [a.desc, a.instId, a.serial, a.mfr, a.model].join(' ').toLowerCase().includes(q2)).slice(0, 6) : [];
        $('#pick-results').innerHTML = hits.length ? `<ul class="picks">${hits.map(a => `<li><span>${e(a.desc)} <span class="under">${e(a.instId)}, ${e(P.deptName(a.deptId))}</span></span><button type="button" class="btn" data-add="${a.id}">Add</button></li>`).join('')}</ul>`
          : q2 ? '<p class="muted">No matching instrument is at your site right now.</p>' : '';
      };
      const drawDept = () => {
        const dp = dept(), trays = P.db.trays.filter(t => t.clientId === dp.clientId && P.inScope(t));
        $('#tray-pick').innerHTML = P.options(trays.map(t => [t.id, t.name]), '', trays.length ? 'Choose a tray' : 'No trays at this site');
        $('#pickup-address').textContent = dp.address;
        $('#pickup-block').hidden = !P.feature('PICKUP', dp.clientId);
        drawPicker();
      };
      f.dept.addEventListener('change', drawDept);
      f.pickup.addEventListener('change', () => { $('#pickup-more').hidden = !f.pickup.checked; });
      $('#pick-q').addEventListener('input', drawPicker);
      root.addEventListener('input', ev => { if (ev.target.dataset.fault != null) d.lines[ev.target.dataset.fault].fault = ev.target.value; });
      root.addEventListener('click', ev => {
        const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.add) { add(b.dataset.add); drawLines(); }
        else if (b.dataset.remove != null) { d.lines.splice(Number(b.dataset.remove), 1); drawLines(); }
        else if (b.id === 'scan-add') {
          const v = $('#scan').value.trim().toLowerCase();
          const a = v && P.db.assets.find(x => P.inScope(x) && (x.id.toLowerCase() === v || x.instId.toLowerCase() === v));
          if (!a) P.toast('No instrument with that ID is in your register.');
          else if (a.status !== 'In service') P.toast(`${a.desc} is not at your site right now.`);
          else if (P.openRequestFor(a.id)) P.toast(`${a.desc} is already on request ${P.openRequestFor(a.id)}.`);
          else if (!add(a.id)) P.toast(`${a.desc} is already on this request.`);
          else { $('#scan').value = ''; drawLines(); }
        } else if (b.id === 'tray-add') {
          const t = P.tray($('#tray-pick').value); if (!t) { P.toast('Choose a tray first.'); return; }
          const n = P.trayAssets(t.id).filter(a => a.status === 'In service' && add(a.id, 'Scheduled tray service.')).length;
          P.toast(n ? `Added ${P.plural(n, 'instrument')} from ${t.name}.` : `Nothing to add from ${t.name}.`); drawLines();
        } else if (b.id === 'free-add') {
          const desc = $('#free-desc').value.trim(); if (!desc) { P.toast('Say what the item is.'); $('#free-desc').focus(); return; }
          d.lines.push({ a: null, desc, mfr: $('#free-mfr').value.trim(), model: $('#free-model').value.trim(), fault: '' });
          ['#free-desc', '#free-mfr', '#free-model'].forEach(s => { $(s).value = ''; }); drawLines();
        }
      });
      f.addEventListener('submit', ev => {
        ev.preventDefault();
        const draft = ev.submitter && ev.submitter.dataset.how === 'draft', errs = [], dp = dept();
        if (!f.contact.value.trim()) errs.push('Give a contact for this request.');
        if (!d.lines.length) errs.push('Add at least one instrument or item.');
        if (!draft && !f.declaration.value) errs.push('Complete the decontamination declaration.');
        if (errs.length) { errorBox($('#errors'), errs); return; }
        const pickup = f.pickup.checked && P.feature('PICKUP', dp.clientId);
        const r = { id: 'SR-' + P.db.nextSr++, clientId: dp.clientId, deptId: dp.id, by: u.id, status: draft ? 'Draft' : 'Submitted', type: f.type.value, priority: f.priority.value,
          contact: f.contact.value.trim(), order: f.order.value.trim(), required: f.required.value, submitted: draft ? null : 0,
          declaration: f.declaration.value, declaredBy: f.declaration.value ? u.id : null,
          pickup: pickup ? { ready: f.ready.value, boxes: Number(f.boxes.value) || 1, note: f.note.value.trim(), conNote: '' } : null,
          jobs: [], lines: d.lines.map(l => Object.assign({}, l)), files: Array.from(f.files.files).map(x => x.name), ncr: d.ncr };
        P.db.requests.unshift(r);
        if (!draft && d.ncr) P.db.ncrs.find(x => x.id === d.ncr).returned = r.id;
        P.log(`${draft ? 'Saved draft' : 'Submitted'} request ${r.id} with ${P.plural(r.lines.length, 'line')}${pickup ? ' and a pickup' : ''}`, r.clientId);
        P.save(); P.toast(draft ? `Draft ${r.id} saved.` : `Request ${r.id} submitted.${pickup ? ' TIE’s freight team will book the courier.' : ''}`); P.go('#/requests/' + r.id);
      });
      drawDept(); drawLines();
    } };
  }

  function bars(text) {
    let out = '';
    for (const ch of '*' + text + '*') { const c = ch.charCodeAt(0); for (let b = 0; b < 5; b++) out += `<i style="width:${((c >> b) & 1) ? 3 : 1}px"></i><s style="width:${((c >> (b + 1)) & 1) ? 2 : 1}px"></s>`; }
    return `<div class="bars" role="img" aria-label="Barcode for ${e(text)} (illustration only)">${out}</div>`;
  }

  function requestDetail(id) {
    const r = P.db.requests.find(x => x.id === id);
    if (!r || !P.inScope(r) || !P.feature('REQUESTS', r.clientId)) return null;
    const write = P.can('write', r.clientId, r.deptId), draft = r.status === 'Draft', dp = P.dept(r.deptId);
    const actions = (!draft ? `<button class="btn" id="print">Print packing slip</button>` : '') + (write ? `<a class="btn" href="#/requests/new?repeat=${r.id}">Repeat this request</a>` : '');
    const html = P.page('Request ' + r.id, `
      ${draft ? `<p class="notice">This is a draft. TIE has not received it.</p>` : `<div class="stage no-print">${reqTrack(r, true)}</div>`}
      <div class="no-print">${P.facts([
        ['Site', e(P.site(r.clientId).name)], ['Department', e(dp.name)], ['Type', e(r.type)], ['Priority', e(r.priority)], ['Contact', e(r.contact)],
        r.order ? ['Your order number', `<span class="id">${e(r.order)}</span>`] : null, r.required ? ['Needed back by', P.fmt(r.required)] : null,
        ['Raised by', e(P.personName(r.by))], draft ? null : ['Submitted', P.fmt(r.submitted)],
        r.declaration ? ['Declaration', `${e(r.declaration)}, declared by ${e(P.personName(r.declaredBy))}`] : null,
        r.pickup ? ['Pickup', `${e(r.pickup.ready)}, ${P.plural(r.pickup.boxes, 'box', 'boxes')}${r.pickup.conNote ? `, con note <span class="id">${e(r.pickup.conNote)}</span>` : ', booking requested'}${r.pickup.note ? `<span class="under">${e(r.pickup.note)}</span>` : ''}`] : null,
        r.jobs.length ? ['Jobs', r.jobs.map(n => `<a class="id" href="#/jobs/${n}">${n}</a>`).join(', ')] : null,
        r.files && r.files.length ? ['Files', e(r.files.join(', '))] : null
      ])}
      ${P.section('Lines', P.table([
        { h: 'Item', c: l => (l.a ? `<a href="#/assets/${l.a}">${e(lineDesc(l))}</a>` : e(lineDesc(l)) + ' <span class="muted">(not in your register)</span>') },
        { h: 'Your ID', c: l => (l.a ? `<span class="id">${e(P.asset(l.a).instId)}</span>` : '') },
        { h: 'What is wrong or needed', v: l => l.fault }
      ], r.lines, 'This request has no lines.'))}
      ${draft && write ? `<form id="finish" class="panel"><fieldset><legend>Decontamination declaration</legend>
          ${[['Cleaned', 'Cleaned and decontaminated'], ['Brand new', 'Brand new and never used'], ['Unable to clean', 'Unable to be cleaned, and packed and labelled to say so']].map(x => `<label class="check"><input type="radio" name="declaration" value="${x[0]}"${r.declaration === x[0] ? ' checked' : ''}> ${x[1]}</label>`).join('')}</fieldset>
          <button class="btn btn-primary">Submit request</button></form>` : ''}</div>
      ${draft ? '' : `<section class="slip" aria-label="Packing slip"><p class="slip-to">To TIE Surgical, from ${e(P.site(r.clientId).name)}, ${e(dp.name)}</p>
        <p class="slip-id">${e(r.id)}</p>${bars(r.id)}
        <p>${P.plural(r.lines.length, 'item')}. ${e(r.declaration)}. Put this slip inside the box.</p><p class="muted no-print">Barcode shown for illustration.</p></section>`}`,
      { back: ['#/requests', 'requests'], actions });
    return { title: 'Request ' + r.id, html, mount(root) {
      const pr = root.querySelector('#print'); if (pr) pr.addEventListener('click', () => window.print());
      const f = root.querySelector('#finish');
      if (f) f.addEventListener('submit', ev => {
        ev.preventDefault();
        if (!f.declaration.value) { P.toast('Complete the decontamination declaration first.'); return; }
        if (!r.lines.length) { P.toast('Add at least one item before submitting.'); return; }
        Object.assign(r, { declaration: f.declaration.value, declaredBy: P.user().id, status: 'Submitted', submitted: 0 });
        P.log(`Submitted request ${r.id}`, r.clientId); P.save(); P.toast(`Request ${r.id} submitted.`); P.render();
      });
    } };
  }

  /* ---------- Reported issues, the customer side of non-conformance (NCR-01 to NCR-04) ---------- */
  const ncrItem = n => { const j = P.job(n.job); return j && j.items.find(i => i.tr === n.tr); };
  const ncrChip = n => P.chip(n.status, n.status === 'Accepted for rework' ? 'ok' : n.status === 'Not accepted' ? 'alert' : 'now');

  V.issues = function (parts, q) {
    if (!P.featureAny('NCR')) return null;
    if (parts[0] === 'new') return issueNew(q);
    if (parts[0]) return issueDetail(parts[0]);
    const canNew = P.canAny('write');
    const html = P.page('Reported issues', P.table([
      { h: 'Issue', c: n => `<a class="id" href="#/issues/${n.id}">${e(n.id)}</a>` }, P.siteCol(),
      { h: 'Item', v: n => P.itemDesc(ncrItem(n)) }, { h: 'Job', c: n => `<a class="id" href="#/jobs/${n.job}">${n.job}</a>` },
      { h: 'What is wrong', v: n => n.category }, { h: 'Raised', v: n => P.fmt(n.raised) }, { h: 'Status', c: ncrChip },
      { h: 'TIE reference', c: n => (n.ncrNo ? `<span class="id">${e(n.ncrNo)}</span>` : '<span class="muted">Not assigned yet</span>') }
    ], P.ncrs(), 'No issues reported. If something is wrong with a returned item, report it here.'),
      { sub: 'Problems with items TIE has returned to you. TIE’s quality team reviews every one.', actions: canNew ? `<a class="btn btn-primary" href="#/issues/new">Report an issue</a>` : '' });
    return { title: 'Reported issues', html };
  };

  function issueNew(q) {
    const back = { back: ['#/issues', 'reported issues'] }, u = P.user();
    const eligible = [];
    P.db.jobs.filter(j => P.inCtx(j) && ['S8', 'S9'].includes(j.status) && P.feature('NCR', j.clientId) && P.can('write', j.clientId, j.deptId))
      .forEach(j => j.items.forEach(it => eligible.push({ j, it, key: j.no + ':' + it.tr })));
    if (!eligible.length) return { title: 'Report an issue', html: P.page('Report an issue', `<p class="notice">There are no returned items you can report on.</p>`, back) };
    const html = P.page('Report an issue', `<form id="ncr" class="panel" novalidate>
      <div id="errors" class="notice notice-alert" role="alert" tabindex="-1" hidden></div>
      <label>Which returned item?<select name="item">${P.options(eligible.map(x => [x.key, `Job ${x.j.no}: ${P.itemDesc(x.it)} (${P.asset(x.it.a).instId})`]), q.job + ':' + q.tr, 'Choose an item')}</select></label>
      <label>What is wrong?<select name="category">${P.options(P.db.ncrCategories, '', 'Choose one')}</select></label>
      <label>Describe the problem<textarea name="desc" rows="4" maxlength="2000"></textarea></label>
      <fieldset class="inline"><legend>Has it been used since it came back?</legend>
        <label class="check"><input type="radio" name="used" value="no"> No</label><label class="check"><input type="radio" name="used" value="yes"> Yes</label></fieldset>
      <label>Photos (optional)<input type="file" name="files" multiple accept=".jpg,.jpeg,.png,.heic,.pdf"></label><p class="muted">${PATIENT_NOTE}</p>
      <button class="btn btn-primary">Send report</button></form>`, back);
    return { title: 'Report an issue', html, mount(root) {
      const f = root.querySelector('#ncr');
      f.addEventListener('submit', ev => {
        ev.preventDefault();
        const errs = [], x = eligible.find(y => y.key === f.item.value);
        if (!x) errs.push('Choose the returned item.');
        if (!f.category.value) errs.push('Choose what is wrong.');
        if (!f.desc.value.trim()) errs.push('Describe the problem.');
        if (!f.used.value) errs.push('Say whether it has been used since it came back.');
        if (errs.length) { errorBox(root.querySelector('#errors'), errs); return; }
        const n = { id: 'N-' + P.db.nextNcr++, clientId: x.j.clientId, deptId: x.j.deptId, by: u.id, raised: 0, job: x.j.no, tr: x.it.tr, category: f.category.value,
          desc: f.desc.value.trim(), used: f.used.value === 'yes', files: Array.from(f.files.files).map(y => y.name), status: 'Submitted', ncrNo: '', outcome: '' };
        P.db.ncrs.unshift(n); P.log(`Reported issue ${n.id} on job ${n.job}`, n.clientId); P.save();
        P.toast(`Issue ${n.id} sent. TIE’s quality team and your account manager have been notified.`); P.go('#/issues/' + n.id);
      });
    } };
  }

  function issueDetail(id) {
    const n = P.db.ncrs.find(x => x.id === id);
    if (!n || !P.inScope(n) || !P.feature('NCR', n.clientId)) return null;
    const it = ncrItem(n), write = P.can('write', n.clientId, n.deptId);
    const canReturn = n.status === 'Accepted for rework' && !n.returned && write && P.feature('REQUESTS', n.clientId);
    const html = P.page('Issue ' + n.id, `
      <p class="asset-state">${ncrChip(n)}</p>
      ${n.outcome ? `<div class="notice${n.status === 'Accepted for rework' ? ' notice-ok' : ''}"><strong>TIE’s response.</strong> ${e(n.outcome)}</div>` : `<p class="notice">TIE’s quality team is reviewing this. You will get an email when there is an outcome.</p>`}
      ${P.facts([
        ['Item', `<a href="#/assets/${it.a}">${e(P.itemDesc(it))}</a>`], ['Job', `<a class="id" href="#/jobs/${n.job}">${n.job}</a>`], ['What is wrong', e(n.category)],
        ['Used since return', n.used ? 'Yes' : 'No'], ['Raised', `${P.fmt(n.raised)} by ${e(P.personName(n.by))}`],
        ['TIE reference', n.ncrNo ? `<span class="id">${e(n.ncrNo)}</span>` : '<span class="muted">Not assigned yet</span>'],
        n.returned ? ['Warranty return', `<a class="id" href="#/requests/${n.returned}">${e(n.returned)}</a>`] : null,
        n.files.length ? ['Photos', e(n.files.join(', '))] : null
      ])}
      ${P.section('Your description', `<p>${e(n.desc)}</p>`)}`,
      { back: ['#/issues', 'reported issues'], actions: canReturn ? `<a class="btn btn-primary" href="#/requests/new?ncr=${n.id}&pickup=1">Send it back as a warranty return</a>` : '' });
    return { title: 'Issue ' + n.id, html };
  }

  /* ---------- Enquiries (ENQ-01 to ENQ-03) ---------- */
  const msgFrom = m => (m.staff ? m.from : P.personName(m.from));

  V.enquiries = function (parts, q) {
    if (!P.featureAny('ENQUIRY')) return null;
    if (parts[0] === 'new') return enquiryNew(q);
    if (parts[0]) return enquiryDetail(parts[0]);
    const html = P.page('Enquiries', P.table([
      { h: 'Enquiry', c: x => `<a href="#/enquiries/${x.id}">${e(x.subject)}</a><span class="under id">${e(x.id)}</span>` }, P.siteCol(),
      { h: 'Type', v: x => x.type }, { h: 'With', v: x => x.to }, { h: 'Opened', v: x => P.fmt(x.opened) },
      { h: 'Last message', v: x => { const m = x.messages[x.messages.length - 1]; return `${msgFrom(m)}, ${P.fmt(m.at)}`; } },
      { h: 'Status', c: x => P.chip(x.status, x.status === 'Open' ? 'now' : '') }
    ], P.enquiries(), 'No enquiries yet. Ask TIE a question and the right team will reply here.'),
      { actions: P.canAny('write') ? `<a class="btn btn-primary" href="#/enquiries/new">Ask TIE a question</a>` : '' });
    return { title: 'Enquiries', html };
  };

  function enquiryNew(q) {
    const back = { back: ['#/enquiries', 'enquiries'] }, u = P.user();
    const depts = P.depts().filter(d => P.can('write', d.clientId, d.id) && P.feature('ENQUIRY', d.clientId));
    if (!depts.length) return { title: 'New enquiry', html: P.page('Ask TIE a question', `<p class="notice">Your role can read enquiries but not start them.</p>`, back) };
    const job = q.job && P.job(q.job), asset = q.asset && P.asset(q.asset);
    const about = job && P.inScope(job) ? { job: job.no, deptId: job.deptId, text: 'Job ' + job.no } : asset && P.inScope(asset) ? { asset: asset.id, deptId: asset.deptId, text: asset.desc + ' (' + asset.instId + ')' } : null;
    const html = P.page('Ask TIE a question', `<form id="enq" class="panel" novalidate>
      <div id="errors" class="notice notice-alert" role="alert" tabindex="-1" hidden></div>
      ${about ? `<p>About <strong>${e(about.text)}</strong></p>` : ''}
      <label>Your department<select name="dept">${P.options(depts.map(x => [x.id, x.name + (P.ctx() === 'all' ? ', ' + P.site(x.clientId).name : '')]), about ? about.deptId : depts[0].id)}</select></label>
      <label>What is it about?<select name="type">${P.options(P.db.enquiryTypes, about && about.job ? 'Job or delivery' : 'Technical question')}</select></label>
      <label>Who at TIE should see it?<select name="to">${P.options(P.db.tieDepartments)}</select></label>
      <label>Subject<input name="subject" maxlength="120"></label>
      <label>Your question<textarea name="text" rows="5" maxlength="4000"></textarea></label>
      <label>Photo (optional)<input type="file" name="files" accept="image/*" capture="environment"></label><p class="muted">${PATIENT_NOTE}</p>
      <button class="btn btn-primary">Send enquiry</button></form>`, back);
    return { title: 'New enquiry', html, mount(root) {
      const f = root.querySelector('#enq');
      f.addEventListener('submit', ev => {
        ev.preventDefault();
        const errs = [];
        if (!f.subject.value.trim()) errs.push('Give the enquiry a subject.');
        if (!f.text.value.trim()) errs.push('Write your question.');
        if (errs.length) { errorBox(root.querySelector('#errors'), errs); return; }
        const dp = P.dept(f.dept.value);
        const x = { id: 'E-' + P.db.nextEnq++, clientId: dp.clientId, deptId: dp.id, by: u.id, opened: 0, type: f.type.value, to: f.to.value, status: 'Open', subject: f.subject.value.trim(),
          asset: about ? about.asset || null : null, job: about ? about.job || null : null, messages: [{ from: u.id, at: 0, text: f.text.value.trim() }] };
        P.db.enquiries.unshift(x); P.log(`Opened enquiry ${x.id} with ${x.to}`, x.clientId); P.save();
        P.toast(`Enquiry ${x.id} sent to ${x.to}. Your account manager can see it too.`); P.go('#/enquiries/' + x.id);
      });
    } };
  }

  function enquiryDetail(id) {
    const x = P.db.enquiries.find(y => y.id === id);
    if (!x || !P.inScope(x) || !P.feature('ENQUIRY', x.clientId)) return null;
    const write = P.can('write', x.clientId, x.deptId), open = x.status === 'Open', u = P.user();
    const html = P.page(x.subject, `
      ${P.facts([['Enquiry', `<span class="id">${e(x.id)}</span>`], ['Type', e(x.type)], ['With', e(x.to)], ['Status', P.chip(x.status, open ? 'now' : '')],
        x.job ? ['Job', `<a class="id" href="#/jobs/${x.job}">${x.job}</a>`] : null, x.asset ? ['Asset', `<a href="#/assets/${x.asset}">${e(P.asset(x.asset).desc)}</a>`] : null])}
      <ol class="thread">${x.messages.map(m => `<li class="${m.staff ? 'from-tie' : ''}"><p class="thread-who"><strong>${e(msgFrom(m))}</strong> <span class="muted">${P.fmt(m.at)}</span></p><p>${e(m.text)}</p></li>`).join('')}</ol>
      ${open && write ? `<form id="reply" class="panel"><label>Reply<textarea name="text" rows="3" maxlength="4000"></textarea></label>
        <div class="form-actions"><button class="btn btn-primary">Send reply</button><button type="button" class="btn" id="close">Close enquiry</button></div></form>` : ''}`,
      { back: ['#/enquiries', 'enquiries'] });
    return { title: x.subject, html, mount(root) {
      const f = root.querySelector('#reply'); if (!f) return;
      f.addEventListener('submit', ev => {
        ev.preventDefault();
        const text = f.text.value.trim(); if (!text) { P.toast('Write a reply first.'); return; }
        x.messages.push(P.isStaff() ? { from: u.name + ', TIE Surgical', staff: true, at: 0, text } : { from: u.id, at: 0, text });
        P.log(`Replied to enquiry ${x.id}`, x.clientId); P.save(); P.toast('Reply sent.'); P.render();
      });
      root.querySelector('#close').addEventListener('click', () => { x.status = 'Closed'; P.log(`Closed enquiry ${x.id}`, x.clientId); P.save(); P.toast('Enquiry closed.'); P.render(); });
    } };
  }
})();
