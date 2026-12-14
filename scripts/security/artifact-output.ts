import fs from 'node:fs';
import path from 'node:path';
/** Only create ordinary directories beneath this checkout's artifacts root. */
export function prepareArtifactOutput(input:string,workspace=fs.realpathSync('.')){
 const root=fs.realpathSync(workspace),output=path.resolve(root,input),artifacts=path.join(root,'artifacts');
 if(!output.startsWith(artifacts+path.sep))throw Error('Scanner output must remain under workspace artifacts');
 let current=root;
 for(const component of path.relative(root,output).split(path.sep)){
  current=path.join(current,component);
  try{fs.mkdirSync(current);}catch(error){if((error as NodeJS.ErrnoException).code!=='EEXIST')throw error;}
  const stat=fs.lstatSync(current);
  if(stat.isSymbolicLink()||!stat.isDirectory()||fs.realpathSync(current)!==current)throw Error('Linked or unexpected scanner output path');
 }
 if(fs.readdirSync(output).length)throw Error('Preserve prior generated configs;use a fresh output directory');
 return output;
}
