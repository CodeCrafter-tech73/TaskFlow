# Prerequisites 
## Need to install these first before cloning the repository
1. Visual Studio Code
2. Install these in Visual Studio Code
- Git
  ```bash
  https://git-scm.com/book/en/v2/Getting-Started-Installing-Git
  ```
- NVM
  ```bash
      For macOS or Linux: https://github.com/nvm-sh/nvm
      For Windows: https://github.com/nvm-windows/nvm
  ```
- Node.js 22.12 or newer

  ## Windows
  ```bash
  ### For Node.js 22.12.0 specifically
    nvm install 22.12.0
    nvm use 22.12.0
  ### Or for the newest LTS release
    nvm install lts
    nvm use lts
    ```
  ## macOS ir Linux
  ```bash
  ### For Node.js 22.12.0 specifically
    nvm install 22.12.0
  ### Or for the newest LTS release (v26)
    nvm install --lts
    ```

# OVERVIEW
## TaskFlow

TaskFlow is a React application built with Vite. The Cloudflare Worker serves the app and provides account, session, and task APIs backed by a D1 database. Tasks are stored per account in D1 so they can be accessed across devices. Existing browser-stored tasks for the signed-in account are merged into D1 the first time that browser syncs.

`npm run dev` uses Wrangler's local D1 database and applies pending migrations locally before starting the development server. Data in that local database is not shared with the deployed app or other computers. Tasks created in local development are not automatically transferred to the remote database.

```bash
npm run dev
```

For cross-device sync, build the app, apply migrations to the remote D1 database, and deploy the Worker:

```bash
npm run build
npx wrangler d1 migrations apply taskflow-db --remote
npx wrangler deploy
```
## Update: 12/9/26 
.wrangler/tmp folder is now hidden for security purposes.

## Installation

Open the terminal in Visual Studio code and type these lines one at a time
```bash
git clone https://github.com/CodeCrafter-tech73/TaskFlow.git
cd TaskFlow
npm install
npm run dev
```
If you find scripts that are blocked during npm install use
```bash
npm install-scripts approve <insert script name here>
```
and then rerun 
```bash
npm install
```

## npm Commands

| Command | Description |
| --- | --- |
| `npm.cmd run dev` | Build the app and start the local Worker, assets, and D1 database |
| `npm run build` | Build the app for production |
| `npm run preview` | Preview the production build locally |
| `npx wrangler d1 migrations apply taskflow-db --local` | Apply pending migrations to the local D1 database |
| `npx wrangler d1 migrations apply taskflow-db --remote` | Apply pending migrations to the deployed D1 database |
| `npx wrangler deploy` | Deploy the Worker and built app assets |

## Current Features

- Create a new task (title, description, due date, 12-hour time, priority)
- See each saved due time beside its due date
- Add optional contact details and USD budget information to tasks
- View date-based budget totals and weekly/monthly breakdowns in the yearly overview
- See today's task, completion, and remaining counts at a glance
- Browse tasks by Today, Upcoming, All Tasks, or Completed
- Sort Upcoming by the nearest due date and time, All Tasks by newest creation time, and Completed by newest completion time
- Search tasks, filter by priority, and paginate through results
- Edit a task from the task list or by clicking its calendar entry
- Delete a task (with confirmation)
- Mark a task complete or incomplete
- User Account and Login System
- Persist tasks in D1, scoped to the signed-in account
- Merge existing browser-stored tasks into D1 on first sync
- Load account tasks from D1 on startup across devices
- Create an account and sign in through the Worker API
- Customize and save an account-specific workspace accent color
- Reveal account details after password confirmation and edit profile information with password verification
- Validate that title, due date, and budget (if selected) is required
- Empty-state message when no tasks exist
- Sample tasks when account first created
- Interactive Calendar Widget that displays the users tasks.

## Folder Structure

```
TaskFlow/
├── index.html
├── package.json
├── vite.config.js
├── README.md
├── migrations/
│   ├── 0001_accounts.sql
│   ├── 0002_tasks.sql
│   ├── 0003_task_contact_budget.sql
│   ├── 0004_task_due_time.sql
│   └── 0005_task_completed_at.sql
├── worker/
│   └── index.js
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── styles.css
    ├── components/
    │   ├── BudgetWidget.jsx
    │   ├── Login.jsx
    │   ├── SettingsPanel.jsx
    │   ├── TaskCalendar.jsx
    │   ├── TaskForm.jsx
    │   ├── TaskItem.jsx
    │   └── TaskList.jsx
    ├── utils/
    │   ├── budgetCalculations.js
    │   ├── taskList.js
    │   └── taskTime.js
    └── services/
        ├── authStorage.js
        └── taskStorage.js
```
## Limitations 

- Backend API not implemented so remote server won't connect for other users except for the owner. 
- If not server owner, users can only save data locally on device. Must push updates to main branch for the data to be stored and accessed on different device.
- Parts of the site appearance does not meet WCAG color contrast guidelines which makes it harder to read for users with visual disabilities.
- Site appearance themes are inconsistent colors for the focus highlights. 
- Calendar widget only displays 3 tasks on one day. 
- Can only filter tasks by priority. 

## Ideas for Future Enhancements

- Sort filter by due date
- Add tags for tasks
- Add images to Tasks
- Modify budget to have a breakdown of the user's spending habits/what the user spends on.
- Connect to a backend API for multi-device sync
- Calendar sync with Google Calendar
- More customization/application themes 
