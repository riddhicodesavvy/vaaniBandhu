import fs from 'node:fs';
const api=async resource=>{
 const response=await fetch('https://api.github.com'+resource,{headers:{Accept:'application/vnd.github+json'},redirect:'error',signal:AbortSignal.timeout(15000)});
 const body=await response.json().catch(()=>null);return {status:response.status,body};
};
const workflow=fs.readFileSync('.github/workflows/security.yml','utf8');
const references=[...workflow.matchAll(/uses:\s+([\w-]+\/[\w-]+)([^@\s]*)@([a-f0-9]{40})\s*#\s*(v?[\d.]+)/g)].map(([,repo,subpath,sha,tag])=>({repo,subpath,sha,tag}));
const unique=[...new Map(references.map(ref=>[ref.repo+ref.subpath+ref.sha,ref])).values()];
const actions=await Promise.all(unique.map(async ref=>{
 const release=await api('/repos/'+ref.repo+'/git/ref/tags/'+ref.tag);
 let object=release.body?.object;
 if(object?.type==='tag')object=(await api('/repos/'+ref.repo+'/git/tags/'+object.sha)).body?.object;
 const commit=await api('/repos/'+ref.repo+'/commits/'+ref.sha);
 const manifest=await api('/repos/'+ref.repo+'/contents'+ref.subpath+'/action.yml?ref='+ref.sha);
 const fallback=manifest.status===404?await api('/repos/'+ref.repo+'/contents'+ref.subpath+'/action.yaml?ref='+ref.sha):null;
 return {...ref,tagStatus:release.status,tagCommit:object?.sha||null,pinnedCommitExists:commit.status===200,tagCommitMatches:object?.sha===ref.sha,manifestExists:manifest.status===200||fallback?.status===200};
}));
const trivy=await api('/repos/aquasecurity/trivy/releases/tags/v0.77.0');
const asset=trivy.body?.assets?.find(asset=>asset.name==='trivy_0.77.0_Linux-64bit.tar.gz');
const checksum='c9504e6ff8184b91e8e7266c84ad8538f76347f1e5488e07cb083855883cd9a6';
const codeql=await api('/repos/github/codeql-action/git/ref/tags/v4');let codeqlObject=codeql.body?.object;
if(codeqlObject?.type==='tag')codeqlObject=(await api('/repos/github/codeql-action/git/tags/'+codeqlObject.sha)).body?.object;
const report={at:new Date().toISOString(),actions,trivy:{status:trivy.status,tag:trivy.body?.tag_name,publishedAt:trivy.body?.published_at,immutable:trivy.body?.immutable,assetDigest:asset?.digest,workflowChecksumMatches:asset?.digest==='sha256:'+checksum},codeql:{status:codeql.status,tag:'v4',commit:codeqlObject?.sha},executedThirdPartyCode:false};
fs.writeFileSync('artifacts/production-release-20261213/ci-provenance.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
process.exitCode=actions.every(action=>action.pinnedCommitExists&&action.tagCommitMatches&&action.manifestExists)&&report.trivy.immutable&&report.trivy.workflowChecksumMatches?0:1;
