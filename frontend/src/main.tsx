import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { applyTokens } from './tokens.js';
import './index.css';

applyTokens();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
