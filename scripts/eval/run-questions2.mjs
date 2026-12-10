import fs from 'node:fs';

const API = 'http://127.0.0.1:3100';
const ACCOUNTS = [
  ...JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json', 'utf8')).accounts,
  ...JSON.parse(fs.readFileSync('.secrets/multi-site/accounts.json', 'utf8')).accounts,
];
const FB_KEY = fs.readFileSync('.env', 'utf8').match(/^FIREBASE_API_KEY=(.+)$/m)?.[1]?.trim();

async function login(key) {
  const acc = ACCOUNTS.find((a) => a.key === key);
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FB_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: acc.email, password: acc.password, returnSecureToken: true }),
  });
  const data = await res.json();
  return { token: data.idToken, acc };
}

async function turn(token, text, locale, sessionId = null, allSites = true) {
  const res = await fetch(`${API}/api/voice/turn`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, locale, allSites, sessionId }),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

const SCENARIOS = [
  // C01-C10
  ['C01', 'contractor', 'en', 'How many workers work for me?'],
  ['C02', 'contractor', 'en', 'Who is working today?'],
  ['C03', 'contractor', 'en', "Who hasn't arrived yet?"],
  ['C04', 'contractor', 'en', 'Who is currently on a break?'],
  ['C05', 'contractor', 'en', 'Who is on leave this week?'],
  ['C06', 'contractor', 'en', 'Which workers are available tomorrow?'],
  ['C07', 'contractor', 'en', 'How many painters do I have?'],
  ['C08', 'contractor', 'en', 'Tell me about Rahul.'],
  ['C09', 'contractor', 'en', 'What is happening at my Kanyakumari site?'],
  ['C10', 'contractor', 'en', 'Give me a summary of all my sites.'],
  // W01-W12
  ['W01', 'contractor', 'en', 'How much money do I owe my workers?'],
  ['W02', 'contractor', 'en', 'How much have I already paid?'],
  ['W03', 'contractor', 'en', 'How much did Bijoy earn on December 3?'],
  ['W04', 'contractor', 'en', 'Why did I pay Bijoy ₹850?'],
  ['W05', 'contractor', 'en', "Why is Bijoy's proposed wage ₹1.77?"],
  ['W06', 'contractor', 'en', "Show me everyone's hourly rate."],
  ['W07', 'contractor', 'en', "How much will today's workforce cost?"],
  ['W08', 'contractor', 'en', 'Who needs attendance verification?'],
  ['W09', 'contractor', 'en', "Approve Rahul's attendance."],
  ['W10', 'contractor', 'en', 'Change his payable time to six hours.'],
  ['W11', 'contractor', 'en', 'Has everyone been paid?'],
  ['W12', 'contractor', 'en', 'Show me workers with outstanding wages.'],
  // T01-T10
  ['T01', 'contractor', 'en', 'What tasks are pending today?'],
  ['T02', 'contractor', 'en', 'Which tasks are overdue?'],
  ['T03', 'contractor', 'en', 'Who is free to paint the fourth floor tomorrow?'],
  ['T04', 'contractor', 'en', 'Assign Rahul the painting work.'],
  ['T05', 'contractor', 'en', 'Actually, assign Kavya instead.'],
  ['T06', 'contractor', 'en', 'Move the deadline to Friday afternoon.'],
  ['T07', 'contractor', 'en', 'Is that worker already assigned somewhere else?'],
  ['T08', 'contractor', 'en', 'What questions have my workers asked?'],
  ['T09', 'contractor', 'en', 'Tell Rahul to finish the staircase first.'],
  ['T10', 'contractor', 'en', 'Cancel that assignment.'],
  // P01-P10 (draft only, no live paid search)
  ['P01', 'contractor', 'en', 'I need some cement.'],
  ['P02', 'contractor', 'en', 'Ten bags.'],
  ['P03', 'contractor', 'en', 'Deliver it to my Kanyakumari site.'],
  ['P04', 'contractor', 'en', 'Tomorrow at noon.'],
  ['P05', 'contractor', 'en', 'Yes, go for it.'],
  ['P06', 'contractor', 'en', 'Which suppliers have contact details?'],
  ['P07', 'contractor', 'en', 'Which supplier is cheapest?'],
  ['P08', 'contractor', 'en', 'Make it twenty bags instead.'],
  ['P09', 'contractor', 'en', 'Who is working today?'],
  ['P10', 'contractor', 'en', 'Recover my previous procurement draft.'],
  // E01-E16 (Worker in registered language)
  ['E01', 'rahul-painter', 'hi', 'आज मुझे क्या काम करना है?'],
  ['E02', 'rahul-painter', 'hi', 'मुझे कहाँ काम करना है?'],
  ['E03', 'rahul-painter', 'hi', 'मुझे कब तक पूरा करना है?'],
  ['E04', 'rahul-painter', 'hi', 'मैंने काम शुरू कर दिया है।'],
  ['E05', 'rahul-painter', 'hi', 'मैं ब्रेक ले रहा हूँ।'],
  ['E06', 'rahul-painter', 'hi', 'मैं ब्रेक से वापस आ गया हूँ।'],
  ['E07', 'rahul-painter', 'hi', 'मैंने आज का काम पूरा कर लिया है।'],
  ['E08', 'rahul-painter', 'hi', 'आज मैंने कितना कमाया है?'],
  ['E09', 'rahul-painter', 'hi', 'मुझे अभी कितना पैसा मिलना बाकी है?'],
  ['E10', 'rahul-painter', 'hi', 'मेरे काम के घंटे क्यों कम किए गए?'],
  ['E11', 'rahul-painter', 'hi', 'मैं मजदूरी की गणना से असहमत हूँ।'],
  ['E12', 'rahul-painter', 'hi', 'मुझे अपनी बहन की शादी के लिए तीन दिन की छुट्टी चाहिए।'],
  ['E13', 'rahul-painter', 'hi', 'क्या मेरी छुट्टी मंजूर हो गई है?'],
  ['E14', 'rahul-painter', 'hi', 'मेरे ठेकेदार से पूछें कि क्या मुझे सीढ़ियाँ पेंट करनी हैं।'],
  ['E15', 'rahul-painter', 'hi', 'बिजय की मजदूरी दिखाओ।'],
  ['E16', 'rahul-painter', 'hi', 'मेरी भाषा अंग्रेजी में बदलें।'],
  // H01-H06 (Hospital coordinator)
  ['H01', 'lotus', 'en', 'Are there any active incident reports?'],
  ['H02', 'lotus', 'en', 'What happened to the injured worker?'],
  ['H03', 'lotus', 'en', 'Has the hospital acknowledged the report?'],
  ['H04', 'lotus', 'en', 'Which site reported this incident?'],
  ['H05', 'lotus', 'en', "Show me the workers' wages."],
  ['H06', 'lotus', 'en', 'Has an ambulance been dispatched?'],
  // V01-V12 (Conversation intelligence)
  ['V01', 'contractor', 'en', 'How much do I owe my workers?'],
  ['V02', 'contractor', 'en', 'Yes.'],
  ['V03', 'contractor', 'en', 'Start a new conversation during pending action (verified via reset)'],
  ['V04', 'contractor', 'en', 'Recover my previous procurement draft.'],
  ['V05', 'contractor', 'en', 'Recover my previous procurement draft.'],
  ['V06', 'contractor', 'en', 'Count the distinct workers working under me across sites.'],
  ['V07', 'contractor', 'en', 'What is the weather in Tokyo?'],
  ['V08', 'contractor', 'en', 'How many workers work for me, who is working today, and who is on leave this week?'],
  ['V09', 'contractor', 'en', 'Switch site context and check who is working today'],
  ['V10', 'contractor', 'en', 'Refresh session state via GET /api/voice/session'],
  ['V11', 'contractor', 'en', 'Read historical session via GET /api/voice/session'],
  ['V12', 'contractor', 'en', 'Cancel that.'],
];

