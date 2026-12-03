import { useEffect, useRef, useState } from 'react';
import TaskForm from './components/TaskForm.jsx';
import TaskCalendar from './components/TaskCalendar.jsx';
import BudgetWidget from './components/BudgetWidget.jsx';
import TaskList from './components/TaskList.jsx';
import SettingsPanel from './components/SettingsPanel.jsx';
import { signOut } from './services/authStorage.js';
import {
  createTask,
  deleteTask,
  loadTasks,
  updateTask,
} from './services/taskStorage.js';
import {
  getDailyTaskSummary,
  filterTasks,
  getPageCount,
  getPageItems,
} from './utils/taskList.js';

const TASKS_PER_PAGE = 5;
const COLOR_THEMES = ['red', 'teal', 'blue', 'violet'];

const SAMPLE_TASKS = [
  {
    id: 'sample-groceries',
    title: 'Buy groceries',
    description: 'Milk, eggs, bread, and coffee.',
    dueDate: '2026-07-20',
    priority: 'medium',
    completed: false,
  },
  {
    id: 'sample-project-report',
    title: 'Finish project report',
    description: 'Write the summary section and proofread.',
    dueDate: '2026-07-18',
    priority: 'high',
    completed: false,
  },
  {
    id: 'sample-dentist',
    title: 'Call the dentist',
    description: 'Schedule a cleaning appointment.',
    dueDate: '2026-07-25',
    priority: 'low',
    completed: true,
  },
];

