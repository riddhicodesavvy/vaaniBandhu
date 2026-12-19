import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
const baseHeaders={'X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN','Referrer-Policy':'no-referrer'};
const devHeaders={...baseHeaders,'Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://*.googleapis.com ws://127.0.0.1:5173 ws://localhost:5173; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'"};
const previewHeaders={...baseHeaders,'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://*.googleapis.com; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'"};
// Explicit isolated browser testing only. Normal dev/preview origins retain
// their existing CSP and production config never exposes an emulator endpoint.
if(process.env.VB_RELEASE_TEST_AUTH==='true')for(const headers of [devHeaders,previewHeaders])headers['Content-Security-Policy']=headers['Content-Security-Policy'].replace("connect-src 'self'","connect-src 'self' http://127.0.0.1:9099");
export default defineConfig({root:'web',plugins:[react(),tailwindcss()],build:{outDir:'../dist',emptyOutDir:true},server:{host:'127.0.0.1',port:5173,strictPort:true,headers:devHeaders,proxy:{'/api':process.env.VB_LOCAL_API_URL||'http://127.0.0.1:3100'}},preview:{host:'127.0.0.1',port:4173,strictPort:true,headers:previewHeaders,proxy:{'/api':process.env.VB_LOCAL_API_URL||'http://127.0.0.1:3100'}}});
