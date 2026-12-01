async function readResponse(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

export async function createAccount(accountDetails) {
  const response = await fetch('/api/accounts', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      firstName: accountDetails.firstName.trim(),
      lastName: accountDetails.lastName.trim(),
      email: accountDetails.email.trim().toLowerCase(),
      phone: accountDetails.phone.trim(),
      username: accountDetails.username.trim().toLowerCase(),
      password: accountDetails.password,
    }),
  });

  const result = await readResponse(response);
  if (!response.ok) {
    throw new Error(result.error || 'Account could not be created.');
  }

  return true;
}

export async function signIn(username, password) {
  const response = await fetch('/api/sessions', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: username.trim().toLowerCase(),
      password,
    }),
  });

  if (response.status === 401) return false;

  if (!response.ok) {
    const result = await readResponse(response);
    throw new Error(result.error || 'Sign in could not be completed.');

  if (!response.ok) {
    throw new Error(
      result.error || 'Account could not be created.'
    );
  }

  return true;
}

export async function getCurrentUser() {
  const response = await fetch('/api/session', {
    method: 'GET',
    credentials: 'same-origin',
  });

  if (response.status === 401) return null;

  if (!response.ok) {
    throw new Error('The login session could not be checked.');
  }

  const result = await readResponse(response);
  return result.user || null;
}

export async function getAccount() {
  const response = await fetch('/api/account', {
    method: 'GET',
    credentials: 'same-origin',
  });

  if (response.status === 401) return null;
  if (!response.ok) throw new Error('Account information could not be loaded.');

  const result = await readResponse(response);
  return result.account || null;

export async function verifyPassword(usernameInput, password) {
  const username = normalizeUsername(usernameInput);
  const account = readAccounts().find((item) => item.username === username);
export async function signIn(username, password) {
  const response = await fetch('/api/sessions', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      username: username.trim().toLowerCase(),
      password,
    }),
  });


  if (response.status === 401) {
    return false;
  }

  if (!response.ok) {
    const result = await readResponse(response);

    throw new Error(
      result.error || 'Sign in could not be completed.'
    );
  }


  return true;
}

export async function verifyPassword(password) {
  const response = await fetch('/api/account/verify', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });

  if (response.status === 401) return false;
  if (!response.ok) throw new Error('Your password could not be verified.');

  return true;
}

export async function isSignedIn() {
  return Boolean(await getCurrentUser());
}

export async function signOut() {
  const response = await fetch('/api/session', {
    method: 'DELETE',
    credentials: 'same-origin',
  });

  if (!response.ok) {
    throw new Error('TaskFlow could not sign out.');
  }
  const username = normalizeUsername(usernameInput);
  localStorage.setItem(SESSION_KEY, JSON.stringify({ username }));

  return true;
}

export async function getCurrentUser() {
  const response = await fetch('/api/session', {
    method: 'GET',
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
    },
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error(
      'The login session could not be checked.'
    );
  }

  const result = await readResponse(response);

  return result.user || null;
}

export async function isSignedIn() {
  return Boolean(await getCurrentUser());
}


export function getAccount(username = getCurrentUser()) {
  if (!username) return null;
  const account = readAccounts().find((item) => item.username === normalizeUsername(username));
  if (!account) return null;

  return {
    firstName: account.firstName,
    lastName: account.lastName,
    email: account.email,
    phone: account.phone,
    username: account.username,
  };
}

export const THEME_KEY = 'taskflow-theme';

export function getTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  const themes = [
    'red-black', 'blue-black', 'green-black', 'purple-black',
    'orange-black', 'teal-black', 'pink-black', 'silver-black', 'gold-black',
  ];
  return themes.includes(saved) ? saved : 'red-black';
}

export function setTheme(theme) {
  const themes = [
    'red-black', 'blue-black', 'green-black', 'purple-black',
    'orange-black', 'teal-black', 'pink-black', 'silver-black', 'gold-black',
  ];
  const nextTheme = themes.includes(theme) ? theme : 'red-black';
  localStorage.setItem(THEME_KEY, nextTheme);
  document.documentElement.dataset.theme = nextTheme;
  return nextTheme;
}

export function applySavedTheme() {
  setTheme(getTheme());
}

export function signOut() {
  localStorage.removeItem(SESSION_KEY);
export async function signOut() {
  const response = await fetch('/api/session', {
    method: 'DELETE',
    credentials: 'same-origin',
  });

  if (!response.ok) {
    throw new Error('TaskFlow could not sign out.');
  }
}