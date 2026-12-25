import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { applyTokens } from './tokens.js';
import './index.css';
import './glass.css';
import './fields.css';
import { liquidGlass } from '../components/liquidGlass';

// O modo inicial é escolhido no index.html, antes da primeira pintura.
applyTokens(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
liquidGlass();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
