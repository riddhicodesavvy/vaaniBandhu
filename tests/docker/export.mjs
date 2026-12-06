import fs from 'node:fs';
const allowed=new Set(['exercise-results.json','tls-proof.json','business-before.json','business-after.json','cases.json']);const name=process.argv[2];if(!allowed.has(name))throw Error('Only public fixture evidence may be exported');process.stdout.write(fs.readFileSync('/fixtures/'+name));
