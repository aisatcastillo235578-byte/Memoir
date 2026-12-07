import './navigation/initial-route.js';
import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.jsx';
import {MODEL_URLS} from './config/assets.js';

// Keep model URLs centralized and avoid preloading city assets on admin routes.
if(!/^\/admin(?:\/|$)/.test(location.pathname))for(const href of Object.values(MODEL_URLS)){
 const link=document.createElement('link');link.rel='preload';link.as='fetch';link.crossOrigin='anonymous';link.href=href;document.head.append(link);
}

const AdminApp=React.lazy(()=>import('./admin/AdminApp.jsx'));
createRoot(document.getElementById('root')).render(/^\/admin(?:\/|$)/.test(location.pathname)?<React.Suspense fallback={<p role="status">Opening private archive…</p>}><AdminApp/></React.Suspense>:<App/>);
