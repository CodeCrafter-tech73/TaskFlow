import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Login from './components/Login.jsx';
import { applySavedTheme } from './services/authStorage.js';
import './login.css';

applySavedTheme();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Login />
  </StrictMode>
);