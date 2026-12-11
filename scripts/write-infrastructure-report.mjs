import fs from 'node:fs';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const result=read('artifacts/infrastructure-results.json');
const mcp=read('artifacts/mcp-discovery.json');
const firebase=read('artifacts/firebase-setup.json');
const audit=read('artifacts/npm-audit.json');
const runtimeAudit=read('artifacts/npm-audit-production.json');
const cell=value=>String(value??'—').replaceAll('|','\\|').replaceAll('\n',' ');
const rows=result.services.map(s=>`| ${s.name} | ${s.status} | ${s.configuration} | ${s.authentication} | ${s.tests.filter(t=>t.ok).length}/${s.tests.length} passed |`).join('\n');
const tests=result.services.map(s=>`### ${s.name}\n\nChecked: ${s.checkedAt??result.checkedAt}.\n\n| Check | Result | HTTP/error | Latency |\n| --- | --- | --- | --- |\n${s.tests.map(t=>`| ${cell(t.name)} | ${t.ok?'PASS':'FAIL / unavailable'} | ${cell(t.http??t.error)} | ${t.latencyMs!==undefined?t.latencyMs+' ms':'—'} |`).join('\n')||'| No authenticated test possible | NOT RUN | Missing credentials | — |'}\n\nMissing credentials or test inputs: ${s.missing.length?s.missing.map(k=>'`'+k+'`').join(', '):'none for these checks'}.`).join('\n\n');
const groq=result.services.find(s=>s.name==='Groq');
const stamp=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'full',timeStyle:'long'}).format(new Date());
const report=`# VaaniBandhu — Phase 0 Infrastructure Setup Report

Prepared ${stamp}. Test timestamps below are UTC. This is a partial readiness assessment, not a claim that every integration is operational.

## Scope and status

GREEN means the requested live probes for that service passed. YELLOW means local setup or a subset of probes passed but credentials, owner setup, or end-to-end verification remain. RED means an attempted required check failed. An authenticated MCP tool list proves MCP access; it does not prove database queries, Graph asset permissions, or application credentials work.

| Service | Status | Configuration | Authentication | Live/local checks |
| --- | --- | --- | --- | --- |
${rows}
| Supabase MCP | ${mcp.servers.some(s=>s.name==='supabase_vaanibandhu'&&s.tools.length)?'GREEN':'YELLOW'} | Existing project only; read-only; database tools only | OAuth completed | Authenticated tool discovery |


## Environment and local tools

- Existing environment variables were preserved. Missing names were added to the ignored root .env; .env.example contains only empty placeholders.
- Known public project IDs, URLs, test-number IDs, and Graph version v25.0 were configured. Secrets were not invented. The webhook verification token and n8n encryption key were generated with 32 cryptographically random bytes each.
- Node 22.16.0 is the system runtime. Node 24.22.3 is installed locally because the current Firebase modules require Node >=24.12.0. npm scripts select the local Node binary; use Node 24 for direct CLI work. .nvmrc and .node-version declare 24.
- Supabase CLI 3.4.0 and Firebase CLI 15.37.0 installed locally. Supabase init completed and generated supabase/config.jsonc. No local Supabase database was started. CLI linking was not attempted because SUPABASE_ACCESS_TOKEN is empty; no false project-link marker was written.
- Official skills installed for Codex: supabase, supabase-postgres-best-practices, firebase-basics, firebase-auth-basics. Source repositories: [Supabase](https://github.com/supabase/agent-skills) and [Firebase](https://github.com/firebase/agent-skills). They become available on the next turn. Python was unavailable, so the vendors' documented skills installer was used.

## Actual verification evidence

${tests}

## Supabase configuration and remaining work

Project: kqbfsbnuvmjahnrrkexf; URL: https://kqbfsbnuvmjahnrrkexf.supabase.co. This intentionally differs from the unrelated pre-existing global Supabase MCP registration, which was preserved.

The project MCP URL includes project_ref, read_only=true, and features=database. Discovered tools: ${mcp.servers.find(s=>s.name==='supabase_vaanibandhu')?.tools.join(', ')??'not verified'}. OAuth completed and discovery succeeded. OAuth used the provider's default read scopes; the configured server resource and tool set are restricted to this project's database. No SQL, migrations, table creation, or record writes were performed.

Populate SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, DATABASE_URL and a scoped SUPABASE_ACCESS_TOKEN in .env. Then run npm run supabase:link and npm run infra:verify. The link command uses --skip-pooler and does not change schema. Its documented required scoped permission is project_admin_read; projects_read/branch access may also be required for the target. Use only this project's scope. Set SUPABASE_DB_PASSWORD only if the CLI explicitly needs it. DATABASE_URL must come from the existing project's connection settings; do not guess its host/password. PostgreSQL verification is limited to BEGIN READ ONLY; SELECT 1; ROLLBACK with TLS certificate validation.

Firebase remains the identity provider. Before future browser-to-Supabase access, register this Firebase project in Supabase third-party Authentication and design RLS around verified Firebase identities. That remote integration is not configured or verified in Phase 0. See [Supabase Firebase integration](https://supabase.com/docs/guides/auth/third-party/firebase-auth).

## Firebase configuration and remaining work

Project: vaanibandhu-b9bb1. Firebase CLI OAuth completed. Initial web-app discovery returned zero apps; VaaniBandhu Web was registered. SDK configuration was fetched through the official Firebase MCP server and only empty public fields in .env were populated. The reusable setup script now reuses that app.

Setup evidence: ${firebase.tests.map(t=>(t.ok?'PASS':'FAIL')+' '+t.name).join('; ')}.

firebase.json configures emailPassword only. Authentication configuration deployment succeeded; a nonexistent reserved .invalid email/password sign-in probe verified provider availability without creating a user. Phone configuration is deferred to test numbers or the Auth emulator; no real SMS was initiated, billing linked, SMS region policy overwritten, or Firestore provisioned.

infra/firebase-admin.ts prepares server verification with project matching and revocation checking. Supply either GOOGLE_APPLICATION_CREDENTIALS pointing to a local service-account JSON (prefer .secrets/), or FIREBASE_CLIENT_EMAIL plus FIREBASE_PRIVATE_KEY. Use least-privileged server credentials. A valid existing FIREBASE_TEST_ID_TOKEN is needed for a full token-verification test; no user was created to obtain one. Public certificate retrieval alone does not verify server credentials. GOOGLE_OAUTH_ACCESS_TOKEN is optional for extra administrative inspection; it is not a replacement for server identity credentials.

For later phone testing, use Firebase Console Authentication test phone numbers and fictional verification codes or the Auth emulator. Keep real SMS disabled. [Firebase phone-auth billing and limits](https://firebase.google.com/docs/auth/faq-and-troubleshooting), [ID token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens).

## Groq models and limitations

The supplied key authenticated successfully. Active tool-capable models found by intersecting the live model list with the official tool-support table: ${groq.availableToolCallingModels.map(x=>'\x60'+x+'\x60').join(', ')}. One harmless function-call generation was tested; no function was executed. Selected LLM: openai/gpt-oss-20b. Initial llama-3.3-70b-versatile returned HTTP 404 for this account and was replaced rather than treated as available.

Whisper models discovered: ${groq.availableWhisperModels.join(', ')}. whisper-large-v3-turbo transcribed a 4.91-second, non-sensitive Windows-generated sample and matched expected words. Local source: artifacts/audio/groq-test.wav. No personal audio was uploaded.

The documented free-tier audio upload ceiling is 25 MB (developer tier 100 MB); audio under 10 seconds is accounted as a minimum 10-second request. Audio is downsampled to 16 kHz mono; only the first track is transcribed. Model availability and RPM/TPM/audio limits depend on account/model. Handle HTTP 429 and Retry-After in future development; no quota or billing setting was changed. [Groq speech limits](https://console.groq.com/docs/speech-to-text), [tool support](https://console.groq.com/docs/tool-use/overview), [rate limits](https://console.groq.com/docs/rate-limits).

## Sarvam AI: prepared, not verified

Official sarvamai JavaScript SDK installed. Selected current model: bulbul:v4-flash. The verifier prepares one short WAV sample for en-IN, hi-IN, bn-IN and ta-IN at 24 kHz, saving under artifacts/audio/. It checks RIFF/WAVE chunks, PCM encoding, data length and duration and records each request's latency. SARVAM_API_KEY is empty, so no synthesis request was sent and no four-language audio output or playback success is claimed.

After supplying a key backed by existing free credits, run npm run infra:verify -- --only=sarvam. Do not top up or enable paid services. Current REST documentation supports all four language codes, up to 2,500 characters per request, and WAV/MP3/Opus outputs; Opus requires an explicitly compatible sample rate such as 24 kHz. Free credits are account-specific and were not inspected. [Sarvam TTS reference](https://docs.sarvam.ai/api-reference/text-to-speech/convert), [pricing and credits](https://docs.sarvam.ai/api/getting-started/pricing).






## n8n free fallback

Docker Desktop 29.6.1 was installed and its Linux engine was started. n8n Community Edition 2.49.8 was pulled and launched; Compose configuration validation, Docker-engine access and GET /healthz passed. The container reported healthy. Open http://localhost:5678 to create the first owner account. Owner login is not verified, so overall status remains YELLOW.

The Compose file pins the pulled image digest, binds only 127.0.0.1:5678, persists workflow data in a named Docker volume and keeps the generated encryption key in .env. The local n8n SQLite store is only for workflow metadata; Supabase remains the application database. No license, subscription, cloud activation, payment or workflow was created. Stop with npm run n8n:down; that command preserves the data volume. Do not use down -v unless intentionally deleting it. The local HTTP secure-cookie exception is for localhost only; use HTTPS and secure cookies before any external exposure. [Official Docker installation](https://docs.n8n.io/deploy/host-n8n/install-options/install-with-docker.md).

## Security findings and validation

- .env, credential JSON patterns, private-key files, node_modules, local artifacts and generated Supabase state are Git-ignored. No secrets were added to source or report. .env.example has empty values only. No VITE_ server-secret variables were introduced.
- Credential scan checked tracked and unignored files against local secret values and credential signatures: zero findings. Staged scan: zero staged files, therefore zero findings; nothing was staged, committed or pushed. Re-run npm run security:scan and node scripts/scan-secrets.mjs --staged before any future commit.
- TypeScript no-emit check passed for infrastructure helpers. npm package versions and the lockfile are pinned. Compatible audit fixes were applied; unused aggregate Firebase/Firestore client dependencies were removed in favor of App/Auth modules. No database provisioning accompanied SDK installation.
- Latest full npm audit: ${audit.metadata.vulnerabilities.total} findings (${audit.metadata.vulnerabilities.moderate} moderate, ${audit.metadata.vulnerabilities.high} high, ${audit.metadata.vulnerabilities.critical} critical). Runtime-only audit: ${runtimeAudit.metadata.vulnerabilities.total} findings. Remaining findings are in development tooling, principally Firebase CLI dependency chains. They remain unresolved; do not force old major SDK/CLI downgrades just to silence the audit. Recheck before deployment.
- Windows shell execution of a standalone speech-sample PowerShell file was denied by local policy. The sample was created through a direct Windows PowerShell invocation; no policy was changed. No local test audio or secret-bearing artifact is tracked.

## Free-tier boundaries and manual completion

No paid tier, SMS service, payment method, subscription or top-up was enabled. Small authorized Groq probes consumed the account's normal API quota; account billing tier was not inspected. Supabase plan/project quotas and Sarvam free-credit balance remain unverified because the relevant credentials are missing. n8n Community Edition runs without a paid license, using local machine resources; Cloud Pro activation remains outside this setup.

1. Populate missing Supabase credentials in .env; link and run the read-only REST/PostgreSQL probes.
2. Supply Firebase server credentials and, if available, an existing valid user ID token. Run the server token-verification test. Keep phone testing fictional/emulated until real SMS is explicitly authorized.
5. Create the local n8n owner account. The healthy free fallback is already running; Cloud payment verification is not blocking it.

Verification is stopped at Phase 0. Do not create application features or schema until the finalized PRD and TRD are provided.
`;
fs.mkdirSync('docs',{recursive:true});fs.writeFileSync('docs/INFRASTRUCTURE_SETUP_REPORT.md',report);
console.log('Wrote docs/INFRASTRUCTURE_SETUP_REPORT.md with verified results and explicit gaps.');
