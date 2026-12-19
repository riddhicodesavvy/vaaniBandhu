import {it,expect} from 'vitest';
import './helpers/release-network-guard.mjs';
import type {Request} from 'express';
import {assertLocalDemoEnvironment,assertLocalDemoRequest} from '../server/local-demo-guard.ts';
const uid='vb-manual-sunrise-contractor',local={LOCAL_FICTIONAL_DEMO_ENABLED:'true',NODE_ENV:'development'};
const request=(headers:Record<string,string>={host:'localhost:3100'},remoteAddress='127.0.0.1')=>({headers,socket:{remoteAddress}} as Pick<Request,'headers'|'socket'>);
it('allows opted-in direct loopback demo access including the local Vite proxy',()=>{
 expect(()=>assertLocalDemoRequest(uid,request(),local)).not.toThrow();
 expect(()=>assertLocalDemoRequest(uid,request({host:'127.0.0.1:5173',origin:'http://localhost:5173'}),local)).not.toThrow();
});
it('denies demo access without opt-in or in production/hosted environments even with opt-in',()=>{
 for(const settings of [{}, {...local,NODE_ENV:'production'}, {...local,VERCEL:'1'}, {...local,CI:'true'},{...local,K_SERVICE:'public-api'}])expect(()=>assertLocalDemoEnvironment(uid,settings)).toThrowError(expect.objectContaining({code:'DEMO_LOCAL_ONLY'}));
});
it('denies public hosts, origins, non-loopback peers and forwarded tunnel traffic',()=>{
 for(const req of [request({host:'demo.example.com'}),request({host:'localhost:3100',origin:'https://demo.example.com'}),request({host:'localhost.evil.example'}),request({host:'localhost:3100'},'192.168.1.8'),request({}),request({host:'localhost:3100',forwarded:'for=203.0.113.1'}),request({host:'localhost:3100','x-forwarded-for':'127.0.0.1'}),request({host:'localhost:3100','cf-connecting-ip':'203.0.113.1'})])expect(()=>assertLocalDemoRequest(uid,req,local)).toThrowError(expect.objectContaining({code:'DEMO_LOCAL_ONLY'}));
});
it('denies every known reserved fixture identity in production while preserving ordinary identity handling',()=>{
 for(const prefix of ['vb-manual-sunrise-','vb-demo-','vb-v2-','vb-audit-','vb-release-','isolated-']){
  expect(()=>assertLocalDemoRequest(prefix+'contractor',request({host:'public.example.com'},'203.0.113.1'),{...local,NODE_ENV:'production'})).toThrowError(expect.objectContaining({code:'DEMO_LOCAL_ONLY'}));
  expect(()=>assertLocalDemoRequest(prefix+'contractor',request(),local)).not.toThrow();
 }
 for(const other of ['firebase-real-account','audit-contractor','regular-user'])expect(()=>assertLocalDemoRequest(other,request({host:'public.example.com'},'203.0.113.1'),{NODE_ENV:'production'})).not.toThrow();
});
it('allows only the hard-network-guarded local auth/database fixture in CI and never a hosted runtime',()=>{
 const settings={LOCAL_FICTIONAL_DEMO_ENABLED:'true',NODE_ENV:'test',CI:'true',VB_RELEASE_TEST_AUTH:'true',FIREBASE_PROJECT_ID:'demo-vaanibandhu-release',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099',APP_DATABASE_URL:'postgresql://vb_runtime@127.0.0.1:65434/vb_release_20261213'};
 expect((globalThis as any)[Symbol.for('vaanibandhu.offlineNetworkBlocked')]).toBe(true);
 expect(()=>assertLocalDemoRequest('vb-demo-ci',request(),settings)).not.toThrow();
 for(const changed of [{...settings,APP_DATABASE_URL:'postgresql://vb_runtime@other.example/postgres'},{...settings,FIREBASE_PROJECT_ID:'real-project'},{...settings,VERCEL:'1'},{...settings,NODE_ENV:'production'}])expect(()=>assertLocalDemoEnvironment('vb-demo-ci',changed)).toThrowError(expect.objectContaining({code:'DEMO_LOCAL_ONLY'}));
 expect(()=>assertLocalDemoRequest('vb-demo-ci',request({'host':'localhost:3100','x-forwarded-for':'203.0.113.1'}),settings)).toThrowError(expect.objectContaining({code:'DEMO_LOCAL_ONLY'}));
});
