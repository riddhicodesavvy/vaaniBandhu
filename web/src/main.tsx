import React from 'react';
import {createRoot} from 'react-dom/client';
import {App} from './App.tsx';
import './styles/app.css';
import './styles/workflow.css';
import './styles/voice-workspace.css';
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
if(import.meta.env.PROD&&'serviceWorker'in navigator)void navigator.serviceWorker.register('/sw.js');
