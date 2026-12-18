import {afterEach,expect,it,vi} from 'vitest';
import {firebaseAdminAuth} from '../infra/firebase-admin.ts';
afterEach(()=>vi.unstubAllEnvs());
it.each([{NODE_ENV:'production'},{NODE_ENV:'test',VERCEL:'1'},{NODE_ENV:'test',VERCEL_ENV:'preview'}])('never allows Docker or local emulator credentials in a production/hosted runtime %j',settings=>{
 vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST','mock:9099');vi.stubEnv('VB_DOCKER_FIXTURE','true');vi.stubEnv('VB_RELEASE_TEST_AUTH','true');vi.stubEnv('FIREBASE_PROJECT_ID','demo-vaanibandhu-keploy');
 for(const [key,value]of Object.entries(settings))vi.stubEnv(key,value);
 expect(()=>firebaseAdminAuth()).toThrow('Firebase emulator authentication is unavailable');
});
