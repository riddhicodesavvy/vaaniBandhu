import fs from 'node:fs';
import { randomBytes } from 'node:crypto';

// Append missing entries only. Preserve existing values and formatting.
const template = fs.readFileSync('.env.example', 'utf8');
let existing = fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : '';
const names = new Set([...existing.matchAll(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=/gm)].map(m => m[1]));
const defaults = {
  SUPABASE_URL: 'https://kqbfsbnuvmjahnrrkexf.supabase.co',
  FIREBASE_PROJECT_ID: 'vaanibandhu-b9bb1',
  FIREBASE_AUTH_DOMAIN: 'vaanibandhu-b9bb1.firebaseapp.com',
  GROQ_LLM_MODEL: 'openai/gpt-oss-20b',
  GROQ_WHISPER_MODEL: 'whisper-large-v3-turbo',
  SARVAM_TTS_MODEL: 'bulbul:v4-flash',
  N8N_ENCRYPTION_KEY: randomBytes(32).toString('hex'),
  N8N_PORT: '5678', N8N_HOST: 'localhost', N8N_PROTOCOL: 'http', GENERIC_TIMEZONE: 'Asia/Kolkata',
};
const additions = [];
for (const line of template.split(/\r?\n/)) {
  const match = line.match(/^([A-Z][A-Z0-9_]*)=/);
  if (match && !names.has(match[1])) additions.push(`${match[1]}=${defaults[match[1]] ?? ''}`);
}
if (additions.length) {
  existing += `${existing.endsWith('\n') ? '' : '\n'}\n# Phase 0 infrastructure\n${additions.join('\n')}\n`;
  fs.writeFileSync('.env', existing, { mode: 0o600 });
}
console.log(`Environment ready; ${additions.length} missing entries added. Existing entries preserved.`);
