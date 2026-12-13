import {closePool} from '../../server/db.ts';
if(process.env.NODE_ENV!=='test'||process.env.VB_RELEASE_TEST_AUTH!=='true'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9099')throw Error('Isolated release authentication required');
process.argv.push('--historical-fixture-only');
try{
 const {seedDemo}=await import('../seed-demo.ts');
 await seedDemo(process.argv.includes('--security-fixtures')?{credentialFile:'.secrets/p0-audit/security-accounts.json',fixtureFile:'artifacts/p0-audit/security-fixtures.json',extraIdentities:[['rahul-mason','worker','Rahul Singh','hi','Mason']]}:process.argv.includes('--browser-fixtures')?{credentialFile:'.secrets/browser-accounts.json',fixtureFile:'artifacts/browser-fixtures.json'}:{});
}finally{await closePool();}
