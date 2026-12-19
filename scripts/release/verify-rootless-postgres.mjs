import fs from 'node:fs';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
const id=randomBytes(8).toString('hex'),name='vb-rootless-probe-'+id,image=name+':local',root=path.resolve('artifacts/production-release-20261213/'+name);
fs.mkdirSync(root);let container;
const report={scope:'New disposable network-isolated PostgreSQL test container;existing release database untouched',id,name,image,passed:false};
const docker=(args,options={})=>execFileSync('docker',['--context','desktop-linux',...args],{encoding:'utf8',windowsHide:true,timeout:60000,maxBuffer:4_000_000,...options});
try{
 const log=fs.openSync(path.join(root,'build.log'),'a');try{docker(['build','--label','vb.release.rootless='+id,'-f','tests/docker/Dockerfile.postgres','-t',image,'.'],{stdio:['ignore',log,log]});}finally{fs.closeSync(log);}
 const imageInfo=JSON.parse(docker(['image','inspect',image]))[0];if(imageInfo.Config.User!=='postgres'||imageInfo.Config.Labels['vb.release.rootless']!==id)throw Error('Unexpected rootless image identity');report.imageId=imageInfo.Id;
 container=docker(['run','-d','--network','none','--name',name,'--label','vb.release.rootless='+id,'--tmpfs','/var/lib/postgresql/data:rw,uid=999,gid=999,mode=0700','-e','POSTGRES_HOST_AUTH_METHOD=trust','-e','POSTGRES_USER=fixture_admin','-e','POSTGRES_DB=probe',image]).trim();
 let ready=false;for(let attempt=0;attempt<30;attempt++){try{docker(['exec',container,'pg_isready','-U','fixture_admin','-d','probe'],{stdio:'ignore'});ready=true;break;}catch{await new Promise(resolve=>setTimeout(resolve,500));}}
 if(!ready)throw Error('Rootless test database did not become ready');
 const info=JSON.parse(docker(['inspect',container]))[0];if(info.Name!=='/'+name||info.Config.Labels['vb.release.rootless']!==id||info.Image!==imageInfo.Id||info.HostConfig.NetworkMode!=='none'||info.HostConfig.PortBindings&&Object.keys(info.HostConfig.PortBindings).length)throw Error('Unexpected container isolation');
 const uid=docker(['exec',container,'id','-u']).trim();if(uid!=='999')throw Error('Test container is not the postgres user');report.uid=uid;report.processes=docker(['top',container,'-eo','pid,user,comm']).trim();
 const processes=report.processes.split(/\r?\n/).slice(1).map(line=>line.trim().split(/\s+/));if(!processes.length||processes.some(row=>row[1]!=='999'||row[2]!=='postgres'))throw Error('Unexpected privileged database process');
 const roles=docker(['exec',container,'psql','-U','fixture_admin','-d','probe','-Atc',"SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') ORDER BY rolname"]).trim().split(/\r?\n/);if(JSON.stringify(roles)!==JSON.stringify(['anon','authenticated','service_role']))throw Error('Fixture initialization roles differ');
 report.roles=roles;report.network='none';report.publishedPorts=0;report.passed=true;
}catch(error){report.error={name:error.name,message:error.message.slice(0,350)};process.exitCode=1;}
finally{
 if(container){try{const logs=spawnSync('docker',['--context','desktop-linux','logs',container],{encoding:'utf8',windowsHide:true,timeout:10000});fs.writeFileSync(path.join(root,'postgres.log'),String(logs.stdout||'')+String(logs.stderr||''));const owned=JSON.parse(docker(['inspect',container]))[0];if(owned.Name!=='/'+name||owned.Config.Labels['vb.release.rootless']!==id||owned.Image!==report.imageId)throw Error('Ownership mismatch;refuse cleanup');docker(['rm','-f',container]);report.ownedContainerRemoved=true;}catch(error){report.cleanupError=error.message.slice(0,300);report.passed=false;process.exitCode=1;}}
 fs.writeFileSync(path.join(root,'results.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.passed,uid:report.uid,network:report.network,ownedContainerRemoved:report.ownedContainerRemoved,root}));
}
