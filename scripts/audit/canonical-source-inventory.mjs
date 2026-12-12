import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as ts from 'typescript/unstable/ast';
import {API} from 'typescript/unstable/sync';

// Static inventory is navigation evidence; it does not assert reachability or correctness.
const root=path.resolve('artifacts/architecture-verification-20261211');
const paths=fs.readdirSync('server',{recursive:true}).map(String).filter(file=>file.endsWith('.ts')).map(file=>'server/'+file.replaceAll('\\','/'));
const branches=[],calls=[],flags=[];
const callNames=new Set(['canonicalRead','deterministicRequest','classifyVoiceIntent','interpretRequest','groq','groqCanonicalInterpreter','executeCanonicalPlan','financialRead','financialReadTyped','operationalRead','operationalReadTyped','compoundRead','leaveVoicePlan','supplierVoice','supplierTurn','applyCorrections','resolvePluralWorkers','thirdPartyScope','reserveProvider','reserveInterpretation','backupCompletion']);
const hashes=[];
const api=new API();
const snapshot=api.updateSnapshot({openProjects:[path.resolve('tsconfig.json')]});
try {
for(const file of paths){
 const source=fs.readFileSync(file,'utf8');
 const project=snapshot.getProject(path.resolve('tsconfig.json'));
 const ast=project?.program.getSourceFile(path.resolve(file));
 if(!ast)throw Error('Source file missing from compiler snapshot: '+file);
 const location=node=>({file,line:ast.getLineAndCharacterOfPosition(node.getStart(ast)).line+1});
 hashes.push({file,sha256:crypto.createHash('sha256').update(source).digest('hex')});
 function visit(node,owner="module"){
  if(ts.isFunctionDeclaration(node)&&node.name)owner=node.name.getText(ast);
  if(['server/voice.ts','server/voice-intents.ts'].includes(file)){
   if(ts.isIfStatement(node)||ts.isConditionalExpression(node))branches.push({...location(node),owner,kind:ts.isIfStatement(node)?'if':'conditional',condition:node.expression?.getText(ast)||node.condition?.getText(ast)});
   if(ts.isCaseClause(node))branches.push({...location(node),kind:'case',condition:node.expression.getText(ast)});
  }
  if(ts.isCallExpression(node)){
   const name=node.expression.getText(ast);
   if(callNames.has(name))calls.push({...location(node),owner,callee:name});
  }
  if(ts.isPropertyAccessExpression(node)&&['env','process.env','settings','this.settings'].includes(node.expression.getText(ast)))flags.push({...location(node),name:node.name.getText(ast),access:node.expression.getText(ast)});
  node.forEachChild(child=>visit(child,owner));
 }
 visit(ast);
}
} finally {snapshot.dispose();api.close();}
fs.mkdirSync(root,{recursive:true});
fs.writeFileSync(path.join(root,'source-branch-call-inventory.json'),JSON.stringify({at:new Date().toISOString(),limitation:'Static source inventory, not a completed reachability audit',hashes,branches,calls,flags},null,2));
console.log(JSON.stringify({files:paths.length,branches:branches.length,calls:calls.length,flags:flags.length}));