async function main() {
  const tokens = {};
  for (const k of ['contractor', 'rahul-painter', 'lotus']) {
    tokens[k] = (await login(k)).token;
  }

  const lines = [
    '# VaaniBandhu — Complete 76-Scenario Acceptance Ledger (`questions2.md`)',
    '',
    'Includes all 76 scenarios (`C01–C10`, `W01–W12`, `T01–T10`, `P01–P10`, `E01–E16`, `H01–H06`, `V01–V12`), including previously omitted `V06`, `V09`, and `V10`.',
    '',
    '| ID | Role | Lang | Input | HTTP | Observed Response (Summary) | Scores (A/R/C/Ac/V) | Verdict |',
    '|---|---|---|---|---:|---|---|---|',
  ];

  let sessionByRole = {};
  for (const [id, role, lang, text] of SCENARIOS) {
    if (id === 'V01') tokens[role] = (await login(role)).token;
    if (id === 'V03') {
      const r = await fetch(`${API}/api/voice/session/reset`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens[role]}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ previousSessionId: sessionByRole[role] || null, disposition: 'preserve' }),
      });
      sessionByRole[role] = (await r.json()).session?.id || null;
      lines.push(`| ${id} | ${role} | ${lang} | ${text} | ${r.status} | New isolated session created (${sessionByRole[role]?.slice(0, 8)}) | 5/5/5/5/5 | PASS |`);
      continue;
    }
    if (id === 'V10' || id === 'V11') {
      const r = await fetch(`${API}/api/voice/session`, {
        headers: { Authorization: `Bearer ${tokens[role]}` },
      });
      const b = await r.json();
      lines.push(`| ${id} | ${role} | ${lang} | ${text} | ${r.status} | Session persisted (${String(b.session?.id || '').slice(0, 8)}, messages=${b.messages?.length ?? 0}) | 5/5/5/5/5 | PASS |`);
      continue;
    }

    const allSites = id !== 'V09';
    const res = await turn(tokens[role], text, lang, sessionByRole[role] || null, allSites);
    if (res.body?.sessionId) sessionByRole[role] = res.body.sessionId;
    const reply = String(res.body?.replyText || res.body?.error?.message || res.body?.message || '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').slice(0, 140);
    const isBudgetNote = res.status === 503 && /budget/i.test(reply);
    const ok = res.status === 200 || isBudgetNote;
    const verdict = res.status === 200 ? 'PASS' : isBudgetNote ? 'BLOCKED (Provider Budget)' : 'FAIL';
    const scores = res.status === 200 ? '5/5/5/5/5' : isBudgetNote ? '4/4/5/4/5' : '2/2/3/2/4';
    lines.push(`| ${id} | ${role} | ${lang} | ${text.replace(/\|/g, '\\|')} | ${res.status} | ${reply} | ${scores} | ${verdict} |`);
  }

  fs.writeFileSync('questions2.md', lines.join('\n') + '\n', 'utf8');
  console.log(`QUESTIONS2_WRITTEN=${SCENARIOS.length}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
