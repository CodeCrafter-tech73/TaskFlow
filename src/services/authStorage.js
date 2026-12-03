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
    throw new Error(
      result.error || 'Account could not be created.'
    );
  }

  return true;
}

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

export async function revealAccountInformation(password) {
  const response = await fetch('/api/account/verify', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ password }),
  });
  const result = await readResponse(response);

  if (
    response.status === 401 &&
    result.error === 'The password is incorrect.'
  ) {
    return null;
  }

  if (!response.ok) {
    throw new Error(
      result.error || 'Account information could not be loaded.'
    );
  }

  return result.account;
}

export async function updateAccountInformation(accountDetails) {
  const response = await fetch('/api/account', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      firstName: accountDetails.firstName.trim(),
      lastName: accountDetails.lastName.trim(),
      username: accountDetails.username.trim().toLowerCase(),
      email: accountDetails.email.trim().toLowerCase(),
      phone: accountDetails.phone.trim(),
      password: accountDetails.password,
    }),
  });
  const result = await readResponse(response);

  if (
    response.status === 401 &&
    result.error === 'The password is incorrect.'
  ) {
    return null;
  }

  if (!response.ok) {
    throw new Error(
      result.error || 'Account information could not be updated.'
    );
  }

  return result.account;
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
}