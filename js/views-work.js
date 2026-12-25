/* Views: home, jobs and tracking, quotes. Requirement IDs are noted beside each view. */
(function () {
  'use strict';
  const P = window.P, e = P.esc, V = P.views;

  V.notfound = () => ({
    title: 'Not found',
    html: P.page('We can’t find that', `<p class="lead">It may not exist, or it may belong to a site or department you don’t have access to. Both look the same from here.</p>
      <p><a class="btn" href="#/home">Go to home</a></p>`)
  });

  const itemsSummary = j => e(P.itemDesc(j.items[0])) + (j.items.length > 1 ? ` <span class="muted">and ${j.items.length - 1} more</span>` : '');
  const quoteAge = j => -j.quoteSent;

  /* ---------- Home (ADM-01) ---------- */
  V.home = function () {
    const u = P.user(), ctx = P.ctx(), jobs = P.jobs(), todo = [];
    jobs.filter(j => j.status === 'S4' && P.feature('QUOTE_APPROVAL', j.clientId)).forEach(j => {
      const can = P.can('approve', j.clientId, j.deptId);
      todo.push({ text: `The quote for job ${j.no} has waited ${P.plural(quoteAge(j), 'day')} for a decision.`,
        note: can ? e(P.itemDesc(j.items[0])) : 'An approver at your site needs to action this one.', href: `#/quotes/${j.no}`, act: can ? 'Review quote' : 'View quote' });
    });
    jobs.filter(j => j.status === 'S8' && !j.receipt && P.feature('GOODS_RECEIPT', j.clientId) && P.can('write', j.clientId, j.deptId)).forEach(j =>
      todo.push({ text: `Job ${j.no} was despatched on ${P.fmt(j.despatched)}. Has it arrived?`, note: itemsSummary(j), href: `#/jobs/${j.no}`, act: 'Confirm receipt' }));
    P.trays().filter(t => t.next != null && t.next <= 30).forEach(t =>
      todo.push({ text: t.next < 0 ? `${t.name} is overdue for service by ${P.plural(-t.next, 'day')}.` : `${t.name} is due for service in ${P.plural(t.next, 'day')}.`,
        note: e(P.deptName(t.deptId)), href: `#/trays/${t.id}`, act: 'View tray' }));
    P.ncrs().filter(n => n.status === 'Accepted for rework' && !n.returned).forEach(n =>
      todo.push({ text: `TIE accepted your reported issue ${n.id} for rework.`, note: 'Send the item back as a warranty return.', href: `#/issues/${n.id}`, act: 'View issue' }));
    P.requests().filter(r => r.status === 'Draft' && r.by === u.id).forEach(r =>
      todo.push({ text: `Your draft request ${r.id} has not been submitted.`, note: P.plural(r.lines.length, 'line'), href: `#/requests/${r.id}`, act: 'Finish request' }));

    const open = jobs.filter(j => !['S8', 'S9'].includes(j.status)).sort((a, b) => b.logged - a.logged);
    const canWrite = P.canAny('write');
    const actions = (canWrite && P.featureAny('REQUESTS') ? `<a class="btn btn-primary" href="#/requests/new">Request a service</a>` : '') +
      (canWrite && P.featureAny('REQUESTS') && P.featureAny('PICKUP') ? `<a class="btn" href="#/requests/new?pickup=1">Book a pickup</a>` : '') +
      (canWrite && P.featureAny('ENQUIRY') ? `<a class="btn" href="#/enquiries/new">Ask TIE a question</a>` : '');

    const todoHtml = todo.length
      ? `<ul class="todo">${todo.map(t => `<li><div><p>${e(t.text)}</p><span class="muted">${t.note}</span></div><a class="btn" href="${t.href}">${e(t.act)}</a></li>`).join('')}</ul>`
      : `<p class="empty">Nothing is waiting on you.</p>`;
    const body = P.section(`Needs attention${todo.length ? ' (' + todo.length + ')' : ''}`, todoHtml) +
      P.section(`With TIE now${open.length ? ' (' + open.length + ')' : ''}`, P.table([
        { h: 'Job', c: j => `<a href="#/jobs/${j.no}" class="id">${j.no}</a>` },
        P.siteCol(),
        { h: 'Department', v: j => P.deptName(j.deptId) },
        { h: 'Items', c: itemsSummary },
        { h: 'Stage', c: j => P.track(j) + P.statusText(j) },
        { h: 'Expected back', c: j => (j.eta != null ? P.fmt(j.eta) : '<span class="muted">Not set yet</span>') }
      ], open, 'No jobs are with TIE at the moment.'), `<a href="#/jobs">All jobs</a>`);
    return { title: 'Home', html: P.page(ctx === 'all' ? 'All your sites' : P.site(ctx).name, body, { actions, sub: e('Signed in as ' + u.name) }) };
  };

  /* ---------- Jobs list (JOB-01) ---------- */
  const TABS = [['open', 'Open', j => j.status !== 'S9'], ['approval', 'Awaiting approval', j => j.status === 'S4'],
    ['progress', 'In progress', j => !['S4', 'S8', 'S9'].includes(j.status)], ['despatched', 'Despatched', j => ['S8', 'S9'].includes(j.status)], ['all', 'All', () => true]];

  V.jobs = function (parts, q) {
    if (!P.featureAny('JOBS')) return null;
    if (parts[0]) return jobDetail(parts[0]);
    const all = P.jobs().sort((a, b) => b.no - a.no), tab = TABS.find(t => t[0] === q.tab) || TABS[0];
    const types = [...new Set(all.map(j => j.type))].sort();
    const html = P.page('Jobs', `
      <nav class="tabs" aria-label="Job lists">${TABS.map(t => `<a href="#/jobs?tab=${t[0]}"${t === tab ? ' aria-current="page"' : ''}>${t[1]} <b>${all.filter(t[2]).length}</b></a>`).join('')}</nav>
      <form class="filters" id="job-filters">
        <label>Department<select name="dept">${P.options(P.depts().map(d => [d.id, d.name + (P.ctx() === 'all' ? ', ' + P.site(d.clientId).name : '')]), '', 'All departments')}</select></label>
        <label>Service type<select name="type">${P.options(types, '', 'All service types')}</select></label>
        <label class="grow">Find<input type="search" name="q" placeholder="Job, order or request number, or an instrument"></label>
      </form><div id="list"></div>`);
    return { title: 'Jobs', html, mount(root) {
      const form = root.querySelector('#job-filters'), box = root.querySelector('#list');
      const draw = () => {
        const f = { dept: form.dept.value, type: form.type.value, q: form.q.value.trim().toLowerCase() };
        const rows = all.filter(tab[2]).filter(j => (!f.dept || j.deptId === f.dept) && (!f.type || j.type === f.type) &&
          (!f.q || [j.no, j.order, j.request, ...j.items.map(P.itemDesc)].join(' ').toLowerCase().includes(f.q)));
        const showTotal = rows.some(j => P.spend(j.clientId, j.deptId) && j.quoteSent != null);
        box.innerHTML = P.table([
          { h: 'Job', c: j => `<a href="#/jobs/${j.no}" class="id">${j.no}</a>${j.order ? `<span class="under">Order ${e(j.order)}</span>` : ''}` },
          P.siteCol(),
          { h: 'Department', v: j => P.deptName(j.deptId) },
          { h: 'Service type', v: j => j.type },
          { h: 'Items', c: itemsSummary },
          { h: 'Stage', c: j => P.track(j) + P.statusText(j) },
          { h: 'Logged', v: j => P.fmt(j.logged) },
          { h: 'Expected or sent', c: j => (j.despatched != null ? 'Sent ' + P.fmt(j.despatched) : j.eta != null ? P.fmt(j.eta) : '<span class="muted">Not set yet</span>') },
          showTotal ? { h: 'Quote ex GST', num: true, c: j => (P.spend(j.clientId, j.deptId) && j.quoteSent != null ? P.money(P.jobTotal(j)) : '') } : null
        ], rows, 'No jobs match. Clear the filters or choose another list.');
      };
      form.addEventListener('input', draw); form.addEventListener('submit', ev => ev.preventDefault()); draw();
    } };
  };

  /* ---------- Job detail (JOB-02 to JOB-05, JOB-07, DOC-01, DOC-02, ENQ-04) ---------- */
  function jobDetail(no) {
    const j = P.job(no);
    if (!j || !P.inScope(j) || !P.feature('JOBS', j.clientId)) return null;
    const spend = P.spend(j.clientId, j.deptId), write = P.can('write', j.clientId, j.deptId), st = P.db.status[j.status];
    const sent = ['S8', 'S9'].includes(j.status);
    const canNcr = sent && write && P.feature('NCR', j.clientId);
    const canReceipt = j.status === 'S8' && !j.receipt && write && P.feature('GOODS_RECEIPT', j.clientId);
    const actions = (j.status === 'S4' && P.feature('QUOTE_APPROVAL', j.clientId) ? `<a class="btn btn-primary" href="#/quotes/${j.no}">${P.can('approve', j.clientId, j.deptId) ? 'Review quote' : 'View quote'}</a>` : '') +
      (write && P.feature('ENQUIRY', j.clientId) ? `<a class="btn" href="#/enquiries/new?job=${j.no}">Ask about this job</a>` : '');

    const items = P.table([
      { h: 'Item', c: it => { const a = P.asset(it.a); return `<a href="#/assets/${it.a}">${e(P.itemDesc(it))}</a><span class="under">${e(a.mfr)} ${e(a.model)}</span>`; } },
      { h: 'Serial', c: it => `<span class="id">${e(P.asset(it.a).serial)}</span>` },
      { h: 'Your ID', c: it => `<span class="id">${e(P.asset(it.a).instId)}</span>` },
      { h: 'Tray', c: it => { const t = P.tray(P.asset(it.a).trayId); return t ? `<a href="#/trays/${t.id}">${e(t.name)}</a>` : ''; } },
      { h: sent ? 'Work performed' : 'What we found', c: it => e(it.work || it.finding || '') +
        (it.warranty ? ' ' + P.chip('Under warranty', 'ok') : '') + (it.condemned ? ' ' + P.chip('Beyond repair', 'alert') : '') + (it.decision === 'Decline' && !it.condemned ? ' ' + P.chip('Declined') : '') },
      spend && j.quoteSent != null ? { h: 'Price ex GST', num: true, c: it => (it.decision === 'Decline' || it.condemned ? '' : P.money(it.price)) } : null,
      canNcr ? { h: '', c: it => `<a href="#/issues/new?job=${j.no}&tr=${it.tr}">Report an issue</a>` } : null
    ], j.items);

    const despatch = j.despatched != null ? P.section('Despatch', P.facts([
      ['Sent', P.fmt(j.despatched)], ['Carrier', e(j.carrier)], ['Con note', `<span class="id">${e(j.conNote)}</span> <button class="linkish" data-toast="In the live portal this opens the carrier’s tracking page.">Track delivery</button>`],
      ['Delivered to', e(P.dept(j.deptId).address)],
      j.receipt ? ['Receipt', j.receipt.ok ? `Confirmed by ${e(P.personName(j.receipt.by))} on ${P.fmt(j.receipt.at)}` : `Discrepancy reported by ${e(P.personName(j.receipt.by))} on ${P.fmt(j.receipt.at)}`] : null
    ]) + (canReceipt ? `<form id="receipt" class="panel">
        <fieldset><legend>Has this job arrived?</legend>
          <label class="check"><input type="radio" name="ok" value="yes" checked> Everything arrived as expected</label>
          <label class="check"><input type="radio" name="ok" value="no"> Something is missing, damaged or wrong</label></fieldset>
        <label id="receipt-note" hidden>What is wrong?<textarea name="note" rows="3"></textarea></label>
        <button class="btn btn-primary">Confirm receipt</button></form>` : '')) : '';

    const docs = P.feature('DOCUMENTS', j.clientId) ? P.section('Documents', P.table([
      { h: 'Document', v: d => d.name }, { h: '', c: d => `<button class="linkish" data-doc="${e(d.name)}">Download PDF</button>` }
    ], P.docs(j), 'Documents appear here once the quote is sent.')) : '';

    const feedback = j.status === 'S9' && write ? P.section('How did this job go?', j.feedback
      ? `<p>You rated this job ${j.feedback.rating} out of 5.${j.feedback.comment ? ' “' + e(j.feedback.comment) + '”' : ''}</p>`
      : `<form id="feedback" class="panel"><fieldset class="inline"><legend>Rating</legend>${[1, 2, 3, 4, 5].map(n => `<label class="check"><input type="radio" name="rating" value="${n}"${n === 4 ? ' checked' : ''}> ${n}</label>`).join('')}</fieldset>
          <label>Comment (optional)<textarea name="comment" rows="2"></textarea></label><button class="btn">Send feedback</button></form>`) : '';

    const html = P.page('Job ' + j.no, `
      <div class="stage">${P.track(j, true)}<p class="stage-now">${P.statusText(j)}${st.wait ? ' ' + (P.can('approve', j.clientId, j.deptId) ? 'TIE is waiting for your decision before starting work.' : 'TIE is waiting for an approver at your site.') : ''}</p></div>
      ${P.facts([
        ['Site', e(P.site(j.clientId).name)], ['Department', e(P.deptName(j.deptId))], ['Service type', e(j.type)],
        ['Your order number', j.order ? `<span class="id">${e(j.order)}</span>` : '<span class="muted">None given</span>'],
        j.request ? ['Request', `<a class="id" href="#/requests/${j.request}">${e(j.request)}</a>`] : null,
        ['Your contact', e(j.contact)], ['Logged', P.fmt(j.logged)],
        sent ? null : ['Expected back', j.eta != null ? `${P.fmt(j.eta)} <span class="under">${e(j.etaSource)}</span>` : `<span class="muted">${e(j.etaSource)}</span>`],
        spend && j.quoteSent != null ? ['Quote total ex GST', P.money(P.jobTotal(j))] : null
      ])}
      ${P.section('Items', items)}${despatch}${docs}${feedback}`, { back: ['#/jobs', 'jobs'], actions });

    return { title: 'Job ' + j.no, html, mount(root) {
      root.querySelectorAll('[data-doc]').forEach(b => b.addEventListener('click', () => {
        P.log(`Downloaded ${b.dataset.doc.toLowerCase()} for job ${j.no}`, j.clientId);
        P.toast(`In the live portal the ${b.dataset.doc.toLowerCase()} downloads here after a scope check. The download is logged.`);
      }));
      root.querySelectorAll('[data-toast]').forEach(b => b.addEventListener('click', () => P.toast(b.dataset.toast)));
      const rf = root.querySelector('#receipt');
      if (rf) {
        rf.addEventListener('change', () => { rf.querySelector('#receipt-note').hidden = rf.ok.value !== 'no'; });
        rf.addEventListener('submit', ev => {
          ev.preventDefault();
          const ok = rf.ok.value === 'yes', note = rf.note.value.trim();
          if (!ok && !note) { P.toast('Tell us what is missing, damaged or wrong.'); rf.note.focus(); return; }
          j.receipt = { ok, by: P.user().id, at: 0, note };
          j.items.forEach(it => { const a = P.asset(it.a); if (a.status === 'In transit to you') a.status = 'In service'; });
          if (ok) { j.status = 'S9'; P.log(`Confirmed receipt of job ${j.no}`, j.clientId); P.toast(`Receipt of job ${j.no} confirmed.`); }
          else {
            const id = 'E-' + P.db.nextEnq++;
            P.db.enquiries.unshift({ id, clientId: j.clientId, deptId: j.deptId, by: P.user().id, opened: 0, type: 'Job or delivery', to: 'Customer service', status: 'Open',
              subject: `Discrepancy on delivery of job ${j.no}`, asset: null, job: j.no, messages: [{ from: P.user().id, at: 0, text: note }] });
            P.log(`Reported a delivery discrepancy on job ${j.no}`, j.clientId);
            P.toast(`Discrepancy reported. Enquiry ${id} is open with customer service.`);
          }
          P.save(); P.render();
        });
      }
      const fb = root.querySelector('#feedback');
      if (fb) fb.addEventListener('submit', ev => {
        ev.preventDefault();
        j.feedback = { rating: Number(fb.rating.value), comment: fb.comment.value.trim(), by: P.user().id };
        P.log(`Left feedback on job ${j.no}`, j.clientId); P.save(); P.toast('Feedback sent.'); P.render();
      });
    } };
  }

  /* ---------- Quotes (QTE-01 to QTE-06, VQR-02) ---------- */
  V.quotes = function (parts) {
    if (!P.featureAny('QUOTE_APPROVAL') || !P.featureAny('JOBS')) return null;
    if (parts[0]) return quoteDetail(parts[0]);
    const all = P.jobs().filter(j => P.feature('QUOTE_APPROVAL', j.clientId));
    const waiting = all.filter(j => j.status === 'S4').sort((a, b) => a.quoteSent - b.quoteSent);
    const decided = all.filter(j => j.decision);
    const anySpend = waiting.concat(decided).some(j => P.spend(j.clientId, j.deptId));
    const cols = last => [
      { h: 'Job', c: j => `<a href="#/quotes/${j.no}" class="id">${j.no}</a>` }, P.siteCol(),
      { h: 'Department', v: j => P.deptName(j.deptId) }, { h: 'Items', c: itemsSummary },
      anySpend ? { h: 'Total ex GST', num: true, c: j => (P.spend(j.clientId, j.deptId) ? P.money(P.jobTotal(j)) : '') } : null, last];
    const body = P.section('Awaiting a decision', P.table(cols({ h: 'Waiting', c: j => (quoteAge(j) > 5 ? P.chip(P.plural(quoteAge(j), 'day'), 'wait') : P.plural(quoteAge(j), 'day')) }), waiting, 'No quotes are waiting for a decision.')) +
      (decided.length ? P.section('Decided in this session', P.table(cols({ h: 'Decision', v: j => `${j.decision.lines.filter(l => l.decision === 'Approve').length} approved, ${j.decision.lines.filter(l => l.decision !== 'Approve').length} not proceeding` }), decided)) : '');
    return { title: 'Quotes', html: P.page('Quotes', body, { sub: P.canAny('approve') ? '' : 'You can see these quotes. An approver or site administrator makes the decision.' }) };
  };

  function quoteDetail(no) {
    const j = P.job(no);
    if (!j || !P.inScope(j) || !P.feature('QUOTE_APPROVAL', j.clientId) || j.quoteSent == null) return null;
    const site = P.site(j.clientId), spend = P.spend(j.clientId, j.deptId), u = P.user();
    const canApprove = P.can('approve', j.clientId, j.deptId), vendor = P.feature('VENDOR_QUOTE', j.clientId);
    const head = P.facts([['Site', e(site.name)], ['Department', e(P.deptName(j.deptId))], ['Quote sent', P.fmt(j.quoteSent)],
      ['Job', `<a class="id" href="#/jobs/${j.no}">${j.no}</a>`], spend ? ['Quote total ex GST', P.money(j.items.reduce((t, it) => t + (it.price || 0), 0))] : null]);
    const back = { back: ['#/quotes', 'quotes'] };

    if (j.decision) {
      const d = j.decision;
      return { title: 'Quote for job ' + j.no, html: P.page('Quote for job ' + j.no, `
        <div class="notice notice-ok"><strong>Decision recorded.</strong> ${e(P.personName(d.by))} decided this quote on ${P.fmt(d.at)}${d.onBehalf ? ' on the customer’s behalf' : ''}. A confirmation email is the customer’s record.</div>
        ${head}${P.facts([d.po ? ['Purchase order', `<span class="id">${e(d.po)}</span>`] : null, d.comment ? ['Comment', e(d.comment)] : null, d.instruction ? ['Customer’s instruction', e(d.instruction)] : null])}
        ${P.section('Items', P.table([
          { h: 'Item', v: l => P.itemDesc(j.items.find(it => it.tr === l.tr)) },
          { h: 'Decision', c: l => P.chip(l.decision === 'Approve' ? 'Approved' : l.decision === 'Decline' ? 'Declined' : 'Beyond repair', l.decision === 'Approve' ? 'ok' : '') },
          { h: 'Reason', v: l => [l.reason, l.reasonText].filter(Boolean).join(': ') },
          { h: 'What happens to it', v: l => l.disposition || (l.decision === 'Approve' ? 'Repaired and returned' : '') },
          { h: 'Replacement quote', v: l => (l.replacement ? 'Requested' : '') }
        ], d.lines))}`, back) };
    }
    if (j.status !== 'S4') return null;

    const line = it => {
      const a = P.asset(it.a), n = 'd' + it.tr;
      return `<fieldset class="quote-line" data-tr="${it.tr}"><legend>${e(P.itemDesc(it))} <span class="under">${e(a.mfr)} ${e(a.model)}, serial ${e(a.serial)}, your ID ${e(a.instId)}</span></legend>
        <div class="quote-text"><p><strong>What we found.</strong> ${e(it.finding)}</p><p><strong>What we propose.</strong> ${e(it.quote)}</p></div>
        ${spend && !it.condemned ? `<p class="quote-price">${P.money(it.price)} <span class="muted">ex GST</span></p>` : ''}
        ${!canApprove ? '' : it.condemned
          ? `<p>${P.chip('Beyond repair', 'alert')} There is nothing to approve for this item. Tell us what to do with it.</p>`
          : `<div class="choice"><label class="check"><input type="radio" name="${n}" value="Approve"> Approve</label><label class="check"><input type="radio" name="${n}" value="Decline"> Decline</label></div>`}
        ${!canApprove ? '' : `<div class="when-decline"${it.condemned ? '' : ' hidden'}>
          ${it.condemned ? '' : `<label>Reason for declining<select name="${n}-reason">${P.options(P.db.declineReasons, '', 'Choose a reason')}</select></label>
            <label class="when-other" hidden>Tell us more<input name="${n}-text" maxlength="200"></label>`}
          <fieldset class="inline"><legend>What should happen to this item?</legend>
            <label class="check"><input type="radio" name="${n}-disp" value="Return unrepaired"> Return it unrepaired</label>
            <label class="check"><input type="radio" name="${n}-disp" value="Dispose"> Dispose of it</label></fieldset>
          ${vendor ? `<label class="check"><input type="checkbox" name="${n}-repl"> Ask vendors for a replacement quote</label>` : ''}</div>`}
      </fieldset>`;
    };
    const form = canApprove ? `<form id="decision" novalidate>
        <div id="errors" class="notice notice-alert" role="alert" tabindex="-1" hidden></div>
        ${j.items.map(line).join('')}
        <div class="panel">
          <label>Purchase order number${site.poRequired ? ' (required at this site when you approve work)' : ' (optional)'}<input name="po" maxlength="50" value="${e(j.order)}"></label>
          <label>Comment for TIE (optional)<textarea name="comment" rows="2" maxlength="1000"></textarea></label>
          ${P.isStaff() ? `<label>How did the customer give this instruction? (required when you act for a customer)<input name="instruction" maxlength="200" placeholder="For example: email from Tomás Herrera, 18 December"></label>` : ''}
          <p id="summary" class="muted" aria-live="polite"></p>
          <button class="btn btn-primary">Submit decision</button>
        </div></form>`
      : j.items.map(line).join('') + `<p class="notice">You can view this quote but not decide it. Ask an approver or site administrator at ${e(site.name)}.</p>`;

    const html = P.page('Quote for job ' + j.no, head + form, Object.assign({ sub: `Sent ${P.plural(quoteAge(j), 'day')} ago. Decide each item, then submit once.` }, back));
    return { title: 'Quote for job ' + j.no, html, mount(root) {
      const f = root.querySelector('#decision'); if (!f) return;
      const val = name => { const el = f.elements[name]; return el ? (el.type === 'checkbox' ? el.checked : el.value) : ''; };
      const sync = () => {
        let total = 0, count = 0;
        j.items.forEach(it => {
          const n = 'd' + it.tr, box = f.querySelector(`[data-tr="${it.tr}"]`), dec = it.condemned ? 'Condemned' : val(n);
          box.querySelector('.when-decline').hidden = dec === 'Approve' || dec === '';
          const other = box.querySelector('.when-other'); if (other) other.hidden = val(n + '-reason') !== 'Other';
          if (dec === 'Approve') { total += it.price || 0; count++; }
        });
        f.querySelector('#summary').textContent = count ? `Approving ${P.plural(count, 'item')}${spend ? ', ' + P.money(total) + ' ex GST' : ''}.` : '';
      };
      f.addEventListener('change', sync); sync();
      f.addEventListener('submit', ev => {
        ev.preventDefault();
        const errs = [], lines = [];
        j.items.forEach(it => {
          const n = 'd' + it.tr, name = P.itemDesc(it), dec = it.condemned ? 'Condemned' : val(n);
          if (!dec) { errs.push(`Choose approve or decline for ${name}.`); return; }
          const l = { tr: it.tr, decision: dec };
          if (dec !== 'Approve') {
            if (dec === 'Decline') {
              l.reason = val(n + '-reason'); l.reasonText = String(val(n + '-text')).trim();
              if (!l.reason) errs.push(`Choose a reason for declining ${name}.`);
              else if (l.reason === 'Other' && !l.reasonText) errs.push(`Tell us more about why you are declining ${name}.`);
            }
            l.disposition = val(n + '-disp'); l.replacement = !!val(n + '-repl');
            if (!l.disposition) errs.push(`Choose what should happen to ${name}.`);
          }
          lines.push(l);
        });
        const po = f.po.value.trim(), approved = lines.filter(l => l.decision === 'Approve').length;
        if (site.poRequired && approved && !po) errs.push(`${site.name} needs a purchase order number before work is approved.`);
        const instruction = f.instruction ? f.instruction.value.trim() : '';
        if (f.instruction && !instruction) errs.push('Say how the customer gave you this instruction.');
        const box = f.querySelector('#errors');
        if (errs.length) { box.hidden = false; box.innerHTML = `<strong>Fix ${P.plural(errs.length, 'thing')} before submitting.</strong><ul>${errs.map(x => `<li>${e(x)}</li>`).join('')}</ul>`; box.focus(); return; }
        j.decision = { by: u.id, at: 0, po, comment: f.comment.value.trim(), instruction, onBehalf: P.isStaff(), lines };
        lines.forEach(l => {
          const it = j.items.find(x => x.tr === l.tr); it.decision = l.decision === 'Approve' ? 'Approve' : 'Decline';
          if (l.decision === 'Decline') P.db.declines.unshift({ clientId: j.clientId, deptId: j.deptId, at: 0, item: P.itemDesc(it), reason: l.reason, value: it.price || 0 });
          if (l.disposition === 'Dispose') P.asset(it.a).status = 'Decommissioned';
        });
        if (po) j.order = po;
        j.status = approved ? 'S5' : 'S7'; j.etaSource = 'Updated when the quote was actioned';
        P.log(`Submitted the quote decision for job ${j.no}: ${approved} approved, ${lines.length - approved} not proceeding`, j.clientId);
        P.save(); P.toast(`Decision for job ${j.no} submitted. A confirmation email goes to the customer.`); P.render();
      });
    } };
  }
})();
