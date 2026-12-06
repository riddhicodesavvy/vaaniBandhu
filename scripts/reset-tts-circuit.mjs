import fs from 'node:fs';
import path from 'node:path';
const file=path.resolve('artifacts/private-audio/tts-circuit.json');
if(process.argv.includes('--status')){console.log(fs.existsSync(file)?fs.readFileSync(file,'utf8'):'No persisted circuit state. No provider request made.');}
else if(process.argv.includes('--confirm-renewed')){
 const lock=file+'.lock';if(fs.existsSync(lock)){
  if(!process.argv.includes('--recover-orphan'))throw Error('Primary synthesis lock exists. Stop the owned app and investigate before --recover-orphan.');
  const owner=JSON.parse(fs.readFileSync(path.join(lock,'owner.json'),'utf8'));let alive=false;try{process.kill(owner.pid,0);alive=true;}catch(e){if(e.code!=='ESRCH')throw e;}if(alive)throw Error('Lock owner is still running; reset refused.');
  if(path.dirname(path.resolve(lock))!==path.resolve('artifacts/private-audio'))throw Error('Unexpected lock path');fs.rmSync(lock,{recursive:true});
 }
 fs.mkdirSync(path.dirname(file),{recursive:true});const temporary=file+'.admin.tmp';fs.writeFileSync(temporary,JSON.stringify({failures:0,openUntil:0,reason:'closed',resetRequired:false}),{mode:0o600});fs.renameSync(temporary,file);console.log('Local TTS circuit reset. Live flags were not changed. No provider request made.');}
else {console.error('Use --status or, after renewal/configuration review, --confirm-renewed.');process.exitCode=1;}
