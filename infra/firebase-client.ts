import { initializeApp, type FirebaseOptions } from '@firebase/app';
import { getAuth } from '@firebase/auth';

// Receives only explicitly selected public settings; never spread process.env.
export function initializeFirebaseClient(config: FirebaseOptions) {
  if (config.projectId !== 'vaanibandhu-b9bb1' || !config.apiKey || !config.appId) {
    throw new Error('Missing or unexpected Firebase public configuration');
  }
  const app=initializeApp(config,'vaanibandhu-client');
  return { app, auth:getAuth(app) };
}
