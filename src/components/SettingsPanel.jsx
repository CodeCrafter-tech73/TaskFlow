import { useState } from 'react';
import {
  revealAccountInformation,
  updateAccountInformation,
} from '../services/authStorage.js';

function SettingsPanel({
  colorTheme,
  onColorThemeChange,
  currentUser,
  onAccountUpdated,
}) {
  const [password, setPassword] = useState('');
  const [account, setAccount] = useState(null);
  const [editFields, setEditFields] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleRevealAccount(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setAccount(null);
    setIsVerifying(true);

    try {
      const verifiedAccount = await revealAccountInformation(password);

      if (!verifiedAccount) {
        setError('The password is incorrect.');
        return;
      }

      setAccount(verifiedAccount);
    } catch (verificationError) {
      setError(verificationError.message);
    } finally {
      setPassword('');
      setIsVerifying(false);
    }
  }

  function startEditing() {
    setEditFields({
      firstName: account.firstName,
      lastName: account.lastName,
      username: account.username,
      email: account.email,
      phone: account.phone,
      password: '',
    });
    setError('');
    setSuccess('');
    setIsEditing(true);
  }

  function handleEditFieldChange(event) {
    setEditFields((currentFields) => ({
      ...currentFields,
      [event.target.name]: event.target.value,
    }));
  }

  function cancelEditing() {
    setEditFields(null);
    setIsEditing(false);
    setError('');
  }

  async function handleSaveAccount(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setIsSaving(true);

    try {
      const updatedAccount = await updateAccountInformation(editFields);

      if (!updatedAccount) {
        setError('The password is incorrect.');
        return;
      }

      setAccount(updatedAccount);
      setEditFields(null);
      setIsEditing(false);
      onAccountUpdated(updatedAccount);
      setSuccess('Account information updated.');
    } catch (updateError) {
      setError(updateError.message);
    } finally {
      setEditFields((currentFields) =>
        currentFields ? { ...currentFields, password: '' } : currentFields
      );
      setIsSaving(false);
    }
  }

  return (
    <section className="settings-page" aria-labelledby="settings-heading">
      <header className="settings-heading">
        <p className="settings-eyebrow">PERSONALIZE YOUR WORKSPACE</p>
        <h2 id="settings-heading">Settings</h2>
        <p>Adjust your TaskFlow colors and manage your account details.</p>
      </header>

      <section className="settings-card" aria-labelledby="appearance-heading">
        <div>
          <h3 id="appearance-heading">Appearance</h3>
          <p>Choose an accent color for buttons and highlights.</p>
        </div>
        <div className="settings-control">
          <label htmlFor="color-theme">Accent color</label>
          <select
            id="color-theme"
            value={colorTheme}
            onChange={(event) => onColorThemeChange(event.target.value)}
          >
            <option value="red">Ruby</option>
            <option value="teal">Teal</option>
            <option value="blue">Blue</option>
            <option value="violet">Violet</option>
          </select>
        </div>
      </section>

      <section className="settings-card" aria-labelledby="account-heading">
        <div>
          <h3 id="account-heading">Account information</h3>
          <p>
            {account
              ? 'Review or update your personal details.'
              : 'Confirm your password to reveal your personal details.'}
          </p>
        </div>
        {!account ? (
          <form className="account-reveal-form" onSubmit={handleRevealAccount}>
            <label htmlFor="account-password">Password</label>
            <input
              id="account-password"
              type="password"
              autoComplete="off"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            {error && <p className="error" role="alert">{error}</p>}
            <button type="submit" disabled={isVerifying}>
              {isVerifying ? 'Verifying…' : 'View account information'}
            </button>
          </form>
        ) : isEditing ? (
          <form className="account-edit-form" onSubmit={handleSaveAccount}>
            <div className="account-edit-fields">
              <div>
                <label htmlFor="account-first-name">First name</label>
                <input
                  id="account-first-name"
                  name="firstName"
                  autoComplete="given-name"
                  value={editFields.firstName}
                  onChange={handleEditFieldChange}
                  required
                />
              </div>
              <div>
                <label htmlFor="account-last-name">Last name</label>
                <input
                  id="account-last-name"
                  name="lastName"
                  autoComplete="family-name"
                  value={editFields.lastName}
                  onChange={handleEditFieldChange}
                  required
                />
              </div>
              <div>
                <label htmlFor="account-username">Username</label>
                <input
                  id="account-username"
                  name="username"
                  autoComplete="username"
                  minLength="3"
                  maxLength="24"
                  value={editFields.username}
                  onChange={handleEditFieldChange}
                  required
                />
              </div>
              <div>
                <label htmlFor="account-email">Email</label>
                <input
                  id="account-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={editFields.email}
                  onChange={handleEditFieldChange}
                  required
                />
              </div>
              <div>
                <label htmlFor="account-phone">Phone number</label>
                <input
                  id="account-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  value={editFields.phone}
                  onChange={handleEditFieldChange}
                  required
                />
              </div>
              <div>
                <label htmlFor="account-current-password">Current password</label>
                <input
                  id="account-current-password"
                  name="password"
                  type="password"
                  autoComplete="off"
                  value={editFields.password}
                  onChange={handleEditFieldChange}
                  required
                />
              </div>
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="account-edit-actions">
              <button type="submit" disabled={isSaving}>
                {isSaving ? 'Saving…' : 'Save changes'}
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={cancelEditing}
                disabled={isSaving}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="account-details">
            {success && <p className="account-success" role="status">{success}</p>}
            <dl>
              <div><dt>Name</dt><dd>{account.firstName} {account.lastName}</dd></div>
              <div><dt>Username</dt><dd>{account.username}</dd></div>
              <div><dt>Email</dt><dd>{account.email}</dd></div>
              <div><dt>Phone</dt><dd>{account.phone}</dd></div>
              <div>
                <dt>Member since</dt>
                <dd>{new Date(account.createdAt).toLocaleDateString()}</dd>
              </div>
            </dl>
            <div className="account-details-actions">
              <button type="button" onClick={startEditing}>Edit account information</button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setAccount(null);
                  setSuccess('');
                }}
              >
                Hide account information
              </button>
            </div>
          </div>
        )}
      </section>

      <p className="settings-signed-in">
        Signed in as <strong>{currentUser.username}</strong>
      </p>
    </section>
  );
}

export default SettingsPanel;
