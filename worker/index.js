const PASSWORD_ITERATIONS = 210000;
const SESSION_LENGTH_SECONDS = 60 * 60 * 24 * 7;

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function normalizeUsername(username) {
  return String(username || '').trim().toLowerCase();
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function bytesToBase64(bytes) {
  let binary = '';

  for (const byte of new Uint8Array(bytes)) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
}

function base64ToBytes(value) {
  return Uint8Array.from(
    atob(value),
    (character) => character.charCodeAt(0)
  );
}

async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const result = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt,
      iterations: PASSWORD_ITERATIONS,
    },
    key,
    256
  );

  return bytesToBase64(result);
}

async function hashSessionToken(token) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(token)
  );

  return bytesToBase64(digest);
}

function valuesMatch(firstValue, secondValue) {
  if (firstValue.length !== secondValue.length) {
    return false;
  }

  let difference = 0;

  for (let index = 0; index < firstValue.length; index += 1) {
    difference |=
      firstValue.charCodeAt(index) ^
      secondValue.charCodeAt(index);
  }

  return difference === 0;
}

function getCookie(request, cookieName) {
  const cookieHeader = request.headers.get('Cookie') || '';
  const cookies = cookieHeader.split(';');

  for (const cookie of cookies) {
    const separatorPosition = cookie.indexOf('=');

    if (separatorPosition === -1) {
      continue;
    }

    const name = cookie.slice(0, separatorPosition).trim();
    const value = cookie.slice(separatorPosition + 1).trim();

    if (name === cookieName) {
      return decodeURIComponent(value);
    }
  }

  return null;
}

function createSessionCookie(request, token) {
  const secure =
    new URL(request.url).protocol === 'https:'
      ? '; Secure'
      : '';

  return [
    `taskflow_session=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    `Max-Age=${SESSION_LENGTH_SECONDS}`,
  ].join('; ') + secure;
}

function createExpiredSessionCookie(request) {
  const secure =
    new URL(request.url).protocol === 'https:'
      ? '; Secure'
      : '';

  return [
    'taskflow_session=',
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    'Max-Age=0',
  ].join('; ') + secure;
}

function validateAccount(account) {
  const username = normalizeUsername(account?.username);
  const email = normalizeEmail(account?.email);
  const firstName = String(account?.firstName || '').trim();
  const lastName = String(account?.lastName || '').trim();
  const phone = String(account?.phone || '').trim();
  const password = String(account?.password || '');

  if (!/^[a-z0-9_-]{3,24}$/.test(username)) {
    return 'The username must contain 3 to 24 letters, numbers, underscores, or hyphens.';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Enter a valid email address.';
  }

  if (!firstName || !lastName) {
    return 'Enter your first and last name.';
  }

  if (!phone) {
    return 'Enter a phone number.';
  }

  if (password.length < 8) {
    return 'The password must contain at least 8 characters.';
  }

  return null;
}

async function createAccount(request, env) {
  const account = await readJson(request);

  if (!account) {
    return jsonResponse(
      { error: 'Invalid account information.' },
      400
    );
  }

  const validationError = validateAccount(account);

  if (validationError) {
    return jsonResponse({ error: validationError }, 400);
  }

  const username = normalizeUsername(account.username);
  const email = normalizeEmail(account.email);

  const existingAccount = await env.DB
    .prepare(
      `SELECT id
       FROM users
       WHERE username = ? OR email = ?
       LIMIT 1`
    )
    .bind(username, email)
    .first();

  if (existingAccount) {
    return jsonResponse(
      {
        error: 'That username or email is already registered.',
      },
      409
    );
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));

  const passwordHash = await hashPassword(
    account.password,
    salt
  );

  const userId = crypto.randomUUID();
  const createdAt = Date.now();

  try {
    await env.DB
      .prepare(
        `INSERT INTO users (
          id,
          username,
          first_name,
          last_name,
          email,
          phone,
          password_hash,
          password_salt,
          created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        userId,
        username,
        account.firstName.trim(),
        account.lastName.trim(),
        email,
        account.phone.trim(),
        passwordHash,
        bytesToBase64(salt),
        createdAt
      )
      .run();
  } catch {
    return jsonResponse(
      {
        error: 'That username or email is already registered.',
      },
      409
    );
  }

  return jsonResponse(
    {
      message: 'Account created successfully.',
    },
    201
  );
}

async function createSession(request, env) {
  const loginInformation = await readJson(request);

  const username = normalizeUsername(
    loginInformation?.username
  );

  const password = String(
    loginInformation?.password || ''
  );

  if (!username || !password) {
    return jsonResponse(
      {
        error: 'The username or password is incorrect.',
      },
      401
    );
  }

  const account = await env.DB
    .prepare(
      `SELECT
        id,
        username,
        password_hash,
        password_salt
       FROM users
       WHERE username = ?
       LIMIT 1`
    )
    .bind(username)
    .first();

  if (!account) {
    return jsonResponse(
      {
        error: 'The username or password is incorrect.',
      },
      401
    );
  }

  const enteredPasswordHash = await hashPassword(
    password,
    base64ToBytes(account.password_salt)
  );

  if (
    !valuesMatch(
      enteredPasswordHash,
      account.password_hash
    )
  ) {
    return jsonResponse(
      {
        error: 'The username or password is incorrect.',
      },
      401
    );
  }

  const sessionToken =
    `${crypto.randomUUID()}${crypto.randomUUID()}`;

  const sessionTokenHash =
    await hashSessionToken(sessionToken);

  const createdAt = Date.now();

  const expiresAt =
    createdAt + SESSION_LENGTH_SECONDS * 1000;

  await env.DB
    .prepare(
      `DELETE FROM sessions
       WHERE expires_at <= ?`
    )
    .bind(createdAt)
    .run();

  await env.DB
    .prepare(
      `INSERT INTO sessions (
        token_hash,
        user_id,
        created_at,
        expires_at
      )
      VALUES (?, ?, ?, ?)`
    )
    .bind(
      sessionTokenHash,
      account.id,
      createdAt,
      expiresAt
    )
    .run();

  return jsonResponse(
    {
      message: 'Sign in successful.',
      user: {
        id: account.id,
        username: account.username,
      },
    },
    200,
    {
      'Set-Cookie': createSessionCookie(
        request,
        sessionToken
      ),
    }
  );
}

