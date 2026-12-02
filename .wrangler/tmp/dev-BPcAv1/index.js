var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker/index.js
var PASSWORD_ITERATIONS = 21e4;
var SESSION_LENGTH_SECONDS = 60 * 60 * 24 * 7;
function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders
    }
  });
}
__name(jsonResponse, "jsonResponse");
async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
__name(readJson, "readJson");
function normalizeUsername(username) {
  return String(username || "").trim().toLowerCase();
}
__name(normalizeUsername, "normalizeUsername");
function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}
__name(normalizeEmail, "normalizeEmail");
function bytesToBase64(bytes) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}
__name(bytesToBase64, "bytesToBase64");
function base64ToBytes(value) {
  return Uint8Array.from(
    atob(value),
    (character) => character.charCodeAt(0)
  );
}
__name(base64ToBytes, "base64ToBytes");
async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const result = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt,
      iterations: PASSWORD_ITERATIONS
    },
    key,
    256
  );
  return bytesToBase64(result);
}
__name(hashPassword, "hashPassword");
async function hashSessionToken(token) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token)
  );
  return bytesToBase64(digest);
}
__name(hashSessionToken, "hashSessionToken");
function valuesMatch(firstValue, secondValue) {
  if (firstValue.length !== secondValue.length) {
    return false;
  }
  let difference = 0;
  for (let index = 0; index < firstValue.length; index += 1) {
    difference |= firstValue.charCodeAt(index) ^ secondValue.charCodeAt(index);
  }
  return difference === 0;
}
__name(valuesMatch, "valuesMatch");
function getCookie(request, cookieName) {
  const cookieHeader = request.headers.get("Cookie") || "";
  const cookies = cookieHeader.split(";");
  for (const cookie of cookies) {
    const separatorPosition = cookie.indexOf("=");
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
__name(getCookie, "getCookie");
function createSessionCookie(request, token) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return [
    `taskflow_session=${encodeURIComponent(token)}`,
    "HttpOnly",
    "SameSite=Strict",
    "Path=/",
    `Max-Age=${SESSION_LENGTH_SECONDS}`
  ].join("; ") + secure;
}
__name(createSessionCookie, "createSessionCookie");
function createExpiredSessionCookie(request) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return [
    "taskflow_session=",
    "HttpOnly",
    "SameSite=Strict",
    "Path=/",
    "Max-Age=0"
  ].join("; ") + secure;
}
__name(createExpiredSessionCookie, "createExpiredSessionCookie");
function validateAccount(account) {
  const username = normalizeUsername(account?.username);
  const email = normalizeEmail(account?.email);
  const firstName = String(account?.firstName || "").trim();
  const lastName = String(account?.lastName || "").trim();
  const phone = String(account?.phone || "").trim();
  const password = String(account?.password || "");
  if (!/^[a-z0-9_-]{3,24}$/.test(username)) {
    return "The username must contain 3 to 24 letters, numbers, underscores, or hyphens.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return "Enter a valid email address.";
  }
  if (!firstName || !lastName) {
    return "Enter your first and last name.";
  }
  if (!phone) {
    return "Enter a phone number.";
  }
  if (password.length < 8) {
    return "The password must contain at least 8 characters.";
  }
  return null;
}
__name(validateAccount, "validateAccount");
async function createAccount(request, env) {
  const account = await readJson(request);
  if (!account) {
    return jsonResponse(
      { error: "Invalid account information." },
      400
    );
  }
  const validationError = validateAccount(account);
  if (validationError) {
    return jsonResponse({ error: validationError }, 400);
  }
  const username = normalizeUsername(account.username);
  const email = normalizeEmail(account.email);
  const existingAccount = await env.DB.prepare(
    `SELECT id
       FROM users
       WHERE username = ? OR email = ?
       LIMIT 1`
  ).bind(username, email).first();
  if (existingAccount) {
    return jsonResponse(
      {
        error: "That username or email is already registered."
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
    await env.DB.prepare(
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
    ).bind(
      userId,
      username,
      account.firstName.trim(),
      account.lastName.trim(),
      email,
      account.phone.trim(),
      passwordHash,
      bytesToBase64(salt),
      createdAt
    ).run();
  } catch {
    return jsonResponse(
      {
        error: "That username or email is already registered."
      },
      409
    );
  }
  return jsonResponse(
    {
      message: "Account created successfully."
    },
    201
  );
}
__name(createAccount, "createAccount");
async function createSession(request, env) {
  const loginInformation = await readJson(request);
  const username = normalizeUsername(
    loginInformation?.username
  );
  const password = String(
    loginInformation?.password || ""
  );
  if (!username || !password) {
    return jsonResponse(
      {
        error: "The username or password is incorrect."
      },
      401
    );
  }
  const account = await env.DB.prepare(
    `SELECT
        id,
        username,
        password_hash,
        password_salt
       FROM users
       WHERE username = ?
       LIMIT 1`
  ).bind(username).first();
  if (!account) {
    return jsonResponse(
      {
        error: "The username or password is incorrect."
      },
      401
    );
  }
  const enteredPasswordHash = await hashPassword(
    password,
    base64ToBytes(account.password_salt)
  );
  if (!valuesMatch(
    enteredPasswordHash,
    account.password_hash
  )) {
    return jsonResponse(
      {
        error: "The username or password is incorrect."
      },
      401
    );
  }
  const sessionToken = `${crypto.randomUUID()}${crypto.randomUUID()}`;
  const sessionTokenHash = await hashSessionToken(sessionToken);
  const createdAt = Date.now();
  const expiresAt = createdAt + SESSION_LENGTH_SECONDS * 1e3;
  await env.DB.prepare(
    `DELETE FROM sessions
       WHERE expires_at <= ?`
  ).bind(createdAt).run();
  await env.DB.prepare(
    `INSERT INTO sessions (
        token_hash,
        user_id,
        created_at,
        expires_at
      )
      VALUES (?, ?, ?, ?)`
  ).bind(
    sessionTokenHash,
    account.id,
    createdAt,
    expiresAt
  ).run();
  return jsonResponse(
    {
      message: "Sign in successful.",
      user: {
        id: account.id,
        username: account.username
      }
    },
    200,
    {
      "Set-Cookie": createSessionCookie(
        request,
        sessionToken
      )
    }
  );
}
__name(createSession, "createSession");
async function getAuthenticatedUser(request, env) {
  const sessionToken = getCookie(
    request,
    "taskflow_session"
  );
  if (!sessionToken) {
    return null;
  }
  const tokenHash = await hashSessionToken(sessionToken);
  return env.DB.prepare(
    `SELECT
        users.id,
        users.username
       FROM sessions
       INNER JOIN users
         ON users.id = sessions.user_id
       WHERE sessions.token_hash = ?
         AND sessions.expires_at > ?
       LIMIT 1`
  ).bind(tokenHash, Date.now()).first();
}
__name(getAuthenticatedUser, "getAuthenticatedUser");
async function getSession(request, env) {
  const sessionToken = getCookie(
    request,
    "taskflow_session"
  );
  const account = await getAuthenticatedUser(request, env);
  if (!account) {
    return jsonResponse(
      { signedIn: false },
      401,
      sessionToken ? {
        "Set-Cookie": createExpiredSessionCookie(request)
      } : {}
    );
  }
  return jsonResponse({
    signedIn: true,
    user: {
      id: account.id,
      username: account.username
    }
  });
}
__name(getSession, "getSession");
async function deleteSession(request, env) {
  const sessionToken = getCookie(
    request,
    "taskflow_session"
  );
  if (sessionToken) {
    const tokenHash = await hashSessionToken(sessionToken);
    await env.DB.prepare(
      `DELETE FROM sessions
         WHERE token_hash = ?`
    ).bind(tokenHash).run();
  }
  return new Response(null, {
    status: 204,
    headers: {
      "Set-Cookie": createExpiredSessionCookie(request),
      "Cache-Control": "no-store"
    }
  });
}
__name(deleteSession, "deleteSession");
function taskFromRow(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    dueDate: row.due_date,
    priority: row.priority,
    completed: Boolean(row.completed),
    contactEnabled: Boolean(row.contact_enabled),
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    contactAddress: row.contact_address,
    budgetEnabled: Boolean(row.budget_enabled),
    budgetAmount: row.budget_amount,
    updatedAt: row.updated_at
  };
}
__name(taskFromRow, "taskFromRow");
function validateTask(task) {
  if (!task || typeof task !== "object") {
    return { error: "Invalid task." };
  }
  const id = typeof task.id === "string" ? task.id.trim() : "";
  const title = typeof task.title === "string" ? task.title.trim() : "";
  const description = typeof task.description === "string" ? task.description : "";
  const dueDate = typeof task.dueDate === "string" ? task.dueDate : "";
  const priority = task.priority;
  const contactEnabled = task.contactEnabled === void 0 ? false : task.contactEnabled;
  const contactPhone = task.contactPhone === void 0 ? "" : task.contactPhone;
  const contactEmail = task.contactEmail === void 0 ? "" : task.contactEmail;
  const contactAddress = task.contactAddress === void 0 ? "" : task.contactAddress;
  const budgetEnabled = task.budgetEnabled === void 0 ? false : task.budgetEnabled;
  const budgetAmount = task.budgetAmount === void 0 ? "" : task.budgetAmount;
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
    return { error: "Invalid task ID." };
  }
  if (!title) {
    return { error: "A task title is required." };
  }
  if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    return { error: "Invalid task due date." };
  }
  if (!["low", "medium", "high"].includes(priority)) {
    return { error: "Invalid task priority." };
  }
  if (typeof task.completed !== "boolean") {
    return { error: "Invalid task completion status." };
  }
  if (typeof contactEnabled !== "boolean" || typeof budgetEnabled !== "boolean") {
    return { error: "Invalid optional task section." };
  }
  if (typeof contactPhone !== "string" || typeof contactEmail !== "string" || typeof contactAddress !== "string" || typeof budgetAmount !== "string") {
    return { error: "Invalid optional task details." };
  }
  const normalizedBudgetAmount = budgetAmount.trim();
  if (budgetEnabled && normalizedBudgetAmount && !/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(
    normalizedBudgetAmount
  )) {
    return {
      error: "Budget must be a non-negative USD amount with up to two decimal places."
    };
  }
  return {
    task: {
      id,
      title,
      description,
      dueDate,
      priority,
      completed: task.completed,
      contactEnabled,
      contactPhone: contactEnabled ? contactPhone.trim() : "",
      contactEmail: contactEnabled ? contactEmail.trim() : "",
      contactAddress: contactEnabled ? contactAddress.trim() : "",
      budgetEnabled,
      budgetAmount: budgetEnabled ? normalizedBudgetAmount : ""
    }
  };
}
__name(validateTask, "validateTask");
function taskInsertStatement(env, userId, task, createdAt) {
  return env.DB.prepare(
    `INSERT OR IGNORE INTO tasks (
        id,
        user_id,
        title,
        description,
        due_date,
        priority,
        completed,
        contact_enabled,
        contact_phone,
        contact_email,
        contact_address,
        budget_enabled,
        budget_amount,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    task.id,
    userId,
    task.title,
    task.description,
    task.dueDate,
    task.priority,
    task.completed ? 1 : 0,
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
__name(taskInsertStatement, "taskInsertStatement");
async function getUserTasks(env, userId) {
  const { results } = await env.DB.prepare(
    `SELECT
        id,
        title,
        description,
        due_date,
        priority,
        completed,
        contact_enabled,
        contact_phone,
        contact_email,
        contact_address,
        budget_enabled,
        budget_amount,
        updated_at
       FROM tasks
       WHERE user_id = ?
       ORDER BY created_at, id`
  ).bind(userId).all();
  return results.map(taskFromRow);
}
__name(getUserTasks, "getUserTasks");
async function synchronizeTasks(request, env) {
  const account = await getAuthenticatedUser(request, env);
  if (!account) {
    const hasSessionCookie = Boolean(
      getCookie(request, "taskflow_session")
    );
    return jsonResponse(
      { error: "Sign in to access your tasks." },
      401,
      hasSessionCookie ? {
        "Set-Cookie": createExpiredSessionCookie(request)
      } : {}
    );
  }
  const payload = await readJson(request);
  if (!payload || payload.legacyTasks !== null && !Array.isArray(payload.legacyTasks) || !Array.isArray(payload.defaultTasks)) {
    return jsonResponse(
      { error: "Invalid task synchronization data." },
      400
    );
  }
  const legacyTasks = payload.legacyTasks === null ? null : payload.legacyTasks.map(validateTask);
  const defaultTasks = payload.defaultTasks.map(validateTask);
  if (legacyTasks?.some((result) => result.error) || defaultTasks.some((result) => result.error)) {
    return jsonResponse(
      { error: "Task synchronization contains invalid tasks." },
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
        env.DB.prepare(
          `INSERT OR IGNORE INTO tasks (
              id,
              user_id,
              title,
              description,
              due_date,
              priority,
              completed,
              contact_enabled,
              contact_phone,
              contact_email,
              contact_address,
              budget_enabled,
              budget_amount,
              created_at,
              updated_at
            )
            SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            WHERE EXISTS (
              SELECT 1
              FROM users
              WHERE id = ?
                AND tasks_initialized = 0
            )`
        ).bind(
          task.id,
          account.id,
          task.title,
          task.description,
          task.dueDate,
          task.priority,
          task.completed ? 1 : 0,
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
    env.DB.prepare(
      `UPDATE users
         SET tasks_initialized = 1
         WHERE id = ?`
    ).bind(account.id)
  );
  await env.DB.batch(statements);
  return jsonResponse({
    tasks: await getUserTasks(env, account.id)
  });
}
__name(synchronizeTasks, "synchronizeTasks");
async function createTask(request, env) {
  const account = await getAuthenticatedUser(request, env);
  if (!account) {
    return jsonResponse(
      { error: "Sign in to access your tasks." },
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
  const insertResult = await env.DB.prepare(
    `INSERT OR IGNORE INTO tasks (
        id,
        user_id,
        title,
        description,
        due_date,
        priority,
        completed,
        contact_enabled,
        contact_phone,
        contact_email,
        contact_address,
        budget_enabled,
        budget_amount,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    task.id,
    account.id,
    task.title,
    task.description,
    task.dueDate,
    task.priority,
    task.completed ? 1 : 0,
    task.contactEnabled ? 1 : 0,
    task.contactPhone,
    task.contactEmail,
    task.contactAddress,
    task.budgetEnabled ? 1 : 0,
    task.budgetAmount,
    now,
    now
  ).run();
  if (!insertResult.meta.changes) {
    return jsonResponse(
      { error: "A task with that ID already exists." },
      409
    );
  }
  return jsonResponse(
    { task: { ...task, updatedAt: now } },
    201
  );
}
__name(createTask, "createTask");
async function updateTask(request, env, taskId) {
  const account = await getAuthenticatedUser(request, env);
  if (!account) {
    return jsonResponse(
      { error: "Sign in to access your tasks." },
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
      { error: "Task ID does not match the request." },
      400
    );
  }
  const updatedAt = Date.now();
  const updateResult = await env.DB.prepare(
    `UPDATE tasks
       SET title = ?,
           description = ?,
           due_date = ?,
           priority = ?,
           completed = ?,
           contact_enabled = ?,
           contact_phone = ?,
           contact_email = ?,
           contact_address = ?,
           budget_enabled = ?,
           budget_amount = ?,
           updated_at = ?
       WHERE id = ?
         AND user_id = ?`
  ).bind(
    task.title,
    task.description,
    task.dueDate,
    task.priority,
    task.completed ? 1 : 0,
    task.contactEnabled ? 1 : 0,
    task.contactPhone,
    task.contactEmail,
    task.contactAddress,
    task.budgetEnabled ? 1 : 0,
    task.budgetAmount,
    updatedAt,
    task.id,
    account.id
  ).run();
  if (!updateResult.meta.changes) {
    return jsonResponse({ error: "Task not found." }, 404);
  }
  return jsonResponse({
    task: { ...task, updatedAt }
  });
}
__name(updateTask, "updateTask");
async function deleteTask(request, env, taskId) {
  const account = await getAuthenticatedUser(request, env);
  if (!account) {
    return jsonResponse(
      { error: "Sign in to access your tasks." },
      401
    );
  }
  const deleteResult = await env.DB.prepare(
    `DELETE FROM tasks
       WHERE id = ?
         AND user_id = ?`
  ).bind(taskId, account.id).run();
  if (!deleteResult.meta.changes) {
    return jsonResponse({ error: "Task not found." }, 404);
  }
  return jsonResponse({ deleted: true });
}
__name(deleteTask, "deleteTask");
async function handleTaskRequest(request, env) {
  const url = new URL(request.url);
  if (url.pathname === "/api/tasks/sync" && request.method === "POST") {
    return synchronizeTasks(request, env);
  }
  if (url.pathname === "/api/tasks" && request.method === "POST") {
    return createTask(request, env);
  }
  const match = url.pathname.match(
    /^\/api\/tasks\/([a-zA-Z0-9_-]{1,128})$/
  );
  if (match && request.method === "PUT") {
    return updateTask(request, env, match[1]);
  }
  if (match && request.method === "DELETE") {
    return deleteTask(request, env, match[1]);
  }
  return jsonResponse(
    { error: "Task API route not found." },
    404
  );
}
__name(handleTaskRequest, "handleTaskRequest");
async function handleApiRequest(request, env) {
  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/tasks")) {
    return handleTaskRequest(request, env);
  }
  if (url.pathname === "/api/accounts" && request.method === "POST") {
    return createAccount(request, env);
  }
  if (url.pathname === "/api/sessions" && request.method === "POST") {
    return createSession(request, env);
  }
  if (url.pathname === "/api/session" && request.method === "GET") {
    return getSession(request, env);
  }
  if (url.pathname === "/api/session" && request.method === "DELETE") {
    return deleteSession(request, env);
  }
  return jsonResponse(
    { error: "API route not found." },
    404
  );
}
__name(handleApiRequest, "handleApiRequest");
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith("/api/")) {
        return await handleApiRequest(request, env);
      }
      return env.ASSETS.fetch(request);
    } catch (error) {
      console.error("TaskFlow Worker error:", error);
      return jsonResponse(
        {
          error: "TaskFlow could not complete the request."
        },
        500
      );
    }
  }
};

// node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-n5F0bM/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-n5F0bM/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
