// These keys are only used to migrate existing browser tasks once per user.
function getStorageKey(userId) {
  return `taskflow-tasks-${userId}`;
}

function getMigrationKey(userId) {
  return `taskflow-tasks-migrated-${userId}`;
}

function loadLegacyTasks(userId) {
  const stored = localStorage.getItem(getStorageKey(userId));

  if (stored === null) {
    return null;
  }

  try {
    const tasks = JSON.parse(stored);
    return Array.isArray(tasks) ? tasks : null;
  } catch (error) {
    console.error('Unable to load the saved tasks:', error);
    return null;
  }
}

async function requestTasks(path, method, body) {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error('TaskFlow returned an invalid response.');
  }

  if (!response.ok) {
    throw new Error(
      result.error || 'TaskFlow could not save your tasks.'
    );
  }

  return result;
}

export async function loadTasks(userId, defaultTasks) {
  const migrationKey = getMigrationKey(userId);
  const needsMigration =
    localStorage.getItem(migrationKey) !== 'true';
  const legacyTasks = needsMigration
    ? loadLegacyTasks(userId)
    : null;

  const result = await requestTasks('/api/tasks/sync', 'POST', {
    legacyTasks,
    defaultTasks,
  });

  if (needsMigration) {
    localStorage.setItem(migrationKey, 'true');
  }

  return result.tasks;
}

export async function createTask(task) {
  const result = await requestTasks('/api/tasks', 'POST', task);
  return result.task;
}

export async function updateTask(task) {
  const result = await requestTasks(
    `/api/tasks/${encodeURIComponent(task.id)}`,
    'PUT',
    task
  );
  return result.task;
}

export async function deleteTask(taskId) {
  await requestTasks(
    `/api/tasks/${encodeURIComponent(taskId)}`,
    'DELETE'
  );
}
