/** Emulator routing is test-only; production authentication retains HTTPS. */
export function signInEndpoint(apiKey:string){
 if(process.env.FIREBASE_AUTH_EMULATOR_HOST){
  if(process.env.NODE_ENV!=='test'||process.env.VB_RELEASE_TEST_AUTH!=='true'||process.env.FIREBASE_PROJECT_ID!=='demo-vaanibandhu-release'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9099')throw Error('Unexpected test authentication target');
  return 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(apiKey);
 }
 return 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(apiKey);
}
