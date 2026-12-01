# TaskFlow

TaskFlow is a React application built with Vite. The Cloudflare Worker serves the app and provides account and session APIs backed by a D1 database. Tasks are stored in the browser with `localStorage`.

## Installation

```bash
cd TaskFlow
npm install
```

## npm Commands

| Command | Description |
| --- | --- |
| `npm.cmd run dev` | Build the app and start the local Worker, assets, and D1 database |
| `npm run build` | Build the app for production |
| `npm run preview` | Preview the production build locally |

## Current Features

- Create a new task (title, description, due date, priority)
- Display all tasks
- Edit an existing task
- Delete a task (with confirmation)
- Mark a task complete or incomplete
- Persist tasks in `localStorage`
- Load saved tasks on startup
- Create an account and sign in through the Worker API
- Validate that a title is required
- Empty-state message when no tasks exist
- Sample tasks on first visit

## Folder Structure

```
csc400-task-flow-base-code-wiktor/
├── index.html
├── package.json
├── vite.config.js
├── README.md
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── styles.css
    ├── components/
    │   ├── TaskForm.jsx
    │   ├── TaskList.jsx
    │   └── TaskItem.jsx
    └── services/
        └── taskStorage.js
```

## Ideas for Future Enhancements

- Filter tasks by status (all / active / completed)
- Sort by due date or priority
- Search tasks by title
- Add categories or tags
- Due-date reminders
- Export / import tasks as JSON
- Connect to a backend API for multi-device sync
