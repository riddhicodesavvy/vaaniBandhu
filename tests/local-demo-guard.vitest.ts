import {it,expect} from 'vitest';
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
it('does not change legacy, audit or ordinary identity access policies',()=>{
 for(const other of ['vb-v2-contractor','audit-contractor','regular-user'])expect(()=>assertLocalDemoRequest(other,request({host:'public.example.com'},'203.0.113.1'),{NODE_ENV:'production'})).not.toThrow();
});
