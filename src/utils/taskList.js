export function filterTasks(
  tasks,
  { view, searchText, priorityFilter, todayKey }
) {
  const normalizedSearch = searchText.trim().toLowerCase();

  return tasks.filter((task) => {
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
