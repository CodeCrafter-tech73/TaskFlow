import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App.jsx';
import {
  applySavedTheme,
  getCurrentUser,
} from './services/authStorage.js';

applySavedTheme();

async function startTaskFlow() {
  try {
    const currentUser =
      await getCurrentUser();

    if (!currentUser) {
      window.location.replace('/login.html');
      return;
    }

    createRoot(
      document.getElementById('root')
    ).render(
      <StrictMode>
        <App currentUserId={currentUser.id} />
      </StrictMode>
    );
  } catch (error) {
    console.error(
      'Unable to check the login session:',
      error
    );

    window.location.replace('/login.html');
  }
}

startTaskFlow();