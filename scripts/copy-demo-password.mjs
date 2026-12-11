import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const key=process.argv.slice(2).find(arg=>!arg.startsWith('--'));const accounts=JSON.parse(fs.readFileSync(process.argv.includes('--historical-v2')?'.secrets/demo-v2-accounts.json':process.argv.includes('--historical-legacy')?'.secrets/demo-accounts.json':'.secrets/manual-demo-accounts.json','utf8')).accounts;const account=accounts.find(a=>a.key===key);
if(!account){console.error('Choose an existing demo account key; see README.md.');process.exit(1);}
execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','Set-Clipboard -Value ([Console]::In.ReadToEnd())'],{input:account.password,windowsHide:true,stdio:['pipe','ignore','ignore']});
console.log('Copied the selected fictional account password privately. No password was printed.');
