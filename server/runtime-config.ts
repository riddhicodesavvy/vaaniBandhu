export function apiListener(settings:NodeJS.ProcessEnv=process.env){
 const raw=settings.API_PORT||settings.PORT||'3100',port=Number(raw);
 if(!/^\d+$/.test(raw)||!Number.isInteger(port)||port<1||port>65535)throw Error('API_PORT or PORT must be a valid TCP port.');
 const host=settings.API_HOST||(settings.NODE_ENV==='production'?'0.0.0.0':'127.0.0.1');
 if(!['127.0.0.1','::1','0.0.0.0','::'].includes(host))throw Error('API_HOST must be an explicit loopback or wildcard address.');
 return {host,port};
}

export function apiOrigins(settings:NodeJS.ProcessEnv=process.env){
 const origins=new Set<string>(settings.NODE_ENV==='production'?[]:['http://localhost:5173','http://127.0.0.1:5173']);
 if(settings.APP_ORIGIN){
  const origin=new URL(settings.APP_ORIGIN);
  if(origin.username||origin.password||origin.search||origin.hash||origin.pathname!=='/'||!['http:','https:'].includes(origin.protocol))throw Error('APP_ORIGIN must contain only an HTTP origin.');
  if(settings.NODE_ENV==='production'&&(origin.protocol!=='https:'||origin.hostname==='localhost'||origin.hostname.endsWith('.localhost')||origin.hostname.startsWith('127.')||origin.hostname==='[::1]'))throw Error('Production APP_ORIGIN must use HTTPS and a non-loopback hostname.');
  origins.add(origin.origin);
 }else if(settings.NODE_ENV==='production')throw Error('APP_ORIGIN is required in production.');
 return origins;
}
