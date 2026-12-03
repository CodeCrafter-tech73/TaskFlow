import {
  DEFAULT_DUE_TIME,
  isValidStoredDueTime,
} from '../src/utils/taskTime.js';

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

function validateAccountDetails(account) {
  const username = normalizeUsername(account?.username);
  const email = normalizeEmail(account?.email);
  const firstName = String(account?.firstName || '').trim();
  const lastName = String(account?.lastName || '').trim();
  const phone = String(account?.phone || '').trim();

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

  return null;
}

function validateAccount(account) {
  const detailsError = validateAccountDetails(account);

  if (detailsError) {
    return detailsError;
  }

  const password = String(account?.password || '');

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

async function getAuthenticatedUser(request, env) {
  const sessionToken = getCookie(
    request,
    'taskflow_session'
  );

  if (!sessionToken) {
    return null;
  }

  const tokenHash =
    await hashSessionToken(sessionToken);

  return env.DB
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
}

async function getSession(request, env) {
  const sessionToken = getCookie(
    request,
    'taskflow_session'
  );
  const account = await getAuthenticatedUser(request, env);

  if (!account) {
    return jsonResponse(
      { signedIn: false },
      401,
      sessionToken
        ? {
          'Set-Cookie':
            createExpiredSessionCookie(request),
        }
        : {}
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

async function verifyAccountPassword(request, env) {
  const signedInUser = await getAuthenticatedUser(request, env);

  if (!signedInUser) {
    return jsonResponse(
      { error: 'Sign in to access your account information.' },
      401
    );
  }

  const payload = await readJson(request);
  const password = String(payload?.password || '');

  if (!password) {
    return jsonResponse(
      { error: 'Enter your password to view account information.' },
      400
    );
  }

  const account = await env.DB
    .prepare(
      `SELECT
        username,
        first_name,
        last_name,
        email,
        phone,
        password_hash,
        password_salt,
        created_at
       FROM users
       WHERE id = ?
       LIMIT 1`
    )
    .bind(signedInUser.id)
    .first();

  if (!account) {
    return jsonResponse(
      { error: 'Account information could not be found.' },
      404
    );
  }

  const enteredPasswordHash = await hashPassword(
    password,
    base64ToBytes(account.password_salt)
  );

  if (!valuesMatch(enteredPasswordHash, account.password_hash)) {
    return jsonResponse(
      { error: 'The password is incorrect.' },
      401
    );
  }

  return jsonResponse({
    account: {
      username: account.username,
      firstName: account.first_name,
      lastName: account.last_name,
      email: account.email,
      phone: account.phone,
      createdAt: account.created_at,
    },
  });
}

async function updateAccount(request, env) {
  const signedInUser = await getAuthenticatedUser(request, env);

  if (!signedInUser) {
    return jsonResponse(
      { error: 'Sign in to update your account information.' },
      401
    );
  }

  const payload = await readJson(request);
  const validationError = validateAccountDetails(payload);

  if (validationError) {
    return jsonResponse({ error: validationError }, 400);
  }

  const password = String(payload.password || '');

  if (!password) {
    return jsonResponse(
      { error: 'Enter your current password to save account changes.' },
      400
    );
  }

  const account = await env.DB
    .prepare(
      `SELECT
        password_hash,
        password_salt,
        created_at
       FROM users
       WHERE id = ?
       LIMIT 1`
    )
    .bind(signedInUser.id)
    .first();

  if (!account) {
    return jsonResponse(
      { error: 'Account information could not be found.' },
      404
    );
  }

  const enteredPasswordHash = await hashPassword(
    password,
    base64ToBytes(account.password_salt)
  );

  if (!valuesMatch(enteredPasswordHash, account.password_hash)) {
    return jsonResponse(
      { error: 'The password is incorrect.' },
      401
    );
  }

  const username = normalizeUsername(payload.username);
  const email = normalizeEmail(payload.email);
  const firstName = String(payload.firstName).trim();
  const lastName = String(payload.lastName).trim();
  const phone = String(payload.phone).trim();
  const existingAccount = await env.DB
    .prepare(
      `SELECT id
       FROM users
       WHERE (username = ? OR email = ?)
         AND id != ?
       LIMIT 1`
    )
    .bind(username, email, signedInUser.id)
    .first();

  if (existingAccount) {
    return jsonResponse(
      { error: 'That username or email is already registered.' },
      409
    );
  }

  try {
    await env.DB
      .prepare(
        `UPDATE users
         SET username = ?,
             first_name = ?,
             last_name = ?,
             email = ?,
             phone = ?
         WHERE id = ?`
      )
      .bind(
        username,
        firstName,
        lastName,
        email,
        phone,
        signedInUser.id
      )
      .run();
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('UNIQUE constraint failed')
    ) {
      return jsonResponse(
        { error: 'That username or email is already registered.' },
        409
      );
    }

    throw error;
  }

  return jsonResponse({
    account: {
      username,
      firstName,
      lastName,
      email,
      phone,
      createdAt: account.created_at,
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

function taskFromRow(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    dueDate: row.due_date,
    dueTime: row.due_time,
    priority: row.priority,
    completed: Boolean(row.completed),
    createdAt: row.created_at,
    completedAt: row.completed_at,
    contactEnabled: Boolean(row.contact_enabled),
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    contactAddress: row.contact_address,
    budgetEnabled: Boolean(row.budget_enabled),
    budgetAmount: row.budget_amount,
    updatedAt: row.updated_at,
  };
}

function validateTask(task) {
  if (!task || typeof task !== 'object') {
    return { error: 'Invalid task.' };
  }

  const id = typeof task.id === 'string' ? task.id.trim() : '';
  const title =
    typeof task.title === 'string' ? task.title.trim() : '';
  const description =
    typeof task.description === 'string'
      ? task.description
      : '';
  const dueDate =
    typeof task.dueDate === 'string' ? task.dueDate : '';
  const dueTime =
    task.dueTime === undefined ? DEFAULT_DUE_TIME : task.dueTime;
  const priority = task.priority;
  const contactEnabled =
    task.contactEnabled === undefined ? false : task.contactEnabled;
  const contactPhone =
    task.contactPhone === undefined ? '' : task.contactPhone;
  const contactEmail =
    task.contactEmail === undefined ? '' : task.contactEmail;
  const contactAddress =
    task.contactAddress === undefined ? '' : task.contactAddress;
  const budgetEnabled =
    task.budgetEnabled === undefined ? false : task.budgetEnabled;
  const budgetAmount =
    task.budgetAmount === undefined ? '' : task.budgetAmount;

  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
    return { error: 'Invalid task ID.' };
  }

  if (!title) {
    return { error: 'A task title is required.' };
  }

  if (
    dueDate &&
    !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)
  ) {
    return { error: 'Invalid task due date.' };
  }

  if (!isValidStoredDueTime(dueTime)) {
    return { error: 'Invalid task due time.' };
  }

  if (!['low', 'medium', 'high'].includes(priority)) {
    return { error: 'Invalid task priority.' };
  }

  if (typeof task.completed !== 'boolean') {
    return { error: 'Invalid task completion status.' };
  }

  if (
    typeof contactEnabled !== 'boolean' ||
    typeof budgetEnabled !== 'boolean'
  ) {
    return { error: 'Invalid optional task section.' };
  }

  if (
    typeof contactPhone !== 'string' ||
    typeof contactEmail !== 'string' ||
    typeof contactAddress !== 'string' ||
    typeof budgetAmount !== 'string'
  ) {
    return { error: 'Invalid optional task details.' };
  }

  const normalizedBudgetAmount = budgetAmount.trim();

  if (
    budgetEnabled &&
    normalizedBudgetAmount &&
    !/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(
      normalizedBudgetAmount
    )
  ) {
    return {
      error: 'Budget must be a non-negative USD amount with up to two decimal places.',
    };
  }

  return {
    task: {
      id,
      title,
      description,
      dueDate,
      dueTime,
      priority,
      completed: task.completed,
      contactEnabled,
      contactPhone: contactEnabled ? contactPhone.trim() : '',
      contactEmail: contactEnabled ? contactEmail.trim() : '',
      contactAddress: contactEnabled ? contactAddress.trim() : '',
      budgetEnabled,
      budgetAmount: budgetEnabled ? normalizedBudgetAmount : '',
    },
  };
}

function taskInsertStatement(env, userId, task, createdAt) {
  return env.DB
    .prepare(
      `INSERT OR IGNORE INTO tasks (
        id,
        user_id,
        title,
        description,
        due_date,
        due_time,
        priority,
        completed,
        completed_at,
        contact_enabled,
        contact_phone,
        contact_email,
        contact_address,
        budget_enabled,
        budget_amount,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      task.id,
      userId,
      task.title,
      task.description,
      task.dueDate,
      task.dueTime,
      task.priority,
      task.completed ? 1 : 0,
      task.completed ? createdAt : null,
      task.contactEnabled ? 1 : 0,
      task.contactPhone,
      task.contactEmail,
      task.contactAddress,
      task.budgetEnabled ? 1 : 0,
      task.budgetAmount,
      createdAt,
      createdAt
    );
}

async function getUserTasks(env, userId) {
  const { results } = await env.DB
    .prepare(
      `SELECT
        id,
        title,
        description,
        due_date,
        due_time,
        priority,
        completed,
        completed_at,
        contact_enabled,
        contact_phone,
        contact_email,
        contact_address,
        budget_enabled,
        budget_amount,
        created_at,
        updated_at
       FROM tasks
       WHERE user_id = ?
       ORDER BY created_at, id`
    )
    .bind(userId)
    .all();

  return results.map(taskFromRow);
}

async function synchronizeTasks(request, env) {
  const account = await getAuthenticatedUser(request, env);

  if (!account) {
    const hasSessionCookie = Boolean(
      getCookie(request, 'taskflow_session')
    );
    return jsonResponse(
      { error: 'Sign in to access your tasks.' },
      401,
      hasSessionCookie
        ? {
            'Set-Cookie':
              createExpiredSessionCookie(request),
          }
        : {}
    );
  }

  const payload = await readJson(request);

  if (
    !payload ||
    (payload.legacyTasks !== null &&
      !Array.isArray(payload.legacyTasks)) ||
    !Array.isArray(payload.defaultTasks)
  ) {
    return jsonResponse(
      { error: 'Invalid task synchronization data.' },
      400
    );
  }

  const legacyTasks =
    payload.legacyTasks === null
      ? null
      : payload.legacyTasks.map(validateTask);
  const defaultTasks = payload.defaultTasks.map(validateTask);

  if (
    legacyTasks?.some((result) => result.error) ||
    defaultTasks.some((result) => result.error)
  ) {
    return jsonResponse(
      { error: 'Task synchronization contains invalid tasks.' },
      400
    );
  }

  const createdAt = Date.now();
  const statements = [];

  for (const result of legacyTasks || []) {
    statements.push(
      taskInsertStatement(env, account.id, result.task, createdAt)
    );
  }

  if (legacyTasks === null) {
    for (const result of defaultTasks) {
      const task = result.task;
      statements.push(
        env.DB
          .prepare(
            `INSERT OR IGNORE INTO tasks (
              id,
              user_id,
              title,
              description,
              due_date,
              due_time,
              priority,
              completed,
              completed_at,
              contact_enabled,
              contact_phone,
              contact_email,
              contact_address,
              budget_enabled,
              budget_amount,
              created_at,
              updated_at
            )
            SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            WHERE EXISTS (
              SELECT 1
              FROM users
              WHERE id = ?
                AND tasks_initialized = 0
            )`
          )
          .bind(
            task.id,
            account.id,
            task.title,
            task.description,
            task.dueDate,
            task.dueTime,
            task.priority,
            task.completed ? 1 : 0,
            task.completed ? createdAt : null,
            task.contactEnabled ? 1 : 0,
            task.contactPhone,
            task.contactEmail,
            task.contactAddress,
            task.budgetEnabled ? 1 : 0,
            task.budgetAmount,
            createdAt,
            createdAt,
            account.id
          )
      );
    }
  }

  statements.push(
    env.DB
      .prepare(
        `UPDATE users
         SET tasks_initialized = 1
         WHERE id = ?`
      )
      .bind(account.id)
  );

  await env.DB.batch(statements);

  return jsonResponse({
    tasks: await getUserTasks(env, account.id),
  });
}

async function createTask(request, env) {
  const account = await getAuthenticatedUser(request, env);

  if (!account) {
    return jsonResponse(
      { error: 'Sign in to access your tasks.' },
      401
    );
  }

  const payload = await readJson(request);
  const result = validateTask(payload);

  if (result.error) {
    return jsonResponse({ error: result.error }, 400);
  }

  const task = result.task;
  const now = Date.now();
  const insertResult = await env.DB
    .prepare(
      `INSERT OR IGNORE INTO tasks (
        id,
        user_id,
        title,
        description,
        due_date,
        due_time,
        priority,
        completed,
        completed_at,
        contact_enabled,
        contact_phone,
        contact_email,
        contact_address,
        budget_enabled,
        budget_amount,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      task.id,
      account.id,
      task.title,
      task.description,
      task.dueDate,
      task.dueTime,
      task.priority,
      task.completed ? 1 : 0,
      task.completed ? now : null,
      task.contactEnabled ? 1 : 0,
      task.contactPhone,
      task.contactEmail,
      task.contactAddress,
      task.budgetEnabled ? 1 : 0,
      task.budgetAmount,
      now,
      now
    )
    .run();

  if (!insertResult.meta.changes) {
    return jsonResponse(
      { error: 'A task with that ID already exists.' },
      409
    );
  }

  return jsonResponse(
    {
      task: {
        ...task,
        createdAt: now,
        completedAt: task.completed ? now : null,
        updatedAt: now,
      },
    },
    201
  );
}

async function updateTask(request, env, taskId) {
  const account = await getAuthenticatedUser(request, env);

  if (!account) {
    return jsonResponse(
      { error: 'Sign in to access your tasks.' },
      401
    );
  }

  const payload = await readJson(request);
  const result = validateTask(payload);

  if (result.error) {
    return jsonResponse({ error: result.error }, 400);
  }

  const task = result.task;

  if (task.id !== taskId) {
    return jsonResponse(
      { error: 'Task ID does not match the request.' },
      400
    );
  }

  const updatedAt = Date.now();
  const updateResult = await env.DB
    .prepare(
      `UPDATE tasks
       SET title = ?,
           description = ?,
           due_date = ?,
           due_time = ?,
           priority = ?,
           completed = ?,
           completed_at = CASE
             WHEN ? = 0 THEN NULL
             WHEN completed = 0 THEN ?
             ELSE completed_at
           END,
           contact_enabled = ?,
           contact_phone = ?,
           contact_email = ?,
           contact_address = ?,
           budget_enabled = ?,
           budget_amount = ?,
           updated_at = ?
       WHERE id = ?
         AND user_id = ?`
    )
    .bind(
      task.title,
      task.description,
      task.dueDate,
      task.dueTime,
      task.priority,
      task.completed ? 1 : 0,
      task.completed ? 1 : 0,
      updatedAt,
      task.contactEnabled ? 1 : 0,
      task.contactPhone,
      task.contactEmail,
      task.contactAddress,
      task.budgetEnabled ? 1 : 0,
      task.budgetAmount,
      updatedAt,
      task.id,
      account.id
    )
    .run();

  if (!updateResult.meta.changes) {
    return jsonResponse({ error: 'Task not found.' }, 404);
  }

  const timestampResult = await env.DB
    .prepare(
      `SELECT created_at, completed_at
       FROM tasks
       WHERE id = ?
         AND user_id = ?`
    )
    .bind(task.id, account.id)
    .first();

  if (!timestampResult) {
    return jsonResponse({ error: 'Task not found.' }, 404);
  }

  return jsonResponse({
    task: {
      ...task,
      createdAt: timestampResult.created_at,
      completedAt: timestampResult.completed_at,
      updatedAt,
    },
  });
}

async function deleteTask(request, env, taskId) {
  const account = await getAuthenticatedUser(request, env);

  if (!account) {
    return jsonResponse(
      { error: 'Sign in to access your tasks.' },
      401
    );
  }

  const deleteResult = await env.DB
    .prepare(
      `DELETE FROM tasks
       WHERE id = ?
         AND user_id = ?`
    )
    .bind(taskId, account.id)
    .run();

  if (!deleteResult.meta.changes) {
    return jsonResponse({ error: 'Task not found.' }, 404);
  }

  return jsonResponse({ deleted: true });
}

async function handleTaskRequest(request, env) {
  const url = new URL(request.url);

  if (
    url.pathname === '/api/tasks/sync' &&
    request.method === 'POST'
  ) {
    return synchronizeTasks(request, env);
  }

  if (
    url.pathname === '/api/tasks' &&
    request.method === 'POST'
  ) {
    return createTask(request, env);
  }

  const match = url.pathname.match(
    /^\/api\/tasks\/([a-zA-Z0-9_-]{1,128})$/
  );

  if (match && request.method === 'PUT') {
    return updateTask(request, env, match[1]);
  }

  if (match && request.method === 'DELETE') {
    return deleteTask(request, env, match[1]);
  }

  return jsonResponse(
    { error: 'Task API route not found.' },
    404
  );
}

async function handleApiRequest(request, env) {
  const url = new URL(request.url);

  if (url.pathname.startsWith('/api/tasks')) {
    return handleTaskRequest(request, env);
  }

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
    url.pathname === '/api/account/verify' &&
    request.method === 'POST'
  ) {
    return verifyAccountPassword(request, env);
  }

  if (
    url.pathname === '/api/account' &&
    request.method === 'PUT'
  ) {
    return updateAccount(request, env);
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