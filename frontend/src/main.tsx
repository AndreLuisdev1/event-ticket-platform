import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { applyTokens } from './tokens.js';
import './index.css';
import './glass.css';
import { liquidGlass } from '../components/liquidGlass';

applyTokens();
liquidGlass();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
