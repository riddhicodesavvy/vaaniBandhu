import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { parse } from 'dotenv';

const stagedOnly = process.argv.includes('--staged');
const staged = execFileSync('git', ['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR']).toString().split('\0').filter(Boolean);
const files = stagedOnly ? staged : [...new Set([
  ...execFileSync('git', ['ls-files', '-z']).toString().split('\0'),
  ...execFileSync('git', ['ls-files', '--others', '--exclude-standard', '-z']).toString().split('\0'),
])].filter(Boolean);
const env = fs.existsSync('.env') ? parse(fs.readFileSync('.env')) : {};
function containsDatabaseCredential(value) {
  try { return Boolean(new URL(value).password); }
  catch { return true; } // Malformed connection strings still need secret scanning.
}
const sensitive = Object.entries(env).filter(([name, value]) => value.length >= 12 &&
  (name !== 'DATABASE_URL' || containsDatabaseCredential(value)) &&
  /SECRET|TOKEN|PRIVATE_KEY|PASSWORD|GROQ_(?:BACKUP_)?API_KEY|BAZAARLINK_API_KEY|SARVAM_API_KEY|CRUSTDATA_API_KEY|OLOSTEP_API_KEY|DATABASE_URL|N8N_ENCRYPTION_KEY|INTERNAL_.*KEY/.test(name));
for(const file of fs.existsSync('.secrets')?fs.readdirSync('.secrets',{recursive:true}).filter(name=>String(name).endsWith('.json')).map(name=>'.secrets/'+String(name).replaceAll('\\','/')):[]){
 if(!fs.existsSync(file))continue;const parsed=JSON.parse(fs.readFileSync(file,'utf8'));const accounts=Array.isArray(parsed)?parsed:parsed.accounts||[];
 for(const [index,account] of accounts.entries())if(typeof account.password==='string'&&account.password.length>=6)sensitive.push([`local generated account password ${index}`,account.password]);
}
const findings = [];
for (const file of files) {
  if (!stagedOnly && !fs.existsSync(file)) continue;
  const text = stagedOnly ? execFileSync('git', ['show', `:${file}`], { maxBuffer: 30_000_000 }).toString() : fs.readFileSync(file, 'utf8');
  if (/(^|\/)\.env($|\.)/.test(file) && !file.endsWith('.example')) findings.push(`${file}: secret-bearing filename`);
  for (const [name, value] of sensitive) if (text.includes(value)) findings.push(`${file}: matches local ${name}`);
  if (/(?:olostep_[A-Za-z0-9]{20,}|gsk_[A-Za-z0-9]{20,}|cd_[a-f0-9]{24,}|sb_secret_[A-Za-z0-9_-]{12,}|-----BEGIN (?:RSA )?PRIVATE KEY-----)/.test(text)) findings.push(`${file}: credential signature`);
}
console.log(`Scanned ${files.length} ${stagedOnly ? 'staged' : 'tracked and unignored'} files; ${staged.length} staged files; ${findings.length} findings.`);
for (const finding of findings) console.log(finding);
process.exitCode = findings.length ? 1 : 0;
