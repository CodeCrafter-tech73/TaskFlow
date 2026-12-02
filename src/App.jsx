import { useEffect, useRef, useState } from 'react';
import TaskForm from './components/TaskForm.jsx';
import TaskCalendar from './components/TaskCalendar.jsx';
import BudgetWidget from './components/BudgetWidget.jsx';
import TaskList from './components/TaskList.jsx';
import { signOut } from './services/authStorage.js';
import {
  createTask,
  deleteTask,
  loadTasks,
  updateTask,
} from './services/taskStorage.js';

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
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [editingTask, setEditingTask] = useState(null);
  const [isTaskFormOpen, setIsTaskFormOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [message, setMessage] = useState('');
  const [displayedMonth, setDisplayedMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const taskFormDialogRef = useRef(null);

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

  function showMessage(text) {
    setMessage(text);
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
    setMessage('');
    setIsTaskFormOpen(true);
  }

  function handleAddTask() {
    setEditingTask(null);
    setMessage('');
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

  async function handleRemoveFromCalendar(id) {
    const task = tasks.find((currentTask) => currentTask.id === id);

    if (!task) {
      return;
    }

    try {
      const savedTask = await updateTask({
        ...task,
        dueDate: '',
      });
      setTasks((currentTasks) =>
        currentTasks.map((currentTask) =>
          currentTask.id === savedTask.id ? savedTask : currentTask
        )
      );
      showMessage('Task removed from the calendar.');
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

  const normalizedSearch = searchText.trim().toLowerCase();

  // Search and filters help users find specific tasks.
  const visibleTasks = tasks.filter((task) => {
    const taskTitle = task.title.toLowerCase();
    const taskDescription = (task.description || '').toLowerCase();

    const matchesSearch =
      taskTitle.includes(normalizedSearch) ||
      taskDescription.includes(normalizedSearch);

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && !task.completed) ||
      (statusFilter === 'completed' && task.completed);

    const matchesPriority =
      priorityFilter === 'all' ||
      task.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesPriority;
  });

  return (
    <main className="app">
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
      </header>

      {message && (
        <p
          className="status-message"
          role="status"
          aria-live="polite"
        >
          {message}
        </p>
      )}

      <button type="button" onClick={handleAddTask}>
        Add Task
      </button>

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
        <div className="task-heading-row">
          <h2 id="task-list-heading">Your Tasks</h2>

          <span className="task-count">
            {visibleTasks.length} shown
          </span>
        </div>

        <div className="calendar-budget-layout">
          <TaskCalendar
            tasks={tasks}
            onRemoveTask={handleRemoveFromCalendar}
            displayedMonth={displayedMonth}
            onDisplayedMonthChange={setDisplayedMonth}
          />
          <BudgetWidget tasks={tasks} displayedMonth={displayedMonth} />
        </div>

        <div className="task-controls">
          <div className="control-field search-field">
            <label htmlFor="task-search">
              Search tasks
            </label>

            <input
              id="task-search"
              type="search"
              placeholder="Search by title or description"
              value={searchText}
              onChange={(event) =>
                setSearchText(event.target.value)
              }
            />
          </div>

          <div className="control-field">
            <label htmlFor="status-filter">Status</label>

            <select
              id="status-filter"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
            >
              <option value="all">All tasks</option>
              <option value="active">Active tasks</option>
              <option value="completed">
                Completed tasks
              </option>
            </select>
          </div>

          <div className="control-field">
            <label htmlFor="priority-filter">
              Priority
            </label>

            <select
              id="priority-filter"
              value={priorityFilter}
              onChange={(event) =>
                setPriorityFilter(event.target.value)
              }
            >
              <option value="all">All priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        <TaskList
          tasks={visibleTasks}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onToggleComplete={handleToggleComplete}
        />
      </section>
    </main>
  );
}

export default App;