/* Demo data for the TrackATool Customer Portal demo.
   Every hospital, person, instrument, serial number and price here is made up.
   Operational dates are day offsets from today (negative = past) so the demo never goes stale. */
window.SEED = (function () {
  'use strict';

  const roles = {
    GROUP_ADMIN:  { name: 'Group administrator', write: false, approve: false, admin: true,  spend: true },
    GROUP_VIEWER: { name: 'Group viewer',        write: false, approve: false, admin: false, spend: true },
    SITE_ADMIN:   { name: 'Site administrator',  write: true,  approve: true,  admin: true,  spend: true },
    APPROVER:     { name: 'Approver',            write: false, approve: true,  admin: false, spend: true },
    REQUESTER:    { name: 'Requester',           write: true,  approve: false, admin: false, spend: false },
    VIEWER:       { name: 'Viewer',              write: false, approve: false, admin: false, spend: false },
    ACCOUNT_MGR:  { name: 'TIE account manager', write: true,  approve: true,  admin: true,  spend: true, staff: true }
  };

  /* Customer wording for job statuses. step = position on the six-stage track. */
  const status = {
    S1:  { label: 'Request received',             step: 0 },
    S2:  { label: 'Received at TIE',              step: 0 },
    S3:  { label: 'Being assessed',               step: 1 },
    S4:  { label: 'Quote awaiting your approval', step: 2, wait: true },
    S5:  { label: 'Approved, in repair',          step: 3 },
    S6:  { label: 'Final quality check',          step: 4 },
    S7:  { label: 'Ready for despatch',           step: 4 },
    S8:  { label: 'Despatched',                   step: 5 },
    S9:  { label: 'Complete',                     step: 5, done: true },
    S10: { label: 'On hold',                      step: 1 }
  };

  const groups = [{ id: 'G10', name: 'Banksia Health Group', contract: true, domains: ['banksiahealth.example'] }];

  const sites = [
    { id: 'C1001', name: 'Ridgemont Private Hospital', groupId: 'G10', state: 'NSW', repId: 'ST07', poRequired: true,  agreement: true,
      domains: ['ridgemontprivate.example'], spend: { fy: 86420, last: 79150 },
      byType: { 'Rigid endoscopes': 24180, 'Flexible endoscopes': 31650, 'Power tools': 14290, 'General instruments': 9870, 'Tray servicing': 6430 } },
    { id: 'C1002', name: 'Coralvale Day Surgery', groupId: 'G10', state: 'NSW', repId: 'ST07', poRequired: false, agreement: true,
      domains: ['coralvaleds.example'], spend: { fy: 21780, last: 26940 },
      byType: { 'Rigid endoscopes': 9840, 'Flexible endoscopes': 0, 'Power tools': 7260, 'General instruments': 2980, 'Tray servicing': 1700 } },
    { id: 'C1003', name: 'Lakeside Private Hospital', groupId: 'G10', state: 'VIC', repId: 'ST11', poRequired: true,  agreement: false,
      domains: ['lakesideprivate.example'], spend: { fy: 54310, last: 48890 },
      byType: { 'Rigid endoscopes': 17920, 'Flexible endoscopes': 19480, 'Power tools': 8650, 'General instruments': 5140, 'Tray servicing': 3120 } },
    { id: 'C2001', name: 'Wattle Creek Hospital', groupId: null, state: 'NSW', repId: 'ST07', poRequired: false, agreement: false,
      domains: ['wattlecreekhospital.example'], spend: { fy: 33960, last: 30120 },
      byType: { 'Rigid endoscopes': 11230, 'Flexible endoscopes': 12870, 'Power tools': 4410, 'General instruments': 3650, 'Tray servicing': 1800 } }
  ];

  const depts = [
    { id: 'D01', clientId: 'C1001', name: 'Theatre CSSD',   address: 'Loading dock B, 14 Quarry Road, Ridgemont NSW' },
    { id: 'D02', clientId: 'C1001', name: 'Endoscopy',      address: 'Level 2 reception, 14 Quarry Road, Ridgemont NSW' },
    { id: 'D03', clientId: 'C1001', name: 'Day Procedures', address: 'Loading dock B, 14 Quarry Road, Ridgemont NSW' },
    { id: 'D11', clientId: 'C1002', name: 'Theatre',        address: '3 Seaward Parade, Coralvale NSW' },
    { id: 'D21', clientId: 'C1003', name: 'CSSD',           address: 'Goods inwards, 60 Jetty Street, Lakeside VIC' },
    { id: 'D31', clientId: 'C2001', name: 'Theatre',        address: 'Stores, 9 Mill Lane, Wattle Creek NSW' }
  ];

  const users = [
    { id: 'u1', demo: true, name: 'Priya Nair', email: 'priya.nair@ridgemontprivate.example', status: 'Active',
      blurb: 'Raises requests and tracks jobs for one department. Does not see prices.',
      scopes: [{ role: 'REQUESTER', level: 'Department', clientId: 'C1001', deptId: 'D01' }] },
    { id: 'u2', demo: true, name: 'Tomás Herrera', email: 'tomas.herrera@ridgemontprivate.example', status: 'Active',
      blurb: 'Sees every department at Ridgemont, approves quotes and manages the site’s users.',
      scopes: [{ role: 'SITE_ADMIN', level: 'Site', clientId: 'C1001' }] },
    { id: 'u3', demo: true, name: 'Helen Okafor', email: 'helen.okafor@banksiahealth.example', status: 'Active',
      blurb: 'Head office. Sees activity and spend across the group’s three sites, read-only.',
      scopes: [{ role: 'GROUP_ADMIN', level: 'Group', groupId: 'G10' }] },
    { id: 'u4', demo: true, name: 'Mei Lin Zhou', email: 'meilin.zhou@wattlecreekhospital.example', status: 'Active',
      blurb: 'Runs an independent hospital. Cannot see anything belonging to the Banksia group.',
      scopes: [{ role: 'SITE_ADMIN', level: 'Site', clientId: 'C2001' }] },
    { id: 'u5', demo: true, name: 'Daniel Fraser', email: 'daniel.fraser@tiesurgical.example', status: 'Active', staffId: 'ST07',
      blurb: 'TIE account manager for New South Wales. Acts for a customer, with every action recorded.',
      scopes: [{ role: 'ACCOUNT_MGR', level: 'Rep' }] },
    { id: 'u6', name: 'Aroha Williams', email: 'aroha.williams@ridgemontprivate.example', status: 'Active',
      scopes: [{ role: 'VIEWER', level: 'Department', clientId: 'C1001', deptId: 'D02' }] },
    { id: 'u7', name: 'Giorgos Pappas', email: 'giorgos.pappas@ridgemontprivate.example', status: 'Active',
      scopes: [{ role: 'REQUESTER', level: 'Department', clientId: 'C1001', deptId: 'D02' }] },
    { id: 'u8', name: 'Sam Whitlock', email: 'sam.whitlock@ridgemontprivate.example', status: 'Pending',
      scopes: [{ role: 'REQUESTER', level: 'Department', clientId: 'C1001', deptId: 'D03' }] },
    { id: 'u9', name: 'Lena Brandt', email: 'lena.brandt@ridgemontprivate.example', status: 'Disabled',
      scopes: [{ role: 'APPROVER', level: 'Site', clientId: 'C1001' }] },
    { id: 'u10', name: 'Kofi Mensah', email: 'kofi.mensah@coralvaleds.example', status: 'Active',
      scopes: [{ role: 'SITE_ADMIN', level: 'Site', clientId: 'C1002' }] },
    { id: 'u11', name: 'Ingrid Sørensen', email: 'ingrid.sorensen@lakesideprivate.example', status: 'Active',
      scopes: [{ role: 'SITE_ADMIN', level: 'Site', clientId: 'C1003' }] },
    { id: 'u12', name: 'Ravi Menon', email: 'ravi.menon@wattlecreekhospital.example', status: 'Active',
      scopes: [{ role: 'REQUESTER', level: 'Department', clientId: 'C2001', deptId: 'D31' }] }
  ];

  const features = [
    { code: 'JOBS',                name: 'Jobs and tracking',                 on: true },
    { code: 'ASSETS',              name: 'Asset register',                    on: true },
    { code: 'TRAYS',               name: 'Trays',                             on: true },
    { code: 'DOCUMENTS',           name: 'Documents',                         on: true },
    { code: 'SPEND',               name: 'Prices and spend',                  on: true },
    { code: 'REQUESTS',            name: 'Service requests',                  on: true },
    { code: 'PICKUP',              name: 'Pickup booking',                    on: true },
    { code: 'QUOTE_APPROVAL',      name: 'Quote approval',                    on: true },
    { code: 'GOODS_RECEIPT',       name: 'Receipt of returned goods',         on: true },
    { code: 'NCR',                 name: 'Reported issues (non-conformance)', on: true },
    { code: 'ENQUIRY',             name: 'Enquiries',                         on: true },
    { code: 'VENDOR_QUOTE',        name: 'Replacement quotes from vendors',   on: true },
    { code: 'EXTERNAL_VENDOR_LOG', name: 'Maintenance by other vendors',      on: false },
    { code: 'GROUP_DASHBOARD',     name: 'Group overview',                    on: true },
    { code: 'RECALL_LOOKUP',       name: 'TGA recall lookup',                 on: false },
    { code: 'UDI_LOOKUP',          name: 'Public UDI lookup',                 on: false }
  ];
  const featureSettings = [
    { code: 'VENDOR_QUOTE', clientId: 'C2001', on: false }
  ];

  const A = (id, clientId, deptId, desc, mfr, model, serial, instId, trayId, faculty, state, purchased, cost, warrantyTo, last, next) =>
    ({ id, clientId, deptId, desc, mfr, model, serial, instId, trayId, faculty, status: state, purchased, cost, warrantyTo, last, next,
       gtin: '09350' + id.slice(-7), contract: clientId === 'C1001' ? 'Service agreement' : 'None', events: [] });
  const assets = [
    A('TIE-0412873', 'C1001', 'D01', 'Laparoscope 10 mm 30°', 'Halden Optics', 'HL-1030', '48211907', 'RID-LAP-014', 'T101', 'General surgery', 'In for service', '2022-03-14', 7600, '2024-03-13', -210, 155),
    A('TIE-0412874', 'C1001', 'D01', 'Laparoscope 5 mm 0°', 'Halden Optics', 'HL-0500', '48211958', 'RID-LAP-015', 'T101', 'General surgery', 'In for service', '2022-03-14', 6900, '2024-03-13', -320, 45),
    A('TIE-0398120', 'C1001', 'D01', 'Light cable 3.5 mm × 230 cm', 'Halden Optics', 'LC-35', '30977214', 'RID-LC-031', 'T101', 'General surgery', 'In for service', '2020-08-03', 890, '2021-08-02', -400, -35),
    A('TIE-0455001', 'C1001', 'D01', 'Camera head HD', 'Orvane Medical', 'OV-CH3', 'CH3-220918', 'RID-CAM-004', null, 'General surgery', 'In for service', '2025-09-12', 18400, '2027-09-11', null, 260),
    A('TIE-0371555', 'C1001', 'D01', 'Kerrison rongeur 3 mm 40° up', 'Marlow & Reid', 'MR-K340', 'K340-1187', 'RID-KER-112', 'T102', 'Neurosurgery', 'In for service', '2019-05-20', 1240, '2020-05-19', -380, -12),
    A('TIE-0371556', 'C1001', 'D01', 'Kerrison rongeur 2 mm 40° up', 'Marlow & Reid', 'MR-K240', 'K240-0932', 'RID-KER-113', 'T102', 'Neurosurgery', 'In for service', '2019-05-20', 1240, '2020-05-19', -380, -12),
    A('TIE-0420090', 'C1001', 'D01', 'Orthopaedic drill handpiece', 'Tessari', 'TX-D500', 'D5-0041772', 'RID-PT-007', null, 'Orthopaedics', 'In for service', '2023-02-27', 11800, '2025-02-26', -290, 75),
    A('TIE-0420091', 'C1001', 'D01', 'Sagittal saw handpiece', 'Tessari', 'TX-S500', 'S5-0038215', 'RID-PT-008', null, 'Orthopaedics', 'In service', '2023-02-27', 12300, '2025-02-26', -120, 245),
    A('TIE-0388701', 'C1001', 'D01', 'Metzenbaum scissors 18 cm curved', 'Marlow & Reid', 'MR-MZ18C', 'MZ-55120', 'RID-SC-201', 'T103', 'General surgery', 'In service', '2018-11-05', 310, '2019-11-04', -34, 150),
    A('TIE-0388702', 'C1001', 'D01', 'Needle holder Mayo-Hegar 20 cm TC', 'Marlow & Reid', 'MR-NH20', 'NH-41876', 'RID-NH-077', 'T103', 'General surgery', 'In service', '2018-11-05', 420, '2019-11-04', -34, 150),
    A('TIE-0388703', 'C1001', 'D01', 'Artery forceps Kelly 14 cm', 'Marlow & Reid', 'MR-AK14', 'AK-30911', 'RID-AF-318', 'T103', 'General surgery', 'Decommissioned', '2016-07-18', 95, '2017-07-17', -34, null),
    A('TIE-0401212', 'C1001', 'D01', 'Bipolar forceps 20 cm', 'Kestrel Surgical', 'KS-BP20', 'BP-77102', 'RID-BP-009', null, 'General surgery', 'In transit to you', '2021-06-09', 680, '2022-06-08', -1, 360),
    A('TIE-0433300', 'C1001', 'D02', 'Video gastroscope', 'Orvane Medical', 'OV-G190', 'G19-2207451', 'RID-GAS-003', null, 'Gastroenterology', 'In for service', '2022-10-04', 38500, '2024-10-03', -170, 15),
    A('TIE-0433301', 'C1001', 'D02', 'Video colonoscope', 'Orvane Medical', 'OV-C190', 'C19-2207118', 'RID-COL-005', null, 'Gastroenterology', 'In service', '2022-10-04', 41200, '2024-10-03', -20, 160),
    A('TIE-0433302', 'C1001', 'D02', 'Video colonoscope', 'Orvane Medical', 'OV-C190', 'C19-2207119', 'RID-COL-006', null, 'Gastroenterology', 'In service', '2022-10-04', 41200, '2024-10-03', -200, -18),
    A('TIE-0433310', 'C1001', 'D02', 'Biopsy forceps reusable 2.3 mm', 'Kestrel Surgical', 'KS-BX23', 'BX-66208', 'RID-BX-014', null, 'Gastroenterology', 'In service', '2024-01-22', 540, '2025-01-21', -95, 85),
    A('TIE-0467810', 'C1001', 'D03', 'Phaco handpiece', 'Orvane Medical', 'OV-PH2', 'PH2-118804', 'RID-PH-002', 'T104', 'Ophthalmology', 'In for service', '2023-08-15', 9200, '2025-08-14', -180, 58),
    A('TIE-0467811', 'C1001', 'D03', 'Irrigation and aspiration handpiece', 'Orvane Medical', 'OV-IA1', 'IA1-094417', 'RID-IA-002', 'T104', 'Ophthalmology', 'In service', '2023-08-15', 2100, '2025-08-14', -180, 58),
    A('TIE-0502201', 'C1002', 'D11', 'Arthroscope 4 mm 30°', 'Halden Optics', 'HA-430', '51730026', 'COR-ART-001', 'T201', 'Orthopaedics', 'In for service', '2023-05-08', 6400, '2025-05-07', -260, 21),
    A('TIE-0502202', 'C1002', 'D11', 'Arthroscopy shaver handpiece', 'Tessari', 'TX-SH2', 'SH2-0019934', 'COR-PT-002', 'T201', 'Orthopaedics', 'In transit to you', '2023-05-08', 8700, '2025-05-07', -2, 363),
    A('TIE-0502203', 'C1002', 'D11', 'Light cable 4.8 mm × 250 cm', 'Halden Optics', 'LC-48', '31220871', 'COR-LC-004', 'T201', 'Orthopaedics', 'In service', '2023-05-08', 940, '2024-05-07', -160, 21),
    A('TIE-0533010', 'C1003', 'D21', 'Laparoscope 10 mm 0°', 'Halden Optics', 'HL-1000', '49018833', 'LAK-LAP-002', null, 'General surgery', 'In service', '2021-11-29', 7400, '2023-11-28', -140, 225),
    A('TIE-0533011', 'C1003', 'D21', 'Cystoscope 4 mm 30°', 'Halden Optics', 'HC-430', '50644190', 'LAK-CYS-001', 'T301', 'Urology', 'In for service', '2021-11-29', 5900, '2023-11-28', -300, 85),
    A('TIE-0533012', 'C1003', 'D21', 'Orthopaedic drill handpiece', 'Tessari', 'TX-D500', 'D5-0036610', 'LAK-PT-003', null, 'Orthopaedics', 'In service', '2022-06-13', 11800, '2024-06-12', -40, 325),
    A('TIE-0610440', 'C2001', 'D31', 'Laparoscope 10 mm 30°', 'Halden Optics', 'HL-1030', '47690312', 'WCH-LAP-001', null, 'General surgery', 'In for service', '2020-02-17', 7200, '2022-02-16', -410, 30),
    A('TIE-0610441', 'C2001', 'D31', 'Video gastroscope', 'Orvane Medical', 'OV-G170', 'G17-1904417', 'WCH-GAS-001', null, 'Gastroenterology', 'In transit to you', '2019-09-30', 33800, '2021-09-29', -3, 362),
    A('TIE-0610442', 'C2001', 'D31', 'Needle holder Mayo-Hegar 18 cm TC', 'Marlow & Reid', 'MR-NH18', 'NH-39004', 'WCH-NH-012', 'T401', 'General surgery', 'In service', '2019-09-30', 390, '2020-09-29', -210, 155)
  ];

  const trays = [
    { id: 'T101', clientId: 'C1001', deptId: 'D01', name: 'Laparoscopic cholecystectomy set', faculty: 'General surgery', last: -150, next: 32 },
    { id: 'T102', clientId: 'C1001', deptId: 'D01', name: 'Spinal instrument set 2',          faculty: 'Neurosurgery',   last: -380, next: -12 },
    { id: 'T103', clientId: 'C1001', deptId: 'D01', name: 'Major laparotomy set 4',           faculty: 'General surgery', last: -34,  next: 150 },
    { id: 'T104', clientId: 'C1001', deptId: 'D03', name: 'Cataract set 1',                   faculty: 'Ophthalmology',  last: -180, next: 58 },
    { id: 'T201', clientId: 'C1002', deptId: 'D11', name: 'Arthroscopy set',                  faculty: 'Orthopaedics',   last: -160, next: 21 },
    { id: 'T301', clientId: 'C1003', deptId: 'D21', name: 'Cystoscopy set',                   faculty: 'Urology',        last: -300, next: 85 },
    { id: 'T401', clientId: 'C2001', deptId: 'D31', name: 'Basic minor set 3',                faculty: 'General surgery', last: -210, next: 155 }
  ];

  const carrier = 'Kooyong Couriers';
  const jobs = [
    { no: 61902, clientId: 'C1001', deptId: 'D01', type: 'Power tools', status: 'S4', logged: -11, quoteSent: -6, eta: 12, etaSource: 'Estimated when the quote was sent',
      order: '', request: null, contact: 'Priya Nair', items: [
        { tr: 90311, a: 'TIE-0420090', finding: 'Chuck slips under load and the motor runs hot. Bearings worn and front seal failed.', quote: 'Replace bearings, chuck assembly and seals. Test to the maker’s specification.', price: 2390 }] },
    { no: 61888, clientId: 'C1001', deptId: 'D02', type: 'Flexible endoscopes', status: 'S3', logged: -3, eta: null, etaSource: 'Set once assessment is complete',
      order: 'PO-88240', request: null, contact: 'Giorgos Pappas', items: [
        { tr: 90298, a: 'TIE-0433300', finding: 'Reported by you: failed leak test at the bending section.' }] },
    { no: 61873, clientId: 'C1001', deptId: 'D01', type: 'Rigid endoscopes', status: 'S4', logged: -8, quoteSent: -2, eta: 9, etaSource: 'Estimated when the quote was sent',
      order: '', request: 'SR-2041', contact: 'Priya Nair', items: [
        { tr: 90271, a: 'TIE-0412873', finding: 'Image cloudy. Distal window cracked and fluid inside the rod lens system.', quote: 'Replace distal window and rod lens set, reseal and leak test.', price: 1840 },
        { tr: 90272, a: 'TIE-0412874', finding: 'Eyepiece seal perished. Image clear.', quote: 'Replace eyepiece seal, clean and polish, leak test.', price: 620 },
        { tr: 90273, a: 'TIE-0398120', finding: 'More than 30% of fibres broken. Light output below the usable limit.', quote: 'Beyond economical repair. We recommend replacing this cable.', price: 0, condemned: true }] },
    { no: 61850, clientId: 'C1001', deptId: 'D03', type: 'General instruments', status: 'S2', logged: -1, eta: null, etaSource: 'Set once assessment is complete',
      order: 'PO-88252', request: null, contact: 'Sam Whitlock', items: [
        { tr: 90244, a: 'TIE-0467810', finding: 'Reported by you: reduced cutting power.' }] },
    { no: 61840, clientId: 'C1001', deptId: 'D01', type: 'General instruments', status: 'S5', logged: -12, quoteSent: -9, eta: 3, etaSource: 'Updated by the workshop',
      order: 'PO-88197', request: null, contact: 'Priya Nair', items: [
        { tr: 90230, a: 'TIE-0371555', finding: 'Cutting edge dull and footplate burred.', quote: 'Sharpen, dress footplate, adjust and test.', price: 185, decision: 'Approve' },
        { tr: 90231, a: 'TIE-0371556', finding: 'Cutting edge dull.', quote: 'Sharpen, adjust and test.', price: 185, decision: 'Approve' }] },
    { no: 61795, clientId: 'C1001', deptId: 'D01', type: 'Rigid endoscopes', status: 'S6', logged: -16, quoteSent: -13, eta: 1, etaSource: 'Updated by the workshop',
      order: 'PO-88160', request: null, contact: 'Tomás Herrera', items: [
        { tr: 90188, a: 'TIE-0455001', finding: 'Intermittent image dropout traced to the cable strain relief.', quote: 'Replace cable assembly under warranty. No charge.', price: 0, warranty: true, decision: 'Approve' }] },
    { no: 61760, clientId: 'C1001', deptId: 'D01', type: 'General instruments', status: 'S8', logged: -10, quoteSent: -8, despatched: -1, conNote: 'KC48207731',
      order: 'PO-88171', request: null, contact: 'Priya Nair', items: [
        { tr: 90150, a: 'TIE-0401212', finding: 'Insulation nicked near the tips.', quote: 'Renew insulation, realign tips, electrical safety test.', price: 210, work: 'Insulation renewed, tips realigned, electrical safety tested.', decision: 'Approve' }] },
    { no: 61701, clientId: 'C1001', deptId: 'D02', type: 'Flexible endoscopes', status: 'S9', logged: -31, quoteSent: -28, despatched: -20, conNote: 'KC48199420',
      order: 'PO-88102', request: null, contact: 'Giorgos Pappas', receipt: { ok: true, by: 'u7', at: -19 }, items: [
        { tr: 90077, a: 'TIE-0433301', finding: 'Angulation stiff and bending rubber perished.', quote: 'Replace bending section rubber and angulation wires.', price: 3150, work: 'Bending section rubber and angulation wires replaced. Leak tested and image checked.', decision: 'Approve' }] },
    { no: 61622, clientId: 'C1001', deptId: 'D01', type: 'Tray servicing', status: 'S9', logged: -41, quoteSent: -39, despatched: -34, conNote: 'KC48188016',
      order: 'PO-88054', request: null, contact: 'Priya Nair', receipt: { ok: true, by: 'u1', at: -33 }, items: [
        { tr: 89940, a: 'TIE-0388701', finding: 'Blades dull.', quote: 'Sharpen and set.', price: 68, work: 'Sharpened, set and tested on test material.', decision: 'Approve' },
        { tr: 89941, a: 'TIE-0388702', finding: 'Tungsten carbide inserts worn smooth.', quote: 'Replace inserts, adjust ratchet.', price: 145, work: 'Tungsten carbide inserts replaced, ratchet adjusted.', decision: 'Approve' },
        { tr: 89942, a: 'TIE-0388703', finding: 'Cracked box joint.', quote: 'Beyond repair.', price: 0, condemned: true, work: 'Not repaired. Decommissioned at your instruction.', decision: 'Decline' }] },
    { no: 60412, clientId: 'C1001', deptId: 'D01', type: 'Rigid endoscopes', status: 'S9', logged: -221, quoteSent: -218, despatched: -210, conNote: 'KC48011502',
      order: 'PO-87410', request: null, contact: 'Priya Nair', receipt: { ok: true, by: 'u1', at: -209 }, items: [
        { tr: 88310, a: 'TIE-0412873', finding: 'Eyepiece window chipped.', quote: 'Replace eyepiece window and reseal.', price: 540, work: 'Eyepiece window replaced, resealed and leak tested.', decision: 'Approve' }] },
    { no: 61866, clientId: 'C1002', deptId: 'D11', type: 'Rigid endoscopes', status: 'S4', logged: -7, quoteSent: -4, eta: 10, etaSource: 'Estimated when the quote was sent',
      order: '', request: null, contact: 'Kofi Mensah', items: [
        { tr: 90260, a: 'TIE-0502201', finding: 'Dark crescent in the image. Rod lens fractured.', quote: 'Replace rod lens set, reseal and leak test.', price: 1420 }] },
    { no: 61810, clientId: 'C1002', deptId: 'D11', type: 'Power tools', status: 'S8', logged: -13, quoteSent: -11, despatched: -2, conNote: 'KC48206618',
      order: 'CDS-4471', request: null, contact: 'Kofi Mensah', items: [
        { tr: 90201, a: 'TIE-0502202', finding: 'Drive coupling worn.', quote: 'Replace drive coupling and seals.', price: 980, work: 'Drive coupling and seals replaced. Run tested.', decision: 'Approve' }] },
    { no: 61859, clientId: 'C1003', deptId: 'D21', type: 'Rigid endoscopes', status: 'S5', logged: -9, quoteSent: -6, eta: 5, etaSource: 'Updated by the workshop',
      order: 'LPH-20931', request: null, contact: 'Ingrid Sørensen', items: [
        { tr: 90252, a: 'TIE-0533011', finding: 'Light post loose and image dim.', quote: 'Re-fix light post, replace fibre bundle.', price: 1180, decision: 'Approve' }] },
    { no: 61733, clientId: 'C1003', deptId: 'D21', type: 'Power tools', status: 'S9', logged: -52, quoteSent: -49, despatched: -40, conNote: 'KC48180273',
      order: 'LPH-20877', request: null, contact: 'Ingrid Sørensen', receipt: { ok: true, by: 'u11', at: -39 }, items: [
        { tr: 90002, a: 'TIE-0533012', finding: 'Trigger sticking.', quote: 'Replace trigger assembly and seals.', price: 1640, work: 'Trigger assembly and seals replaced. Tested to specification.', decision: 'Approve' }] },
    { no: 61871, clientId: 'C2001', deptId: 'D31', type: 'Rigid endoscopes', status: 'S4', logged: -8, quoteSent: -3, eta: 9, etaSource: 'Estimated when the quote was sent',
      order: '', request: 'SR-2058', contact: 'Ravi Menon', items: [
        { tr: 90268, a: 'TIE-0610440', finding: 'Image blurred at the edges. Objective lens displaced.', quote: 'Reset objective assembly, reseal and leak test.', price: 1790 }] },
    { no: 61804, clientId: 'C2001', deptId: 'D31', type: 'Flexible endoscopes', status: 'S8', logged: -17, quoteSent: -14, despatched: -3, conNote: 'KC48205190',
      order: 'WCH-1182', request: null, contact: 'Mei Lin Zhou', items: [
        { tr: 90195, a: 'TIE-0610441', finding: 'Biopsy channel leaking.', quote: 'Replace biopsy channel.', price: 2900, work: 'Biopsy channel replaced. Leak tested and image checked.', decision: 'Approve' }] }
  ];
  jobs.forEach(j => { if (j.despatched != null) j.carrier = carrier; });

  const requests = [
    { id: 'SR-2066', clientId: 'C1001', deptId: 'D02', by: 'u7', status: 'Draft', type: 'Service', priority: 'Standard', contact: 'Giorgos Pappas', order: '', required: '',
      submitted: null, declaration: '', pickup: null, jobs: [], lines: [{ a: 'TIE-0433302', fault: 'Due for scheduled service.' }] },
    { id: 'SR-2063', clientId: 'C1001', deptId: 'D01', by: 'u1', status: 'Pickup booked', type: 'Repair', priority: 'Standard', contact: 'Priya Nair', order: 'PO-88259', required: '',
      submitted: -1, declaration: 'Cleaned', declaredBy: 'u1', pickup: { ready: 'Ready now', boxes: 1, note: '', conNote: 'KC48208802' }, jobs: [],
      lines: [{ a: 'TIE-0420091', fault: 'Blade clamp works loose during use.' }] },
    { id: 'SR-2058', clientId: 'C2001', deptId: 'D31', by: 'u12', status: 'Logged', type: 'Repair', priority: 'Standard', contact: 'Ravi Menon', order: '', required: '',
      submitted: -10, declaration: 'Cleaned', declaredBy: 'u12', pickup: { ready: 'Ready now', boxes: 1, note: '', conNote: 'KC48196057' }, jobs: [61871],
      lines: [{ a: 'TIE-0610440', fault: 'Image blurred at the edges.' }] },
    { id: 'SR-2041', clientId: 'C1001', deptId: 'D01', by: 'u1', status: 'Logged', type: 'Repair', priority: 'Urgent', contact: 'Priya Nair', order: '', required: '',
      submitted: -9, declaration: 'Cleaned', declaredBy: 'u1', pickup: { ready: 'Ready now', boxes: 2, note: 'Ask for CSSD at the dock.', conNote: 'KC48201177' }, jobs: [61873],
      lines: [{ a: 'TIE-0412873', fault: 'Cloudy image.' }, { a: 'TIE-0412874', fault: 'Fogging at the eyepiece.' }, { a: 'TIE-0398120', fault: 'Dim light.' }] }
  ];

  const ncrs = [
    { id: 'N-118', clientId: 'C1001', deptId: 'D01', by: 'u1', raised: -20, job: 61622, tr: 89941, category: 'Does not work as expected',
      desc: 'Jaws no longer hold a 3-0 needle firmly. The needle rotates under light pressure.', used: false, files: [],
      status: 'Accepted for rework', ncrNo: 'NCR-2026-0412', outcome: 'We confirmed the inserts were seated out of alignment. We will rework it at no charge. Send it back as a warranty return.' }
  ];

  const enquiries = [
    { id: 'E-301', clientId: 'C1001', deptId: 'D01', by: 'u1', opened: -5, type: 'Technical question', to: 'Rigid endoscopes workshop', status: 'Open',
      subject: 'Can a cracked light post be repaired?', asset: 'TIE-0412874', job: null, messages: [
        { from: 'u1', at: -5, text: 'The light post on this 5 mm laparoscope has a hairline crack. Is that repairable, or should we plan to replace the scope?' },
        { from: 'TIE Rigid endoscopes workshop', staff: true, at: -4, text: 'Usually repairable. We replace the light post and fibre bundle together. Send it in on a service request and we will confirm once we have assessed it.' }] },
    { id: 'E-287', clientId: 'C2001', deptId: 'D31', by: 'u12', opened: -12, type: 'Job or delivery', to: 'Customer service', status: 'Closed',
      subject: 'Delivery window for job 61804', asset: null, job: 61804, messages: [
        { from: 'u12', at: -12, text: 'Can this one be delivered before 2 pm? Stores closes early on Fridays.' },
        { from: 'TIE Customer service', staff: true, at: -12, text: 'Done. We have asked the courier to deliver before 2 pm.' }] }
  ];

  /* Earlier decline records so the decline reasons report has something to show. */
  const declines = [
    { clientId: 'C1001', deptId: 'D02', at: -64, item: 'Biopsy forceps reusable 2.3 mm', reason: 'Buying new instead', value: 310 },
    { clientId: 'C1002', deptId: 'D11', at: -88, item: 'Light cable 4.8 mm × 250 cm', reason: 'Price too high', value: 420 },
    { clientId: 'C1003', deptId: 'D21', at: -47, item: 'Laparoscope 10 mm 0°', reason: 'No budget this period', value: 1960 },
    { clientId: 'C2001', deptId: 'D31', at: -120, item: 'Needle holder Mayo-Hegar 18 cm TC', reason: 'No longer needed', value: 140 }
  ];

  return {
    roles, status, groups, sites, depts, users, features, featureSettings, assets, trays, jobs, requests, ncrs, enquiries, declines,
    staff: [{ id: 'ST07', name: 'Daniel Fraser', region: 'New South Wales' }, { id: 'ST11', name: 'Bronwyn Achterberg', region: 'Victoria' }],
    declineReasons: ['Price too high', 'Buying new instead', 'No budget this period', 'No longer needed', 'Turnaround too long', 'Using another provider', 'Other'],
    vendors: ['Halden Optics', 'Orvane Medical', 'Tessari', 'Marlow & Reid', 'Kestrel Surgical'],
    enquiryTypes: ['Technical question', 'Job or delivery', 'Quote', 'Account or access', 'Something else'],
    tieDepartments: ['Customer service', 'Rigid endoscopes workshop', 'Flexible endoscopes workshop', 'Power tools workshop', 'General instruments workshop', 'Quality'],
    ncrCategories: ['Does not work as expected', 'Damaged on return', 'Wrong item returned', 'Not clean on return', 'Paperwork is wrong', 'Something else'],
    requestTypes: ['Repair', 'Service', 'Tray service', 'Warranty return', 'Assessment only'],
    log: [], nextSr: 2070, nextNcr: 119, nextEnq: 302, nextUser: 20
  };
})();
