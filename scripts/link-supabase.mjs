import 'dotenv/config';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

{
  // Do not pass credentials as command-line arguments or write CLI output to logs.
  const cliEnv={...process.env};
  // Empty placeholders must not override a user-authorized CLI login.
  if(!cliEnv.SUPABASE_ACCESS_TOKEN)delete cliEnv.SUPABASE_ACCESS_TOKEN;
  const result=spawnSync(process.execPath,['node_modules/supabase/dist/supabase.js','link','--project-ref','kqbfsbnuvmjahnrrkexf','--skip-pooler'],{env:cliEnv,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:60000,windowsHide:true});
  const linked=fs.existsSync('supabase/.temp/project-ref') && fs.readFileSync('supabase/.temp/project-ref','utf8').trim()==='kqbfsbnuvmjahnrrkexf';
  console.log(result.status===0 && linked?'Supabase project linked successfully.':'Supabase link did not complete; check scoped token permissions and project access.');
  process.exitCode=result.status===0 && linked?0:1;
}
