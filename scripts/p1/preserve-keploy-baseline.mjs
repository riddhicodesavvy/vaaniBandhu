import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const root='artifacts/p1/docker/recordings/keploy',destination='artifacts/p1/docker/accepted-29-manifest.json';
const entries=[];for(const set of fs.readdirSync(root).filter(n=>/^test-set-\d+$/.test(n))){const directory=root+'/'+set+'/tests';if(!fs.existsSync(directory))continue;for(const name of fs.readdirSync(directory).filter(n=>/\.ya?ml$/.test(n)).sort()){const file=directory+'/'+name;entries.push({file:path.relative(root,file).replaceAll('\\','/'),sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')});}}
if(process.argv.includes('--capture')){if(fs.existsSync(destination))throw Error('Accepted baseline already exists; never overwrite it');if(entries.length!==29)throw Error('Expected exactly 29 accepted cases');fs.writeFileSync(destination,JSON.stringify(entries,null,2));console.log('Preserved fingerprints of all 29 accepted Keploy cases.');}
else{const baseline=JSON.parse(fs.readFileSync(destination));for(const item of baseline){const actual=entries.find(e=>e.file===item.file);if(actual?.sha256!==item.sha256)throw Error('Accepted Keploy case changed: '+item.file);}console.log('All 29 accepted Keploy case files are byte-for-byte unchanged.');}
