import {
  DEFAULT_DUE_TIME,
  formatDueTime,
} from '../utils/taskTime.js';

function formatDueDate(dueDate) {
  if (!dueDate) {
    return 'No due date';
  }

  const [year, month, day] = dueDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return dueDate;
  }

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function TaskItem({ task, onEdit, onDelete, onToggleComplete }) {
  const dueTime = task.dueTime ?? DEFAULT_DUE_TIME;

  return (
    <li className={task.completed ? 'task-item completed' : 'task-item'}>
      <label className="task-completion">
        <input
          type="checkbox"
          checked={task.completed}
          aria-label={
            task.completed
              ? `Mark ${task.title} active`
              : `Mark ${task.title} complete`
          }
          onChange={() => onToggleComplete(task.id)}
        />
      </label>

      <div className="task-info">
        <h3>{task.title}</h3>
        {task.description && <p>{task.description}</p>}
      </div>

      <time
        className="task-due"
        dateTime={
          task.dueDate ? `${task.dueDate}T${dueTime}` : undefined
        }
      >
        {task.dueDate
          ? `${formatDueDate(task.dueDate)} · ${formatDueTime(dueTime)}`
          : formatDueDate(task.dueDate)}
      </time>

      <span
        className={`priority-badge task-row-priority priority-${task.priority}`}
      >
        {task.priority}
      </span>

      <div className="task-actions">
        <button
          className="secondary-button"
          type="button"
          onClick={() => onEdit(task)}
        >
          Edit
        </button>

        <button
          className="delete-button"
          type="button"
          onClick={() => onDelete(task.id)}
        >
          Delete
        </button>
      </div>
    </li>
  );
}

export default TaskItem;