async function getSession(request, env) {
  const sessionToken = getCookie(
    request,
    'taskflow_session'
  );

  if (!sessionToken) {
    return jsonResponse(
      { signedIn: false },
      401
    );
  }

  const tokenHash =
    await hashSessionToken(sessionToken);

  const account = await env.DB
    .prepare(
      `SELECT
        users.id,
        users.username
       FROM sessions
       INNER JOIN users
         ON users.id = sessions.user_id
       WHERE sessions.token_hash = ?
         AND sessions.expires_at > ?
       LIMIT 1`
    )
    .bind(tokenHash, Date.now())
    .first();

  if (!account) {
    return jsonResponse(
      { signedIn: false },
      401,
      {
        'Set-Cookie':
          createExpiredSessionCookie(request),
      }
    );
  }

  return jsonResponse({
    signedIn: true,
    user: {
      id: account.id,
      username: account.username,
    },
  });
}

async function deleteSession(request, env) {
  const sessionToken = getCookie(
    request,
    'taskflow_session'
  );

  if (sessionToken) {
    const tokenHash =
      await hashSessionToken(sessionToken);

    await env.DB
      .prepare(
        `DELETE FROM sessions
         WHERE token_hash = ?`
      )
      .bind(tokenHash)
      .run();
  }

  return new Response(null, {
    status: 204,
    headers: {
      'Set-Cookie':
        createExpiredSessionCookie(request),
      'Cache-Control': 'no-store',
    },
  });
}

async function getAuthenticatedAccount(request, env) {
  const sessionToken = getCookie(request, 'taskflow_session');
  if (!sessionToken) return null;

  const tokenHash = await hashSessionToken(sessionToken);
  return env.DB
    .prepare(
      `SELECT users.id, users.username, users.first_name, users.last_name,
              users.email, users.phone
       FROM sessions
       INNER JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ? AND sessions.expires_at > ?
       LIMIT 1`
    )
    .bind(tokenHash, Date.now())
    .first();
}

async function getAccount(request, env) {
  const account = await getAuthenticatedAccount(request, env);
  if (!account) return jsonResponse({ signedIn: false }, 401);

  return jsonResponse({
    account: {
      id: account.id,
      username: account.username,
      firstName: account.first_name,
      lastName: account.last_name,
      email: account.email,
      phone: account.phone,
    },
  });
}

async function verifyAccountPassword(request, env) {
  const account = await getAuthenticatedAccount(request, env);
  if (!account) return jsonResponse({ signedIn: false }, 401);

  const credentials = await readJson(request);
  const password = String(credentials?.password || '');

  const secureAccount = await env.DB
    .prepare(
      'SELECT password_hash, password_salt FROM users WHERE id = ? LIMIT 1'
    )
    .bind(account.id)
    .first();

  if (!secureAccount) return jsonResponse({ signedIn: false }, 401);

  const passwordHash = await hashPassword(
    password,
    base64ToBytes(secureAccount.password_salt)
  );

  return valuesMatch(passwordHash, secureAccount.password_hash)
    ? jsonResponse({ verified: true })
    : jsonResponse({ verified: false }, 401);
}

async function handleApiRequest(request, env) {
  const url = new URL(request.url);

  if (
    url.pathname === '/api/accounts' &&
    request.method === 'POST'
  ) {
    return createAccount(request, env);
  }

  if (
    url.pathname === '/api/sessions' &&
    request.method === 'POST'
  ) {
    return createSession(request, env);
  }

  if (
    url.pathname === '/api/session' &&
    request.method === 'GET'
  ) {
    return getSession(request, env);
  }

  if (
    url.pathname === '/api/account' &&
    request.method === 'GET'
  ) {
    return getAccount(request, env);
  }

  if (
    url.pathname === '/api/account/verify' &&
    request.method === 'POST'
  ) {
    return verifyAccountPassword(request, env);
  }

  if (
    url.pathname === '/api/session' &&
    request.method === 'DELETE'
  ) {
    return deleteSession(request, env);
  }

  return jsonResponse(
    { error: 'API route not found.' },
    404
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    try {
      if (url.pathname.startsWith('/api/')) {
        return await handleApiRequest(request, env);
      }

      return env.ASSETS.fetch(request);
    } catch (error) {
      console.error('TaskFlow Worker error:', error);

      return jsonResponse(
        {
          error: 'TaskFlow could not complete the request.',
        },
        500
      );
    }
  },
};