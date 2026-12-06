import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({root:'web',plugins:[react(),tailwindcss()],build:{outDir:'../dist',emptyOutDir:true},server:{host:'127.0.0.1',port:5173,strictPort:true,proxy:{'/api':process.env.VB_LOCAL_API_URL||'http://127.0.0.1:3100'}},preview:{host:'127.0.0.1',port:4173,strictPort:true,proxy:{'/api':process.env.VB_LOCAL_API_URL||'http://127.0.0.1:3100'}}});
