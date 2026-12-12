import net from 'node:net';
import http from 'node:http';
import https from 'node:https';
const blocked=()=>{throw Object.assign(new Error('OFFLINE_NETWORK_BLOCKED: real networking is disabled for this verification snapshot'),{code:'OFFLINE_NETWORK_BLOCKED'});};
const original=net.Socket.prototype.connect;
net.Socket.prototype.connect=function(...args){
 let first=args[0];if(Array.isArray(first))first=first[0];
 const localPath=typeof first==='string'?first:first?.path;
 // Node/Vitest subprocess IPC is local filesystem transport, not TCP.
 if(typeof localPath==='string'&&(localPath.startsWith('\\\\.\\pipe\\')||localPath.startsWith('/')))return original.apply(this,args);
 return blocked();
};
globalThis.fetch=blocked;
http.request=blocked;http.get=blocked;https.request=blocked;https.get=blocked;
globalThis[Symbol.for('vaanibandhu.offlineNetworkBlocked')]=true;
process.env.VB_OFFLINE_VERIFICATION='true';
