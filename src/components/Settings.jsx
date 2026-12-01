import { useState } from 'react';
import { verifyPassword } from '../services/authStorage.js';

function Settings({ account, theme, onThemeChange, onClose }) {
  const [password, setPassword] = useState('');
  const [accountUnlocked, setAccountUnlocked] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  const themes = [
    { id: 'red-black', name: 'Crimson', description: 'Red and black' },
    { id: 'blue-black', name: 'Midnight', description: 'Blue and black' },
    { id: 'green-black', name: 'Forest', description: 'Green and black' },
    { id: 'purple-black', name: 'Violet', description: 'Purple and black' },
    { id: 'orange-black', name: 'Amber', description: 'Orange and black' },
    { id: 'teal-black', name: 'Lagoon', description: 'Teal and black' },
    { id: 'pink-black', name: 'Rose', description: 'Pink and black' },
    { id: 'silver-black', name: 'Graphite', description: 'Silver and black' },
    { id: 'gold-black', name: 'Gold', description: 'Gold and black' },
  ];

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    setPasswordError('');

    if (!account?.username) {
      setPasswordError('Account information is unavailable for this session.');
      return;
    }

    setIsVerifying(true);
    try {
      const verified = await verifyPassword(account.username, password);
      if (verified) {
        setAccountUnlocked(true);
        setPassword('');
      } else {
        setPasswordError('The password is incorrect.');
      }
    } catch {
      setPasswordError('Your password could not be verified. Please try again.');
    } finally {
      setIsVerifying(false);
    }
  }

  function handleBackdropClick(event) {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }

  return (
    <div className="settings-backdrop" role="presentation" onMouseDown={handleBackdropClick}>
      <section className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className="settings-header">
          <div>
            <p className="settings-kicker">Preferences</p>
            <h2 id="settings-title">Settings</h2>
          </div>
          <button type="button" className="settings-close" aria-label="Close settings" onClick={onClose}>×</button>
        </div>

        <div className="settings-content">
          <section className="settings-section" aria-labelledby="account-heading">
            <h3 id="account-heading">Account information</h3>
            {!accountUnlocked ? (
              <form className="account-password-gate" onSubmit={handlePasswordSubmit}>
                <p>Enter your password to view account information.</p>
                <div className="account-password-row">
                  <input
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Password"
                    autoComplete="current-password"
                    required
                  />
                  <button type="submit" disabled={isVerifying || !password.trim()}>
                    {isVerifying ? 'Checking...' : 'View account'}
                  </button>
                </div>
                {passwordError && <p className="account-password-error" role="alert">{passwordError}</p>}
              </form>
            ) : (
            <dl className="account-details">
              <div>
                <dt>Name</dt>
                <dd>{account ? `${account.firstName} ${account.lastName}` : 'Prototype user'}</dd>
              </div>
              <div>
                <dt>Username</dt>
                <dd>{account?.username || 'prototype-user'}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{account?.email || 'Not available'}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{account?.phone || 'Not available'}</dd>
              </div>
            </dl>
            )}
          </section>

          <section className="settings-section" aria-labelledby="appearance-heading">
            <h3 id="appearance-heading">Appearance</h3>
            <div className="theme-options" role="radiogroup" aria-label="Color scheme">
              {themes.map((option) => (
                <button
                  type="button"
                  key={option.id}
                  className={`theme-option theme-${option.id}${theme === option.id ? ' is-selected' : ''}`}
                  role="radio"
                  aria-checked={theme === option.id}
                  onClick={() => onThemeChange(option.id)}
                >
                  <span className="theme-preview" aria-hidden="true">
                    <span />
                    <span />
                  </span>
                  <span className="theme-label">
                    <strong>{option.name}</strong>
                    <small>{option.description}</small>
                  </span>
                </button>
              ))}
            </div>

            <div className="theme-dropdown-field">
              <label htmlFor="theme-select">More color schemes</label>
              <select
                id="theme-select"
                value={theme}
                onChange={(event) => onThemeChange(event.target.value)}
              >
                {themes.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name} - {option.description}
                  </option>
                ))}
              </select>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}

export default Settings;
