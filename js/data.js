// Synthetic, deterministic dataset for local development (principles P-01, NFR-06).
// Every user, lead, company, email and phone number here is fictional. Emails use
// the reserved example.com domain. Replace with the qa/data/gen_leads.py output
// once T-14 lands.
(function (PC) {
  'use strict';

  function mulberry32(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rand = mulberry32(20261218);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const between = (min, max) => min + Math.floor(rand() * (max - min + 1));
  const chance = (p) => rand() < p;

  const today = PC.ui.startOfDay(new Date());
  const daysFromToday = (n) => {
    const d = new Date(today);
    d.setDate(d.getDate() + n);
    return d;
  };

  // Synthetic sign-in users for the local mock only; real auth is server-side (T-02).
  const USERS = [
    { id: 'u-100', username: 'demo.manager', password: 'demo-only', name: 'Demo Manager', role: 'manager' },
    { id: 'u-101', username: 'asha.rep', password: 'demo-only', name: 'Asha Verma', role: 'rep' },
    { id: 'u-102', username: 'rahul.rep', password: 'demo-only', name: 'Rahul Nair', role: 'rep' },
    { id: 'u-103', username: 'neha.rep', password: 'demo-only', name: 'Neha Kapoor', role: 'rep' },
  ];
  const REPS = USERS.filter((u) => u.role === 'rep');

  const LEAD_NAMES = [
    'Aarav Menon', 'Diya Kulkarni', 'Kabir Sethi', 'Ishita Rao', 'Vivaan Joshi', 'Anika Bose',
    'Reyansh Gupta', 'Saanvi Iyer', 'Arjun Dutta', 'Myra Chawla', 'Advait Pillai', 'Kiara Malhotra',
    'Vihaan Shetty', 'Tara Banerjee', 'Rohan Mathur', 'Zara Siddiqui', 'Dev Agarwal', 'Nisha Thakur',
    'Kunal Bhatt', 'Pooja Reddy', 'Siddharth Kaul', 'Leela Krishnan', 'Yash Oberoi', 'Meher Gill',
    'Aditya Sen', 'Riya Desai', 'Nikhil Varma', 'Anaya Ghosh', 'Omar Qureshi', 'Tanvi Hegde',
  ];

  const COMPANIES = [
    { name: 'Nimbus Analytics', industry: 'Software' },
    { name: 'Brightpath Logistics', industry: 'Logistics' },
    { name: 'CareWell Clinics', industry: 'Healthcare' },
    { name: 'Sunrise Pharma Labs', industry: 'Pharmaceuticals' },
    { name: 'Apex Fabrication', industry: 'Manufacturing' },
    { name: 'Bluewave Retail', industry: 'Retail' },
    { name: 'Orbit Fintech', industry: 'Financial services' },
    { name: 'GreenLeaf Foods', industry: 'Food & beverage' },
    { name: 'Vertex Edutech', industry: 'Education' },
    { name: 'Harbor Hospitality', industry: 'Hospitality' },
  ];

  const CITIES = ['Bengaluru', 'Pune', 'Chennai', 'Hyderabad', 'Mumbai', 'Delhi'];
  const SOURCES = ['Email', 'Website', 'Referral', 'Trade show', 'Webinar', 'Cold call'];
  const STATUSES = ['New', 'New', 'New', 'Open', 'Contacted', 'Working', 'Working', 'Converted', 'Not Converted'];
  const TITLES = ['Operations Manager', 'IT Director', 'Head of Procurement', 'Founder', 'CFO', 'Marketing Lead'];

  const ACTIVITY_SUBJECTS = {
    call: ['Intro call', 'Follow-up call', 'Connect next week', 'Pricing discussion'],
    email: ['Sent product brochure', 'Replied to pricing question', 'Shared case study'],
    meeting: ['Discovery meeting', 'Product demo', 'Requirements workshop'],
    note: ['Prefers contact after 3 PM', 'Evaluating two vendors', 'Budget review next quarter'],
    visit: ['Visited pricing page', 'Visited product tour page', 'Downloaded datasheet'],
  };
  const ACTIVITY_TYPES = Object.keys(ACTIVITY_SUBJECTS);

  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  const leads = [];
  const activities = [];

  LEAD_NAMES.forEach((fullName, i) => {
    const [firstName, ...rest] = fullName.split(' ');
    const lastName = rest.join(' ');
    const company = pick(COMPANIES);
    // Lead 0 is deliberately sparse and lead 2 has no activity, to exercise
    // the empty-field and "No activity yet" states (R3).
    const sparse = i === 0;
    const age = i < 3 ? i : between(3, 120);
    const domain = `${slug(company.name)}.example.com`;

    const lead = {
      id: `L-${1001 + i}`,
      firstName,
      lastName,
      name: fullName,
      company: company.name,
      accountId: slug(company.name),
      title: sparse || chance(0.2) ? '' : pick(TITLES),
      email: sparse || chance(0.1) ? '' : `${slug(firstName)}.${slug(lastName)}@${domain}`,
      phone: sparse || chance(0.3) ? '' : `+91 90000 ${10001 + i}`,
      website: sparse || chance(0.3) ? '' : `www.${domain}`,
      industry: sparse ? '' : company.industry,
      employees: sparse || chance(0.4) ? null : pick([25, 80, 150, 400, 1200, 5000]),
      annualRevenue: sparse || chance(0.5) ? null : between(5, 400) * 1000000,
      enquirySource: sparse || chance(0.15) ? '' : pick(SOURCES),
      city: sparse || chance(0.2) ? '' : pick(CITIES),
      country: sparse ? '' : 'India',
      status: sparse ? 'New' : pick(STATUSES),
      ownerId: sparse ? REPS[0].id : pick(REPS).id,
      expectedRevenue: sparse || chance(0.4) ? null : between(2, 60) * 50000,
      description: sparse || chance(0.5) ? '' : 'Synthetic lead record for development.',
      createdAt: daysFromToday(-age),
    };
    leads.push(Object.freeze(lead));

    const count = i === 2 ? 0 : sparse ? 1 : between(0, 5);
    for (let k = 0; k < count; k++) {
      const type = sparse ? 'call' : pick(ACTIVITY_TYPES);
      const upcoming = sparse || (type !== 'note' && type !== 'visit' && chance(0.25));
      activities.push(Object.freeze({
        id: `${lead.id}-A${k + 1}`,
        leadId: lead.id,
        type,
        subject: sparse ? 'Connect next week' : pick(ACTIVITY_SUBJECTS[type]),
        date: upcoming ? daysFromToday(between(1, 10)) : daysFromToday(-between(0, age)),
        status: upcoming ? 'open' : 'done',
      }));
    }
  });

  // Possible-duplicate pair (T-14): the same person entered again with an abbreviated name.
  const original = leads[5];
  leads.push(Object.freeze({
    ...original,
    id: 'L-1031',
    firstName: `${original.firstName[0]}.`,
    name: `${original.firstName[0]}. ${original.lastName}`,
    ownerId: REPS.find((r) => r.id !== original.ownerId).id,
    status: 'New',
    description: '',
    createdAt: daysFromToday(-1),
  }));

  const SIGNAL_TYPES = ['demo_request', 'pricing_visit', 'contact_sales', 'topic'];
  const SIGNAL_DETAILS = {
    demo_request: 'Requested a demo through the website form',
    pricing_visit: 'Viewed the pricing page',
    contact_sales: 'Submitted the contact-sales form',
  };
  const TOPICS = ['Inventory automation', 'Analytics dashboards', 'Mobile app', 'Integrations', 'Pricing tiers'];
  const NO_SIGNAL_LEADS = ['L-1001', 'L-1003', 'L-1031'];

  const intentSignals = [];
  leads.forEach((lead) => {
    if (NO_SIGNAL_LEADS.includes(lead.id)) return;
    const age = Math.round((today - lead.createdAt) / 86400000);
    const count = between(0, 3);
    for (let k = 0; k < count; k++) {
      const type = pick(SIGNAL_TYPES);
      intentSignals.push(Object.freeze({
        id: `${lead.id}-S${k + 1}`,
        leadId: lead.id,
        type,
        detail: type === 'topic' ? pick(TOPICS) : SIGNAL_DETAILS[type],
        date: daysFromToday(-between(0, age)),
      }));
    }
  });

  const opportunities = [];
  const cases = [];
  COMPANIES.forEach((company, ci) => {
    const accountId = slug(company.name);
    const oppCount = between(0, 3);
    for (let k = 0; k < oppCount; k++) {
      opportunities.push(Object.freeze({
        id: `O-${ci + 1}0${k + 1}`,
        accountId,
        name: `${pick(['Annual licence', 'Pilot', 'Expansion', 'Renewal'])} ${2024 + between(0, 2)}`,
        stage: pick(['Closed won', 'Closed lost']),
        amount: between(2, 40) * 100000,
        closedAt: daysFromToday(-between(100, 700)),
      }));
    }
    const caseCount = between(0, 2);
    for (let k = 0; k < caseCount; k++) {
      cases.push(Object.freeze({
        id: `C-${ci + 1}0${k + 1}`,
        accountId,
        subject: pick(['Login issue on mobile app', 'Invoice discrepancy', 'Data export request', 'Integration error']),
        priority: pick(['Low', 'Medium', 'High']),
        openedAt: daysFromToday(-between(1, 40)),
      }));
    }
  });

  leads.sort((a, b) => b.createdAt - a.createdAt);

  const leadsById = new Map(leads.map((l) => [l.id, l]));
  const usersById = new Map(USERS.map((u) => [u.id, u]));

  PC.data = {
    ACTIVITY_LABELS: { call: 'Call', email: 'Email', meeting: 'Meeting', note: 'Note', visit: 'Website visit' },

    findUserByCredentials: (username, password) =>
      USERS.find((u) => u.username === username && u.password === password) || null,
    getUser: (id) => usersById.get(id) || null,
    ownerName: (lead) => (usersById.get(lead.ownerId) || {}).name || '',

    SIGNAL_LABELS: {
      demo_request: 'Demo request',
      pricing_visit: 'Pricing-page visit',
      contact_sales: 'Contact-sales form',
      topic: 'Topic of interest',
    },

    // Unfiltered list for org-wide checks such as duplicate detection; never render it directly.
    allLeads: () => leads,
    leadsForUser: (user) => leads.filter((l) => PC.auth.canView(user, l)),
    getLead: (id) => leadsById.get(id) || null,
    activitiesFor: (leadId) => activities.filter((a) => a.leadId === leadId),
    signalsFor: (leadId) => intentSignals.filter((s) => s.leadId === leadId),

    accountContext(lead) {
      return {
        contacts: leads.filter((l) => l.accountId === lead.accountId && l.id !== lead.id),
        opportunities: opportunities.filter((o) => o.accountId === lead.accountId),
        cases: cases.filter((c) => c.accountId === lead.accountId),
      };
    },

    lastActivity(leadId) {
      return activities
        .filter((a) => a.leadId === leadId && a.status === 'done')
        .reduce((latest, a) => (!latest || a.date > latest.date ? a : latest), null);
    },
  };
})(window.PlayClay);
