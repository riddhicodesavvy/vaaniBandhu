import net from 'node:net';
import http from 'node:http';
import https from 'node:https';

// Test-only transport boundary. Production must never import this module.
if(process.env.NODE_ENV!=='test')throw Error('Release network guard requires NODE_ENV=test');
const installed=Symbol.for('vaanibandhu.releaseNetworkGuard');
if(!globalThis[installed]){
 const ownedPorts=new Set();
 const blocked=()=>{throw Object.assign(new Error('RELEASE_TEST_EXTERNAL_NETWORK_BLOCKED'),{code:'RELEASE_TEST_EXTERNAL_NETWORK_BLOCKED'});};
 const database=process.env.APP_DATABASE_URL?new URL(process.env.APP_DATABASE_URL):null;
 const databasePort=database&&database.hostname==='127.0.0.1'&&/^\/vb_release_\d{8}$/.test(database.pathname)&&database.username==='vb_runtime'?Number(database.port):null;
 const emulatorPort=databasePort&&process.env.VB_RELEASE_TEST_AUTH==='true'&&process.env.FIREBASE_PROJECT_ID==='demo-vaanibandhu-release'&&process.env.FIREBASE_AUTH_EMULATOR_HOST==='127.0.0.1:9099'?9099:null;
 const allowedPort=port=>port===emulatorPort||ownedPorts.has(port);
 const listen=http.Server.prototype.listen;
 http.Server.prototype.listen=function(...args){this.once('listening',()=>{const address=this.address();if(address&&typeof address==='object')ownedPorts.add(address.port);});return listen.apply(this,args);};
 const connect=net.Socket.prototype.connect;
 net.Socket.prototype.connect=function(...args){
  let first=args[0];if(Array.isArray(first))first=first[0];
  const pipe=typeof first==='string'?first:first?.path;
  if(typeof pipe==='string'&&(pipe.startsWith('\\\\.\\pipe\\')||pipe.startsWith('/')))return connect.apply(this,args);
  const port=Number(typeof first==='object'?first?.port:first),host=first?.host||(typeof args[1]==='string'?args[1]:'localhost');
  if(['127.0.0.1','localhost','::1'].includes(host)&&(port===databasePort||allowedPort(port)))return connect.apply(this,args);
  return blocked();
 };
 const originalFetch=globalThis.fetch;
 globalThis.fetch=(input,init)=>{const u=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);if(u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname)&&allowedPort(Number(u.port)))return originalFetch(input,init);return blocked();};
 const request=http.request,get=http.get;
 const permitted=args=>{try{const x=args[0],url=typeof x==='string'||x instanceof URL?new URL(x):null;return url?url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname)&&allowedPort(Number(url.port)):['127.0.0.1','localhost'].includes(x?.hostname||x?.host)&&allowedPort(Number(x?.port));}catch{return false;}};
 http.request=function(...args){return permitted(args)?request.apply(this,args):blocked();};
 http.get=function(...args){return permitted(args)?get.apply(this,args):blocked();};
 https.request=blocked;https.get=blocked;
 globalThis[installed]={ownedPorts,databasePort};
 globalThis[Symbol.for('vaanibandhu.offlineNetworkBlocked')]=true;
 process.env.VB_OFFLINE_VERIFICATION='true';
}
