import 'dotenv/config';
import fs from 'node:fs';
import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

// Infrastructure helper only: no HTTP routes, users or database writes.
export function firebaseAdminAuth() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if(process.env.FIREBASE_AUTH_EMULATOR_HOST){
    if(process.env.NODE_ENV==='production'||process.env.VERCEL||process.env.VERCEL_ENV)throw new Error('Firebase emulator authentication is unavailable in production or hosted runtimes');
    const releaseTest=process.env.NODE_ENV==='test'&&process.env.VB_RELEASE_TEST_AUTH==='true'&&projectId==='demo-vaanibandhu-release'&&process.env.FIREBASE_AUTH_EMULATOR_HOST==='127.0.0.1:9099';
    if(releaseTest){
      const database=new URL(process.env.APP_DATABASE_URL||'invalid:');
      if(database.hostname!=='127.0.0.1'||database.port!=='65434'||database.pathname!=='/vb_release_20261213'||database.username!=='vb_runtime')throw new Error('Release authentication requires the isolated release database');
      const app=getApps().find(app=>app.name==='vaanibandhu-release-auth')??initializeApp({projectId},'vaanibandhu-release-auth');return getAuth(app);
    }
    if(process.env.VB_DOCKER_FIXTURE!=='true'||!fs.existsSync('/.dockerenv')||projectId!=='demo-vaanibandhu-keploy'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='mock:9099')throw new Error('Firebase emulator is restricted to the isolated Docker fixture');
    const app=getApps().find(app=>app.name==='vaanibandhu-docker-auth')??initializeApp({projectId},'vaanibandhu-docker-auth');return getAuth(app);
  }
  if (projectId !== 'vaanibandhu-b9bb1') throw new Error('Unexpected Firebase project');
  let credential;
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    const account = JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'));
    if (account.project_id !== projectId) throw new Error('Service account project mismatch');
    credential = cert(account as ServiceAccount);
  } else {
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
    if (!clientEmail || !privateKey) throw new Error('Missing Firebase server credentials');
    credential = cert({ projectId, clientEmail, privateKey });
  }
  const app = getApps().find(app => app.name === 'vaanibandhu-infra') ??
    initializeApp({ projectId, credential }, 'vaanibandhu-infra');
  return getAuth(app);
}

export async function verifyFirebaseIdToken(idToken: string) {
  // Revocation checking is enabled. Custom tokens are not accepted as ID tokens.
  return firebaseAdminAuth().verifyIdToken(idToken, true);
}
