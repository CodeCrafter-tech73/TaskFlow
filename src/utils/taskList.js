const PRIORITY_ORDER = {
  high: 3,
  medium: 2,
  low: 1,
};

function getDueDateTime(task) {
  return `${task.dueDate || ''}T${task.dueTime || '00:00'}`;
}

function compareUpcomingTasks(firstTask, secondTask) {
  const dueDateTimeOrder = getDueDateTime(firstTask).localeCompare(
    getDueDateTime(secondTask)
  );

  if (dueDateTimeOrder !== 0) {
    return dueDateTimeOrder;
  }

  const priorityOrder =
    (PRIORITY_ORDER[secondTask.priority] || 0) -
    (PRIORITY_ORDER[firstTask.priority] || 0);

  return (
    priorityOrder ||
    String(firstTask.id).localeCompare(String(secondTask.id))
  );
}

function getTimestamp(task, field, fallbackField) {
  const value = Number(
    task[field] ?? task[fallbackField] ?? task.createdAt ?? 0
  );
  return Number.isFinite(value) ? value : 0;
}

function compareNewestFirst(firstTask, secondTask, field, fallbackField) {
  const timestampOrder =
    getTimestamp(secondTask, field, fallbackField) -
    getTimestamp(firstTask, field, fallbackField);

  return (
    timestampOrder ||
    String(firstTask.id).localeCompare(String(secondTask.id))
  );
}

export function filterTasks(
  tasks,
  { view, searchText, priorityFilter, todayKey }
) {
  const normalizedSearch = searchText.trim().toLowerCase();

  const filteredTasks = tasks.filter((task) => {
    const matchesView =
      view === 'today'
        ? !task.completed && task.dueDate === todayKey
        : view === 'upcoming'
          ? !task.completed && task.dueDate > todayKey
          : view === 'completed'
            ? task.completed
            : true;
    const matchesPriority =
      priorityFilter === 'all' || task.priority === priorityFilter;
    const matchesSearch =
      task.title.toLowerCase().includes(normalizedSearch) ||
      (task.description || '').toLowerCase().includes(normalizedSearch);

    return matchesView && matchesPriority && matchesSearch;
  });

  if (view === 'upcoming') {
    return filteredTasks.sort(compareUpcomingTasks);
  }

  if (view === 'all') {
    return filteredTasks.sort((firstTask, secondTask) =>
      compareNewestFirst(firstTask, secondTask, 'createdAt', 'updatedAt')
    );
  }

  if (view === 'completed') {
    return filteredTasks.sort((firstTask, secondTask) =>
      compareNewestFirst(
        firstTask,
        secondTask,
        'completedAt',
        'updatedAt'
      )
    );
  }

  return filteredTasks;
}

export function getPageCount(itemCount, pageSize) {
  return Math.max(1, Math.ceil(itemCount / pageSize));
}

export function getPageItems(items, page, pageSize) {
  const startIndex = (page - 1) * pageSize;
  return items.slice(startIndex, startIndex + pageSize);
}

export function getDailyTaskSummary(tasks, todayKey) {
  const tasksDueToday = tasks.filter((task) => task.dueDate === todayKey);
  const completed = tasksDueToday.filter((task) => task.completed).length;

  return {
    total: tasksDueToday.length,
    completed,
    remaining: tasksDueToday.length - completed,
  };
}
