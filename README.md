# TaskFlow — Task Manager

A clean, responsive productivity dashboard and task manager built with **HTML**, **CSS**, and **Vanilla JavaScript**. Designed with a dual Kanban Board & List view, live filtering/sorting, drag-and-drop workflow, dark/light themes, and persistent `localStorage` storage.

**Live Demo:** [https://abhixsin.github.io/task-manager/](https://abhixsin.github.io/task-manager/)

## Features

- **Productivity Dashboard & KPIs**
  - Real-time summary cards for **Total Tasks**, **To Do**, **In Progress**, **Completed**, and **Overdue / Due Today** tasks.
  - Visual completion progress bar with percentage and completed task counts.
- **Dual View Modes**
  - **Kanban Board View:** Three-column workflow (**To Do**, **In Progress**, **Done**) with HTML5 drag-and-drop plus accessible `<` / `>` move buttons for keyboard and mobile users.
  - **List View:** Structured table on desktop that adapts into compact cards on mobile, complete with inline status dropdowns.
- **Full CRUD & Quick Actions**
  - Create and edit tasks via an accessible modal dialog (Title, Description, Status, Priority, Due Date, Category/Tag).
  - One-click task completion toggle directly from any card or row.
  - Instant delete with a non-blocking **Undo** toast notification.
  - Custom confirmation dialogs for **Clear Completed** and **Reset Demo Data** (no native browser `alert`/`confirm`/`prompt` popups).
- **Live Search, Filtering & Sorting**
  - Search across titles, descriptions, and categories in real time.
  - Filter by **Status**, **Priority**, and dynamically populated **Category** tags.
  - Sort by **Due Date (Soonest)**, **Priority (High to Low)**, **Newest First**, or **Oldest First**.
- **Theme & Persistence**
  - Light and Dark mode toggle (automatically respects system preference on first visit).
  - Tasks, view mode, and theme preference persist automatically in `localStorage`.
  - Pre-seeded with realistic sample tasks on first visit.

## Tech Stack

- **HTML5** — Semantic markup and ARIA attributes for accessibility
- **CSS3** — CSS custom properties for theming, CSS Grid, Flexbox, and responsive breakpoints
- **Vanilla JavaScript (ES6+)** — Modular state management, DOM rendering, HTML5 Drag & Drop API, and `localStorage` persistence

## Project Structure

```text
task-manager/
├── index.html   # App layout, KPI bar, views, and modal dialogs
├── styles.css   # Light/dark theme tokens, board/list styles, responsive rules
├── app.js       # State management, CRUD, filtering, sorting, drag & drop
└── README.md    # Documentation
```

## Running Locally

Because the app uses strictly relative paths and zero build tools or external dependencies, you can open `index.html` directly in your browser or serve the folder with any static server:

```bash
# Using Python
python -m http.server 8080

# Or using Node.js
npx serve .
```

Then visit `http://localhost:8080`.
