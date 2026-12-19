import {TLSSocket,checkServerIdentity} from 'node:tls';
import type {PoolClient} from 'pg';

/** Inspect the actual app-to-database endpoint, including a TLS-terminating
 * session pooler. Configuration alone is never evidence of encrypted transport. */
export function verifiedDatabaseTransport(client:Pick<PoolClient,'connection'|'host'|'ssl'>){
 const options=client.ssl as unknown;
 if(!options||typeof options!=='object'||!('rejectUnauthorized' in options)||options.rejectUnauthorized!==true)return false;
 const socket=client.connection.stream;
 if(!(socket instanceof TLSSocket)||socket.encrypted!==true||socket.authorized!==true||socket.authorizationError)return false;
 if(!['TLSv1.2','TLSv1.3'].includes(socket.getProtocol()||''))return false;
 try{
  const certificate=socket.getPeerCertificate();
  return !!certificate.raw?.length&&checkServerIdentity(client.host,certificate)===undefined;
 }catch{return false;}
}
