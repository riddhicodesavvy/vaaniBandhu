import fs from 'node:fs';
import { spawn } from 'node:child_process';
import readline from 'node:readline';

// Use Codex's managed OAuth store without extracting or copying its tokens.
// No conversation, model invocation, external write tool or sub-agent is started.
const child=spawn('codex',['app-server',
  '-c','mcp_servers.supabase_vaanibandhu.url="https://mcp.supabase.com/mcp?project_ref=kqbfsbnuvmjahnrrkexf&read_only=true&features=database"',
],{stdio:['pipe','pipe','pipe'],windowsHide:true});
const pending=new Map();let next=1;
const lines=readline.createInterface({input:child.stdout});
lines.on('line',line=>{try{const message=JSON.parse(line);const item=pending.get(message.id);if(item){pending.delete(message.id);message.error?item.reject(new Error(message.error.code)):item.resolve(message.result);}}catch{}});
child.stderr.resume();
function call(method,params){const id=next++;return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');});}
const timeout=setTimeout(()=>{console.log('MCP discovery timed out; no credentials exported.');child.kill();process.exitCode=1;},50000);
try{
  await call('initialize',{clientInfo:{name:'vaanibandhu-infra-discovery',version:'1.0.0'},capabilities:{experimentalApi:true}});
  child.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'initialized'})+'\n');
  const reply=await call('mcpServerStatus/list',{limit:100,detail:'toolsAndAuthOnly'});
  const servers=(reply.data||reply.servers||[]).map(server=>({name:server.name,authStatus:server.authStatus,tools:Object.keys(server.tools||{})}));
  fs.mkdirSync('artifacts',{recursive:true});
  fs.writeFileSync('artifacts/mcp-discovery.json',JSON.stringify({checkedAt:new Date().toISOString(),servers},null,2)+'\n');
  console.log(JSON.stringify(servers,null,2));
}catch(e){console.log(`MCP discovery failed (${e.message}); no credentials exported.`);process.exitCode=1;}
finally{clearTimeout(timeout);child.kill();lines.close();}