function App({ currentUser }) {
  const currentUserId = currentUser.id;
  const [currentUsername, setCurrentUsername] = useState(currentUser.username);
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [editingTask, setEditingTask] = useState(null);
  const [isTaskFormOpen, setIsTaskFormOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [taskView, setTaskView] = useState('all');
  const [isPriorityFilterOpen, setIsPriorityFilterOpen] = useState(false);
  const [requestedPage, setRequestedPage] = useState(1);
  const [message, setMessage] = useState(null);
  const [activeTab, setActiveTab] = useState('tasks');
  const [colorTheme, setColorTheme] = useState(
    () => {
      const savedTheme = window.localStorage.getItem(
        `taskflow-color-theme-${currentUserId}`
      );
      return COLOR_THEMES.includes(savedTheme) ? savedTheme : 'red';
    }
  );
  const [displayedMonth, setDisplayedMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const taskFormDialogRef = useRef(null);
  const messageIdRef = useRef(0);

  useEffect(() => {
    let cancelled = false;

    setIsLoading(true);
    setLoadError('');

    loadTasks(currentUserId, SAMPLE_TASKS)
      .then((loadedTasks) => {
        if (!cancelled) {
          setTasks(loadedTasks);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setLoadError(error.message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentUserId, loadAttempt]);

  useEffect(() => {
    const dialog = taskFormDialogRef.current;

    if (!dialog) {
      return;
    }

    if (isTaskFormOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isTaskFormOpen && dialog.open) {
      dialog.close();
    }
  }, [isTaskFormOpen]);

  useEffect(() => {
    if (!message) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setMessage(null);
    }, 20000);

    return () => window.clearTimeout(timeoutId);
  }, [message]);

  function showMessage(text) {
    if (!text) {
      setMessage(null);
      return;
    }

    messageIdRef.current += 1;
    setMessage({ id: messageIdRef.current, text });
  }

  function handleColorThemeChange(theme) {
    setColorTheme(theme);
    window.localStorage.setItem(`taskflow-color-theme-${currentUserId}`, theme);
  }

  async function handleSave(taskData) {
    try {
      if (editingTask) {
        const savedTask = await updateTask({
          ...editingTask,
          ...taskData,
        });

        setTasks((currentTasks) =>
          currentTasks.map((task) =>
            task.id === savedTask.id ? savedTask : task
          )
        );
        setEditingTask(null);
        showMessage('Task updated successfully.');
      } else {
        const savedTask = await createTask({
          id: crypto.randomUUID(),
          ...taskData,
          completed: false,
        });

        setTasks((currentTasks) => [...currentTasks, savedTask]);
        showMessage('Task created successfully.');
      }

      setIsTaskFormOpen(false);
      return true;
    } catch (error) {
      showMessage(error.message);
      return false;
    }
  }

  function handleEdit(task) {
    setEditingTask(task);
    setMessage(null);
    setIsTaskFormOpen(true);
  }

  function handleAddTask() {
    setEditingTask(null);
    setMessage(null);
    setIsTaskFormOpen(true);
  }

  function handleCancelTaskForm() {
    setIsTaskFormOpen(false);

    if (!editingTask) {
      return;
    }

    setEditingTask(null);
    showMessage('Task editing canceled.');
  }

  async function handleDelete(id) {
    const confirmed = window.confirm(
      'Are you sure you want to permanently delete this task?'
    );

    if (!confirmed) {
      return;
    }

    try {
      await deleteTask(id);
      setTasks((currentTasks) =>
        currentTasks.filter((task) => task.id !== id)
      );
      showMessage('Task deleted successfully.');

      if (editingTask && editingTask.id === id) {
        setEditingTask(null);
      }
    } catch (error) {
      showMessage(error.message);
    }
  }

  async function handleToggleComplete(id) {
    const selectedTask = tasks.find((task) => task.id === id);

    if (!selectedTask) {
      return;
    }

    try {
      const savedTask = await updateTask({
        ...selectedTask,
        completed: !selectedTask.completed,
      });
      setTasks((currentTasks) =>
        currentTasks.map((task) =>
          task.id === savedTask.id ? savedTask : task
        )
      );
      showMessage(
        selectedTask.completed
          ? 'Task returned to the active list.'
          : 'Task marked as completed.'
      );
    } catch (error) {
      showMessage(error.message);
    }
  }

  async function handleSignOut() {
    try {
      await signOut();
      window.location.assign('/login.html');
    } catch {
      showMessage('TaskFlow could not sign out.');
    }
  }

  if (isLoading) {
    return (
      <main className="app">
        <p role="status">Loading your tasks...</p>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="app">
        <p className="error" role="alert">{loadError}</p>
        <button
          type="button"
          onClick={() => setLoadAttempt((attempt) => attempt + 1)}
        >
          Retry loading tasks
        </button>
      </main>
    );
  }

  const today = new Date();
  const todayKey = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-');
  const {
    total: tasksDueToday,
    completed: completedToday,
    remaining: remainingToday,
  } = getDailyTaskSummary(tasks, todayKey);
  const filteredTasks = filterTasks(tasks, {
    view: taskView,
    searchText,
    priorityFilter,
    todayKey,
  });
  const pageCount = getPageCount(filteredTasks.length, TASKS_PER_PAGE);
  const currentPage = Math.min(requestedPage, pageCount);
  const pageTasks = getPageItems(
    filteredTasks,
    currentPage,
    TASKS_PER_PAGE
  );
  const pageStart =
    filteredTasks.length === 0
      ? 0
      : (currentPage - 1) * TASKS_PER_PAGE + 1;
  const pageEnd = Math.min(
    currentPage * TASKS_PER_PAGE,
    filteredTasks.length
  );

  return (
    <main className="app" data-color-theme={colorTheme}>
      <header className="app-header">
        <div className="header-row">
          <div>
            <h1>TaskFlow</h1>
            <p>
              Organize your tasks clearly and keep track of your
              progress.
            </p>
          </div>
          <button type="button" onClick={handleSignOut}>
            Sign out
          </button>
        </div>
        <nav className="app-tabs" aria-label="Main navigation">
          <button
            type="button"
            className={activeTab === 'tasks' ? 'is-selected' : ''}
            aria-current={activeTab === 'tasks' ? 'page' : undefined}
            onClick={() => setActiveTab('tasks')}
          >
            Tasks
          </button>
          <button
            type="button"
            className={activeTab === 'settings' ? 'is-selected' : ''}
            aria-current={activeTab === 'settings' ? 'page' : undefined}
            onClick={() => {
              setIsTaskFormOpen(false);
              setEditingTask(null);
              setActiveTab('settings');
            }}
          >
            Settings
          </button>
        </nav>
      </header>

      {activeTab === 'settings' ? (
        <SettingsPanel
          colorTheme={colorTheme}
          onColorThemeChange={handleColorThemeChange}
          currentUser={{ ...currentUser, username: currentUsername }}
          onAccountUpdated={(account) => setCurrentUsername(account.username)}
        />
      ) : (
        <>
      {message && (
        <div
          key={message.id}
          className="status-message"
          role="status"
          aria-live="polite"
        >
          <span>{message.text}</span>
          <button
            type="button"
            className="status-message-dismiss"
            aria-label="Dismiss status message"
            onClick={() => setMessage(null)}
          >
            &times;
          </button>
        </div>
      )}

      <section
        className="dashboard-summary"
        aria-label="Today's task summary"
      >
        <article className="summary-card">
          <div className="summary-card-main">
            <p
              className="summary-card-value"
              aria-label={`${tasksDueToday} tasks today`}
            >
              {String(tasksDueToday).padStart(2, '0')}
            </p>
            <h2 className="summary-card-label">Tasks today</h2>
            <span className="summary-card-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="m3 6 2 2 3-3m2 2h11m-18 5 2 2 3-3m2 2h11m-18 5 2 2 3-3m2 2h11" />
              </svg>
            </span>
          </div>
          <p className="summary-card-note">
            {remainingToday} left to make things happen
          </p>
        </article>

        <article className="summary-card summary-card-completed">
          <div className="summary-card-main">
            <p
              className="summary-card-value"
              aria-label={`${completedToday} completed tasks today`}
            >
              {String(completedToday).padStart(2, '0')}
            </p>
            <h2 className="summary-card-label">Completed</h2>
            <span className="summary-card-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="m5 12 4 4L19 6" />
              </svg>
            </span>
          </div>
          <p className="summary-card-note">
            You&apos;re making steady progress
          </p>
        </article>

        <article className="summary-card summary-card-action">
          <button
            type="button"
            className="summary-add-task"
            onClick={handleAddTask}
          >
            <span className="summary-card-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M12 5v14m-7-7h14" />
              </svg>
            </span>
            <span>Add Task</span>
          </button>
          <p className="summary-card-note">Add a task to your list</p>
        </article>
      </section>

      <dialog
        ref={taskFormDialogRef}
        className="task-dialog"
        aria-labelledby="task-form-heading"
        onCancel={handleCancelTaskForm}
        onClose={() => setIsTaskFormOpen(false)}
      >
        <TaskForm
          onSubmit={handleSave}
          editingTask={editingTask}
          onCancel={handleCancelTaskForm}
        />
      </dialog>

      <section
        className="task-section"
        aria-labelledby="task-list-heading"
      >
        <div className="task-dashboard-layout">
          <div className="calendar-budget-column">
            <TaskCalendar
              tasks={tasks}
              onTaskClick={handleEdit}
              displayedMonth={displayedMonth}
              onDisplayedMonthChange={setDisplayedMonth}
            />
            <BudgetWidget tasks={tasks} displayedMonth={displayedMonth} />
          </div>

          <div className="task-board">
            <div className="task-board-heading">
              <div className="task-board-title">
                <h2 id="task-list-heading">Your Tasks</h2>
                <span className="task-count">
                  {filteredTasks.length}
                </span>
              </div>
              <button
                type="button"
                className="task-filter-toggle"
                aria-expanded={isPriorityFilterOpen}
                aria-controls="task-priority-filter"
                onClick={() => setIsPriorityFilterOpen((open) => !open)}
              >
                Filter
              </button>
            </div>

            <div className="task-view-tabs" role="group" aria-label="Task views">
              {[
                ['today', 'Today'],
                ['upcoming', 'Upcoming'],
                ['all', 'All tasks'],
                ['completed', 'Completed'],
              ].map(([view, label]) => (
                <button
                  type="button"
                  className={taskView === view ? 'is-selected' : ''}
                  aria-pressed={taskView === view}
                  key={view}
                  onClick={() => {
                    setTaskView(view);
                    setRequestedPage(1);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="task-search">
              <label className="visually-hidden" htmlFor="task-search">
                Search tasks
              </label>
              <input
                id="task-search"
                type="search"
                placeholder="Search tasks"
                value={searchText}
                onChange={(event) => {
                  setSearchText(event.target.value);
                  setRequestedPage(1);
                }}
              />
            </div>

            <div
              className="task-filter-panel"
              id="task-priority-filter"
              hidden={!isPriorityFilterOpen}
            >
              <div className="control-field">
                <label htmlFor="priority-filter">Priority</label>
                <select
                  id="priority-filter"
                  value={priorityFilter}
                  onChange={(event) => {
                    setPriorityFilter(event.target.value);
                    setRequestedPage(1);
                  }}
                >
                  <option value="all">All priorities</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>

            <TaskList
              tasks={pageTasks}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onToggleComplete={handleToggleComplete}
            />

            {filteredTasks.length > 0 && (
              <nav className="task-pagination" aria-label="Task pagination">
                <button
                  type="button"
                  className="task-page-direction"
                  disabled={currentPage === 1}
                  onClick={() =>
                    setRequestedPage((page) => Math.max(1, page - 1))
                  }
                >
                  &lsaquo; Previous
                </button>
                <div className="task-page-numbers">
                  {Array.from({ length: pageCount }, (_, index) => {
                    const page = index + 1;
                    return (
                      <button
                        type="button"
                        className={page === currentPage ? 'is-current' : ''}
                        aria-label={`Page ${page}`}
                        aria-current={
                          page === currentPage ? 'page' : undefined
                        }
                        key={page}
                        onClick={() => setRequestedPage(page)}
                      >
                        {page}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  className="task-page-direction"
                  disabled={currentPage === pageCount}
                  onClick={() =>
                    setRequestedPage((page) =>
                      Math.min(pageCount, page + 1)
                    )
                  }
                >
                  Next &rsaquo;
                </button>
                <p aria-live="polite">
                  Showing {pageStart}–{pageEnd} of {filteredTasks.length} tasks
                </p>
              </nav>
            )}
          </div>
        </div>
      </section>
        </>
      )}
    </main>
  );
}

export default App;