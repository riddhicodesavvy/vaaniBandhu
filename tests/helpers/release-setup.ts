import fs from 'node:fs';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {expect} from 'vitest';

if(process.env.VB_RELEASE_RESEED_PER_FILE==='true'){
 if(process.env.NODE_ENV!=='test'||process.env.VB_RELEASE_TEST_AUTH!=='true'||!(globalThis as any)[Symbol.for('vaanibandhu.offlineNetworkBlocked')])throw Error('Per-file fixtures require guarded release tests');
 const current=path.resolve('.');
 if(!/[\\/]artifacts[\\/]production-release-20261213[\\/]batches[\\/][a-z0-9-]+[\\/]workspace$/.test(current))throw Error('Refusing fixture writes outside the owned release snapshot');
 const testFile=expect.getState().testPath;
 if(testFile&&/helpers\/(?:demo|audit-security|multisite)|manual-demo-accounts/.test(fs.readFileSync(testFile,'utf8'))){
  // Never reuse a tenant mutated by a different test file. All files below are
  // generated inside this already-verified snapshot, not the user's credentials.
  const seed=(security=false)=>{
   const file=security?'.secrets/p0-audit/security-accounts.json':'.secrets/demo-accounts.json';
   if(fs.existsSync(file))fs.rmSync(file);
   execFileSync(process.execPath,['--import','tsx','scripts/release/seed-test-auth.ts',...(security?['--security-fixtures']:[])],{env:{...process.env,VB_RELEASE_FIXTURE_NAMESPACE:randomBytes(8).toString('hex')},stdio:'pipe',windowsHide:true,timeout:30000});
  };
  seed();
  fs.mkdirSync('artifacts/p0-audit',{recursive:true});fs.mkdirSync('.secrets/p0-audit',{recursive:true});
  fs.copyFileSync('artifacts/demo-fixtures.json','artifacts/p0-audit/demo-fixtures.json');
  fs.copyFileSync('.secrets/demo-accounts.json','.secrets/p0-audit/demo-accounts.json');
  fs.copyFileSync('.secrets/demo-accounts.json','.secrets/manual-demo-accounts.json');
  if(/audit-security/.test(fs.readFileSync(testFile,'utf8')))seed(true);
  if(/helpers\/multisite/.test(fs.readFileSync(testFile,'utf8'))){
   const directory=path.join(current,'.secrets','release-multisite');
   if(fs.existsSync(directory))fs.renameSync(directory,path.join(current,'.secrets','release-multisite-previous-'+randomBytes(8).toString('hex')));
   execFileSync(process.execPath,['--import','tsx','scripts/release/seed-multisite-auth.ts'],{env:{...process.env,VB_RELEASE_MULTISITE:'true',VB_RELEASE_FIXTURE_NAMESPACE:randomBytes(8).toString('hex')},stdio:'pipe',windowsHide:true,timeout:60000});
  }
 }
 for(const directory of ['artifacts/remediation-20261210','artifacts/p0-audit','artifacts/p1','artifacts/architecture-verification-20261211'])fs.mkdirSync(directory,{recursive:true});
}
