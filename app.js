(() => {
  'use strict';

  const STORAGE_KEYS = {
    TASKS: 'taskflow_tasks_v1',
    THEME: 'taskflow_theme_v1',
    VIEW: 'taskflow_view_v1'
  };

  const STATUS_ORDER = ['todo', 'in-progress', 'done'];
  const STATUS_LABELS = {
    'todo': 'To Do',
    'in-progress': 'In Progress',
    'done': 'Done'
  };

  const PRIORITY_WEIGHT = {
    high: 3,
    medium: 2,
    low: 1
  };

  const PRIORITY_LABELS = {
    high: 'High',
    medium: 'Medium',
    low: 'Low'
  };

  // =========================================================================
  // Date & Utility Helpers
  // =========================================================================

  function getLocalTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function offsetDateISO(offsetDays) {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + offsetDays);
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatDueDate(isoDate) {
    if (!isoDate) return 'No due date';
    const parts = isoDate.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
    const date = new Date(parts[0], parts[1] - 1, parts[2]);
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined
    });
  }

  function getDueState(task) {
    if (!task.dueDate || task.status === 'done') return 'normal';
    const today = getLocalTodayISO();
    if (task.dueDate < today) return 'overdue';
    if (task.dueDate === today) return 'due-today';
    return 'normal';
  }

  function generateId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function createSeedTasks() {
    const now = Date.now();
    return [
      {
        id: generateId(),
        title: 'Finalize Q2 product roadmap presentation',
        description: 'Align milestone dates with engineering leads and attach updated customer discovery metrics.',
        status: 'in-progress',
        priority: 'high',
        dueDate: offsetDateISO(0),
        category: 'Product',
        createdAt: now - 1000 * 60 * 60 * 48
      },
      {
        id: generateId(),
        title: 'Fix mobile navigation drawer overlap',
        description: 'Sticky header overlaps drawer close icon on viewports narrower than 375px.',
        status: 'todo',
        priority: 'high',
        dueDate: offsetDateISO(-1),
        category: 'Engineering',
        createdAt: now - 1000 * 60 * 60 * 36
      },
      {
        id: generateId(),
        title: 'Audit dark mode contrast ratios',
        description: 'Verify WCAG AA contrast compliance across secondary badges, inputs, and disabled controls.',
        status: 'todo',
        priority: 'medium',
        dueDate: offsetDateISO(2),
        category: 'Design',
        createdAt: now - 1000 * 60 * 60 * 24
      },
      {
        id: generateId(),
        title: 'Draft onboarding email sequence',
        description: 'Write welcome, day-3 tips, and workspace checklist templates for new signups.',
        status: 'in-progress',
        priority: 'medium',
        dueDate: offsetDateISO(4),
        category: 'Marketing',
        createdAt: now - 1000 * 60 * 60 * 18
      },
      {
        id: generateId(),
        title: 'Set up automated Lighthouse CI checks',
        description: 'Track performance, accessibility, and SEO budgets on every pull request.',
        status: 'done',
        priority: 'medium',
        dueDate: offsetDateISO(-2),
        category: 'Engineering',
        createdAt: now - 1000 * 60 * 60 * 72
      },
      {
        id: generateId(),
        title: 'Organize team sprint retrospective notes',
        description: 'Summarize action items and assign owners from Friday retro session.',
        status: 'done',
        priority: 'low',
        dueDate: offsetDateISO(-3),
        category: 'Operations',
        createdAt: now - 1000 * 60 * 60 * 96
      },
      {
        id: generateId(),
        title: 'Review quarterly cloud spend report',
        description: 'Identify idle staging instances and right-size database storage tiers.',
        status: 'todo',
        priority: 'low',
        dueDate: offsetDateISO(6),
        category: 'Operations',
        createdAt: now - 1000 * 60 * 60 * 10
      }
    ];
  }

  // =========================================================================
  // Application State
  // =========================================================================

  const state = {
    tasks: [],
    view: 'board',
    theme: 'light',
    filters: {
      search: '',
      status: 'all',
      priority: 'all',
      category: 'all'
    },
    sortBy: 'due-asc',
    draggedTaskId: null,
    lastFocusedBeforeModal: null,
    confirmAction: null
  };

  // =========================================================================
  // DOM References
  // =========================================================================

  const dom = {
    html: document.documentElement,
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    viewBoardBtn: document.getElementById('view-board-btn'),
    viewListBtn: document.getElementById('view-list-btn'),
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    newTaskBtn: document.getElementById('new-task-btn'),

    kpiTotal: document.getElementById('kpi-total'),
    kpiTodo: document.getElementById('kpi-todo'),
    kpiProgress: document.getElementById('kpi-progress'),
    kpiDone: document.getElementById('kpi-done'),
    kpiAttention: document.getElementById('kpi-attention'),
    kpiAttentionSub: document.getElementById('kpi-attention-sub'),
    kpiAttentionCard: document.querySelector('.kpi-card-attention'),
    kpiPercent: document.getElementById('kpi-percent'),
    kpiProgressbar: document.getElementById('kpi-progressbar'),
    kpiProgressFill: document.getElementById('kpi-progress-fill'),
    kpiProgressSub: document.getElementById('kpi-progress-sub'),

    filterStatus: document.getElementById('filter-status'),
    filterPriority: document.getElementById('filter-priority'),
    filterCategory: document.getElementById('filter-category'),
    sortBy: document.getElementById('sort-by'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    resultsCount: document.getElementById('results-count'),
    clearCompletedBtn: document.getElementById('clear-completed-btn'),
    resetDemoBtn: document.getElementById('reset-demo-btn'),

    boardView: document.getElementById('board-view'),
    listView: document.getElementById('list-view'),
    listContainer: document.getElementById('list-container'),
    dropzones: {
      'todo': document.getElementById('col-list-todo'),
      'in-progress': document.getElementById('col-list-in-progress'),
      'done': document.getElementById('col-list-done')
    },
    colCounts: {
      'todo': document.getElementById('col-count-todo'),
      'in-progress': document.getElementById('col-count-in-progress'),
      'done': document.getElementById('col-count-done')
    },

    taskModalBackdrop: document.getElementById('task-modal-backdrop'),
    taskModalTitle: document.getElementById('task-modal-title'),
    taskModalClose: document.getElementById('task-modal-close'),
    taskForm: document.getElementById('task-form'),
    taskIdInput: document.getElementById('task-id'),
    taskTitleInput: document.getElementById('task-title'),
    taskTitleError: document.getElementById('task-title-error'),
    taskDescInput: document.getElementById('task-description'),
    taskStatusInput: document.getElementById('task-status'),
    taskPriorityInput: document.getElementById('task-priority'),
    taskDueDateInput: document.getElementById('task-due-date'),
    taskCategoryInput: document.getElementById('task-category'),
    taskCancelBtn: document.getElementById('task-cancel-btn'),
    taskSubmitBtn: document.getElementById('task-submit-btn'),

    confirmModalBackdrop: document.getElementById('confirm-modal-backdrop'),
    confirmModalTitle: document.getElementById('confirm-modal-title'),
    confirmModalMessage: document.getElementById('confirm-modal-message'),
    confirmModalClose: document.getElementById('confirm-modal-close'),
    confirmCancelBtn: document.getElementById('confirm-cancel-btn'),
    confirmAcceptBtn: document.getElementById('confirm-accept-btn'),

    toastRegion: document.getElementById('toast-region')
  };

  // =========================================================================
  // Persistence
  // =========================================================================

  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.TASKS);
      if (raw === null) {
        const seeded = createSeedTasks();
        saveTasks(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        const seeded = createSeedTasks();
        saveTasks(seeded);
        return seeded;
      }
      return parsed.filter((item) => item && typeof item.id === 'string' && typeof item.title === 'string');
    } catch {
      return createSeedTasks();
    }
  }

  function saveTasks(tasks = state.tasks) {
    try {
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota / privacy mode errors gracefully
    }
  }

  function loadPreferences() {
    try {
      const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
      if (savedTheme === 'dark' || savedTheme === 'light') {
        state.theme = savedTheme;
      } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        state.theme = 'dark';
      }

      const savedView = localStorage.getItem(STORAGE_KEYS.VIEW);
      if (savedView === 'board' || savedView === 'list') {
        state.view = savedView;
      }
    } catch {
      // Defaults remain
    }
  }

  function applyTheme(theme) {
    state.theme = theme;
    dom.html.setAttribute('data-theme', theme);
    dom.themeToggleBtn.setAttribute(
      'aria-label',
      theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
    );
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
    } catch {
      // Ignore storage errors
    }
  }

  function applyView(view) {
    state.view = view;
    const isBoard = view === 'board';

    dom.viewBoardBtn.classList.toggle('active', isBoard);
    dom.viewBoardBtn.setAttribute('aria-pressed', String(isBoard));
    dom.viewListBtn.classList.toggle('active', !isBoard);
    dom.viewListBtn.setAttribute('aria-pressed', String(!isBoard));

    dom.boardView.hidden = !isBoard;
    dom.listView.hidden = isBoard;

    try {
      localStorage.setItem(STORAGE_KEYS.VIEW, view);
    } catch {
      // Ignore storage errors
    }
  }

  // =========================================================================
  // Filtering & Sorting
  // =========================================================================

  function getFilteredAndSortedTasks() {
    const query = state.filters.search.trim().toLowerCase();

    const filtered = state.tasks.filter((task) => {
      if (state.filters.status !== 'all' && task.status !== state.filters.status) {
        return false;
      }
      if (state.filters.priority !== 'all' && task.priority !== state.filters.priority) {
        return false;
      }
      if (state.filters.category !== 'all') {
        const cat = (task.category || '').trim();
        if (cat !== state.filters.category) return false;
      }
      if (query) {
        const haystack = `${task.title} ${task.description || ''} ${task.category || ''}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (state.sortBy) {
        case 'due-asc': {
          const da = a.dueDate || '9999-12-31';
          const db = b.dueDate || '9999-12-31';
          if (da !== db) return da.localeCompare(db);
          return (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
        }
        case 'priority-desc': {
          const diff = (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
          if (diff !== 0) return diff;
          const da = a.dueDate || '9999-12-31';
          const db = b.dueDate || '9999-12-31';
          return da.localeCompare(db);
        }
        case 'newest':
          return (b.createdAt || 0) - (a.createdAt || 0);
        case 'oldest':
          return (a.createdAt || 0) - (b.createdAt || 0);
        default:
          return 0;
      }
    });

    return sorted;
  }

  function hasActiveFilters() {
    return (
      state.filters.search.trim() !== '' ||
      state.filters.status !== 'all' ||
      state.filters.priority !== 'all' ||
      state.filters.category !== 'all'
    );
  }

  // =========================================================================
  // Rendering
  // =========================================================================

  function renderAll() {
    renderCategoryOptions();
    renderKPIs();

    const visibleTasks = getFilteredAndSortedTasks();
    renderToolbarMeta(visibleTasks.length);

    if (state.view === 'board') {
      renderBoard(visibleTasks);
    } else {
      renderList(visibleTasks);
    }
  }

  function renderCategoryOptions() {
    const categories = Array.from(
      new Set(
        state.tasks
          .map((t) => (t.category || '').trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b));

    const previous = state.filters.category;
    dom.filterCategory.innerHTML = '';

    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = 'All Categories';
    dom.filterCategory.appendChild(allOpt);

    categories.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = cat;
      dom.filterCategory.appendChild(opt);
    });

    if (previous !== 'all' && !categories.includes(previous)) {
      state.filters.category = 'all';
    }
    dom.filterCategory.value = state.filters.category;
  }

  function renderKPIs() {
    const total = state.tasks.length;
    let todoCount = 0;
    let progressCount = 0;
    let doneCount = 0;
    let overdueCount = 0;
    let dueTodayCount = 0;

    state.tasks.forEach((task) => {
      if (task.status === 'todo') todoCount += 1;
      else if (task.status === 'in-progress') progressCount += 1;
      else if (task.status === 'done') doneCount += 1;

      const dueState = getDueState(task);
      if (dueState === 'overdue') overdueCount += 1;
      else if (dueState === 'due-today') dueTodayCount += 1;
    });

    const attentionCount = overdueCount + dueTodayCount;
    const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);

    dom.kpiTotal.textContent = String(total);
    dom.kpiTodo.textContent = String(todoCount);
    dom.kpiProgress.textContent = String(progressCount);
    dom.kpiDone.textContent = String(doneCount);
    dom.kpiAttention.textContent = String(attentionCount);

    dom.kpiAttentionCard.classList.toggle('has-overdue', overdueCount > 0);
    if (attentionCount === 0) {
      dom.kpiAttentionSub.textContent = 'All caught up';
    } else {
      const parts = [];
      if (overdueCount > 0) parts.push(`${overdueCount} overdue`);
      if (dueTodayCount > 0) parts.push(`${dueTodayCount} due today`);
      dom.kpiAttentionSub.textContent = parts.join(' · ');
    }

    dom.kpiPercent.textContent = `${percent}%`;
    dom.kpiProgressbar.setAttribute('aria-valuenow', String(percent));
    dom.kpiProgressFill.style.width = `${percent}%`;
    dom.kpiProgressSub.textContent = `${doneCount} of ${total} completed`;

    dom.clearCompletedBtn.disabled = doneCount === 0;
  }

  function renderToolbarMeta(visibleCount) {
    const total = state.tasks.length;
    const active = hasActiveFilters();
    dom.resetFiltersBtn.hidden = !active;
    dom.clearSearchBtn.hidden = state.filters.search.length === 0;

    if (active) {
      dom.resultsCount.textContent = `Showing ${visibleCount} of ${total} ${total === 1 ? 'task' : 'tasks'}`;
    } else {
      dom.resultsCount.textContent = `${total} ${total === 1 ? 'task' : 'tasks'}`;
    }
  }

  function createSvgIcon(pathMarkup, size = 14) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = pathMarkup;
    return svg;
  }

  function createDueChip(task) {
    const dueState = getDueState(task);
    const chip = document.createElement('span');
    chip.className = 'due-chip';
    if (dueState === 'overdue') chip.classList.add('overdue');
    if (dueState === 'due-today') chip.classList.add('due-today');

    chip.appendChild(
      createSvgIcon(
        '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line>',
        13
      )
    );

    const text = document.createElement('span');
    if (!task.dueDate) {
      text.textContent = 'No due date';
    } else if (dueState === 'overdue') {
      text.textContent = `Overdue · ${formatDueDate(task.dueDate)}`;
    } else if (dueState === 'due-today') {
      text.textContent = 'Due today';
    } else {
      text.textContent = formatDueDate(task.dueDate);
    }

    chip.appendChild(text);
    return chip;
  }

  function createQuickCheckBtn(task) {
    const isDone = task.status === 'done';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `quick-check-btn${isDone ? ' checked' : ''}`;
    btn.setAttribute(
      'aria-label',
      isDone ? `Mark "${task.title}" as To Do` : `Mark "${task.title}" as Done`
    );
    btn.setAttribute('aria-pressed', String(isDone));
    btn.title = isDone ? 'Reopen task' : 'Mark as Done';
    btn.appendChild(createSvgIcon('<polyline points="20 6 9 17 4 12"></polyline>', 12));
    btn.addEventListener('click', () => toggleTaskDone(task.id));
    return btn;
  }

  function createActionButtons(task) {
    const wrap = document.createElement('div');
    wrap.className = 'task-card-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'card-icon-btn';
    editBtn.setAttribute('aria-label', `Edit "${task.title}"`);
    editBtn.title = 'Edit task';
    editBtn.appendChild(
      createSvgIcon(
        '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>',
        14
      )
    );
    editBtn.addEventListener('click', () => openEditTaskModal(task.id));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'card-icon-btn delete-btn';
    deleteBtn.setAttribute('aria-label', `Delete "${task.title}"`);
    deleteBtn.title = 'Delete task';
    deleteBtn.appendChild(
      createSvgIcon(
        '<polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>',
        14
      )
    );
    deleteBtn.addEventListener('click', () => deleteTaskWithUndo(task.id));

    wrap.appendChild(editBtn);
    wrap.appendChild(deleteBtn);
    return wrap;
  }

  function renderBoard(tasks) {
    const grouped = {
      'todo': [],
      'in-progress': [],
      'done': []
    };

    tasks.forEach((task) => {
      if (grouped[task.status]) {
        grouped[task.status].push(task);
      } else {
        grouped['todo'].push(task);
      }
    });

    STATUS_ORDER.forEach((status) => {
      const container = dom.dropzones[status];
      const list = grouped[status];
      dom.colCounts[status].textContent = String(list.length);
      container.innerHTML = '';

      if (list.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-column';
        empty.textContent = hasActiveFilters()
          ? 'No matching tasks in this column.'
          : 'No tasks here yet. Drop a card or click + to add.';
        container.appendChild(empty);
        return;
      }

      const fragment = document.createDocumentFragment();
      list.forEach((task) => fragment.appendChild(createBoardCard(task)));
      container.appendChild(fragment);
    });
  }

  function createBoardCard(task) {
    const card = document.createElement('article');
    card.className = `task-card${task.status === 'done' ? ' is-done' : ''}`;
    card.setAttribute('role', 'listitem');
    card.setAttribute('draggable', 'true');
    card.dataset.taskId = task.id;

    card.addEventListener('dragstart', (e) => {
      state.draggedTaskId = task.id;
      card.classList.add('dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', task.id);
      }
    });

    card.addEventListener('dragend', () => {
      state.draggedTaskId = null;
      card.classList.remove('dragging');
      clearDropzoneHighlights();
    });

    // Top badges & edit/delete
    const top = document.createElement('div');
    top.className = 'task-card-top';

    const badges = document.createElement('div');
    badges.className = 'task-badges';

    const priorityBadge = document.createElement('span');
    priorityBadge.className = `badge badge-priority-${task.priority}`;
    priorityBadge.textContent = PRIORITY_LABELS[task.priority] || 'Medium';
    badges.appendChild(priorityBadge);

    if (task.category && task.category.trim()) {
      const catBadge = document.createElement('span');
      catBadge.className = 'badge badge-category';
      catBadge.textContent = task.category.trim();
      badges.appendChild(catBadge);
    }

    top.appendChild(badges);
    top.appendChild(createActionButtons(task));
    card.appendChild(top);

    // Title row with one-click check
    const titleRow = document.createElement('div');
    titleRow.className = 'task-title-row';
    titleRow.appendChild(createQuickCheckBtn(task));

    const title = document.createElement('h3');
    title.className = 'task-title';
    title.textContent = task.title;
    titleRow.appendChild(title);
    card.appendChild(titleRow);

    if (task.description && task.description.trim()) {
      const desc = document.createElement('p');
      desc.className = 'task-desc';
      desc.textContent = task.description.trim();
      card.appendChild(desc);
    }

    // Footer: Due date + accessible Move buttons
    const footer = document.createElement('div');
    footer.className = 'task-card-footer';
    footer.appendChild(createDueChip(task));

    const statusIdx = STATUS_ORDER.indexOf(task.status);
    const moveControls = document.createElement('div');
    moveControls.className = 'move-controls';

    const prevStatus = statusIdx > 0 ? STATUS_ORDER[statusIdx - 1] : null;
    const nextStatus = statusIdx < STATUS_ORDER.length - 1 ? STATUS_ORDER[statusIdx + 1] : null;

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'move-btn';
    prevBtn.disabled = !prevStatus;
    prevBtn.setAttribute(
      'aria-label',
      prevStatus ? `Move "${task.title}" to ${STATUS_LABELS[prevStatus]}` : 'Cannot move earlier'
    );
    prevBtn.title = prevStatus ? `Move to ${STATUS_LABELS[prevStatus]}` : 'First column';
    prevBtn.appendChild(createSvgIcon('<polyline points="15 18 9 12 15 6"></polyline>', 12));
    if (prevStatus) {
      prevBtn.addEventListener('click', () => moveTaskStatus(task.id, prevStatus));
    }

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'move-btn';
    nextBtn.disabled = !nextStatus;
    nextBtn.setAttribute(
      'aria-label',
      nextStatus ? `Move "${task.title}" to ${STATUS_LABELS[nextStatus]}` : 'Cannot move further'
    );
    nextBtn.title = nextStatus ? `Move to ${STATUS_LABELS[nextStatus]}` : 'Last column';
    nextBtn.appendChild(createSvgIcon('<polyline points="9 18 15 12 9 6"></polyline>', 12));
    if (nextStatus) {
      nextBtn.addEventListener('click', () => moveTaskStatus(task.id, nextStatus));
    }

    moveControls.appendChild(prevBtn);
    moveControls.appendChild(nextBtn);
    footer.appendChild(moveControls);

    card.appendChild(footer);
    return card;
  }

  function renderList(tasks) {
    dom.listContainer.innerHTML = '';

    if (tasks.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';

      const iconWrap = document.createElement('div');
      iconWrap.className = 'empty-state-icon';
      iconWrap.appendChild(
        createSvgIcon(
          '<path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>',
          22
        )
      );

      const h3 = document.createElement('h3');
      h3.textContent = hasActiveFilters() ? 'No tasks match your filters' : 'Your workspace is empty';

      const p = document.createElement('p');
      p.textContent = hasActiveFilters()
        ? 'Try clearing a filter or adjusting your search query.'
        : 'Create your first task to start tracking progress.';

      empty.appendChild(iconWrap);
      empty.appendChild(h3);
      empty.appendChild(p);
      dom.listContainer.appendChild(empty);
      return;
    }

    const table = document.createElement('table');
    table.className = 'task-table';

    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    ['Task', 'Status', 'Priority', 'Category', 'Due Date', 'Actions'].forEach((label) => {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = label;
      if (label === 'Actions') th.style.textAlign = 'right';
      headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    tasks.forEach((task) => {
      const tr = document.createElement('tr');
      if (task.status === 'done') tr.classList.add('is-done');

      // Title + Description
      const tdTitle = document.createElement('td');
      const titleCell = document.createElement('div');
      titleCell.className = 'list-title-cell';
      titleCell.appendChild(createQuickCheckBtn(task));

      const titleTextWrap = document.createElement('div');
      const titleP = document.createElement('p');
      titleP.className = 'list-task-title';
      titleP.textContent = task.title;
      titleTextWrap.appendChild(titleP);

      if (task.description && task.description.trim()) {
        const descP = document.createElement('p');
        descP.className = 'list-task-desc';
        descP.textContent = task.description.trim();
        titleTextWrap.appendChild(descP);
      }
      titleCell.appendChild(titleTextWrap);
      tdTitle.appendChild(titleCell);
      tr.appendChild(tdTitle);

      // Inline Status Select
      const tdStatus = document.createElement('td');
      const statusSelect = document.createElement('select');
      statusSelect.className = 'inline-status-select';
      statusSelect.setAttribute('aria-label', `Status for "${task.title}"`);
      STATUS_ORDER.forEach((st) => {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = STATUS_LABELS[st];
        statusSelect.appendChild(opt);
      });
      statusSelect.value = task.status;
      statusSelect.addEventListener('change', (e) => moveTaskStatus(task.id, e.target.value));
      tdStatus.appendChild(statusSelect);
      tr.appendChild(tdStatus);

      // Priority
      const tdPriority = document.createElement('td');
      const pBadge = document.createElement('span');
      pBadge.className = `badge badge-priority-${task.priority}`;
      pBadge.textContent = PRIORITY_LABELS[task.priority] || 'Medium';
      tdPriority.appendChild(pBadge);
      tr.appendChild(tdPriority);

      // Category
      const tdCat = document.createElement('td');
      if (task.category && task.category.trim()) {
        const cBadge = document.createElement('span');
        cBadge.className = 'badge badge-category';
        cBadge.textContent = task.category.trim();
        tdCat.appendChild(cBadge);
      } else {
        const none = document.createElement('span');
        none.style.color = 'var(--text-muted)';
        none.textContent = '—';
        tdCat.appendChild(none);
      }
      tr.appendChild(tdCat);

      // Due Date
      const tdDue = document.createElement('td');
      tdDue.appendChild(createDueChip(task));
      tr.appendChild(tdDue);

      // Actions
      const tdActions = document.createElement('td');
      const actionsWrap = createActionButtons(task);
      actionsWrap.className = 'list-actions-cell';
      tdActions.appendChild(actionsWrap);
      tr.appendChild(tdActions);

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    dom.listContainer.appendChild(table);
  }

  // =========================================================================
  // CRUD Operations
  // =========================================================================

  function createTask(data) {
    const newTask = {
      id: generateId(),
      title: data.title.trim(),
      description: data.description.trim(),
      status: STATUS_ORDER.includes(data.status) ? data.status : 'todo',
      priority: PRIORITY_WEIGHT[data.priority] ? data.priority : 'medium',
      dueDate: data.dueDate || '',
      category: data.category.trim(),
      createdAt: Date.now()
    };

    state.tasks.unshift(newTask);
    saveTasks();
    renderAll();
    showToast(`Task "${newTask.title}" created.`);
  }

  function updateTask(id, data) {
    const idx = state.tasks.findIndex((t) => t.id === id);
    if (idx === -1) return;

    state.tasks[idx] = {
      ...state.tasks[idx],
      title: data.title.trim(),
      description: data.description.trim(),
      status: STATUS_ORDER.includes(data.status) ? data.status : state.tasks[idx].status,
      priority: PRIORITY_WEIGHT[data.priority] ? data.priority : state.tasks[idx].priority,
      dueDate: data.dueDate || '',
      category: data.category.trim(),
      updatedAt: Date.now()
    };

    saveTasks();
    renderAll();
    showToast(`Task "${state.tasks[idx].title}" updated.`);
  }

  function moveTaskStatus(id, nextStatus) {
    if (!STATUS_ORDER.includes(nextStatus)) return;
    const task = state.tasks.find((t) => t.id === id);
    if (!task || task.status === nextStatus) return;

    task.status = nextStatus;
    task.updatedAt = Date.now();
    saveTasks();
    renderAll();
  }

  function toggleTaskDone(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;

    task.status = task.status === 'done' ? 'todo' : 'done';
    task.updatedAt = Date.now();
    saveTasks();
    renderAll();
  }

  function deleteTaskWithUndo(id) {
    const idx = state.tasks.findIndex((t) => t.id === id);
    if (idx === -1) return;

    const [removed] = state.tasks.splice(idx, 1);
    saveTasks();
    renderAll();

    showToast(`Deleted "${removed.title}".`, {
      actionLabel: 'Undo',
      duration: 6000,
      onAction: () => {
        const restoreIdx = Math.min(idx, state.tasks.length);
        state.tasks.splice(restoreIdx, 0, removed);
        saveTasks();
        renderAll();
      }
    });
  }

  function clearCompletedTasks() {
    const completed = state.tasks.filter((t) => t.status === 'done');
    if (completed.length === 0) return;

    openConfirmModal({
      title: 'Clear Completed Tasks',
      message: `Are you sure you want to permanently remove ${completed.length} completed ${completed.length === 1 ? 'task' : 'tasks'}?`,
      confirmLabel: 'Clear Completed',
      onConfirm: () => {
        state.tasks = state.tasks.filter((t) => t.status !== 'done');
        saveTasks();
        renderAll();
        showToast(`Cleared ${completed.length} completed ${completed.length === 1 ? 'task' : 'tasks'}.`);
      }
    });
  }

  function resetDemoData() {
    openConfirmModal({
      title: 'Reset Demo Data',
      message: 'This will replace your current tasks with the default sample tasks and clear active filters. Continue?',
      confirmLabel: 'Reset Data',
      onConfirm: () => {
        state.tasks = createSeedTasks();
        saveTasks();
        resetFilters(false);
        renderAll();
        showToast('Demo tasks restored.');
      }
    });
  }

  // =========================================================================
  // Modals & Toasts (No native alert/confirm/prompt)
  // =========================================================================

  function openNewTaskModal(defaultStatus = 'todo') {
    state.lastFocusedBeforeModal = document.activeElement;
    dom.taskModalTitle.textContent = 'New Task';
    dom.taskSubmitBtn.textContent = 'Create Task';
    dom.taskIdInput.value = '';
    dom.taskForm.reset();
    dom.taskStatusInput.value = STATUS_ORDER.includes(defaultStatus) ? defaultStatus : 'todo';
    dom.taskPriorityInput.value = 'medium';
    clearTitleValidation();

    dom.taskModalBackdrop.hidden = false;
    dom.taskTitleInput.focus();
  }

  function openEditTaskModal(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;

    state.lastFocusedBeforeModal = document.activeElement;
    dom.taskModalTitle.textContent = 'Edit Task';
    dom.taskSubmitBtn.textContent = 'Save Changes';
    dom.taskIdInput.value = task.id;
    dom.taskTitleInput.value = task.title;
    dom.taskDescInput.value = task.description || '';
    dom.taskStatusInput.value = task.status;
    dom.taskPriorityInput.value = task.priority;
    dom.taskDueDateInput.value = task.dueDate || '';
    dom.taskCategoryInput.value = task.category || '';
    clearTitleValidation();

    dom.taskModalBackdrop.hidden = false;
    dom.taskTitleInput.focus();
  }

  function closeTaskModal() {
    dom.taskModalBackdrop.hidden = true;
    clearTitleValidation();
    restoreModalFocus();
  }

  function clearTitleValidation() {
    dom.taskTitleInput.classList.remove('invalid');
    dom.taskTitleError.hidden = true;
  }

  function openConfirmModal({ title, message, confirmLabel, onConfirm }) {
    state.lastFocusedBeforeModal = document.activeElement;
    state.confirmAction = onConfirm;
    dom.confirmModalTitle.textContent = title;
    dom.confirmModalMessage.textContent = message;
    dom.confirmAcceptBtn.textContent = confirmLabel || 'Confirm';
    dom.confirmModalBackdrop.hidden = false;
    dom.confirmAcceptBtn.focus();
  }

  function closeConfirmModal() {
    dom.confirmModalBackdrop.hidden = true;
    state.confirmAction = null;
    restoreModalFocus();
  }

  function restoreModalFocus() {
    const target = state.lastFocusedBeforeModal;
    state.lastFocusedBeforeModal = null;
    if (target && typeof target.focus === 'function' && document.contains(target)) {
      target.focus();
    }
  }

  function showToast(message, options = {}) {
    const { actionLabel, onAction, duration = 3800 } = options;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');

    const msgSpan = document.createElement('span');
    msgSpan.textContent = message;
    toast.appendChild(msgSpan);

    const actions = document.createElement('div');
    actions.className = 'toast-actions';

    let dismissed = false;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      toast.remove();
    };

    if (actionLabel && typeof onAction === 'function') {
      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'toast-undo-btn';
      actionBtn.textContent = actionLabel;
      actionBtn.addEventListener('click', () => {
        onAction();
        dismiss();
      });
      actions.appendChild(actionBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close-btn';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', dismiss);
    actions.appendChild(closeBtn);

    toast.appendChild(actions);
    dom.toastRegion.appendChild(toast);

    window.setTimeout(dismiss, duration);
  }

  // =========================================================================
  // Drag & Drop Helpers
  // =========================================================================

  function clearDropzoneHighlights() {
    Object.values(dom.dropzones).forEach((zone) => {
      zone.classList.remove('drag-over');
    });
  }

  function bindDragAndDrop() {
    Object.entries(dom.dropzones).forEach(([status, zone]) => {
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (e.dataTransfer) {
          e.dataTransfer.dropEffect = 'move';
        }
        zone.classList.add('drag-over');
      });

      zone.addEventListener('dragenter', (e) => {
        e.preventDefault();
        zone.classList.add('drag-over');
      });

      zone.addEventListener('dragleave', (e) => {
        if (!zone.contains(e.relatedTarget)) {
          zone.classList.remove('drag-over');
        }
      });

      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('drag-over');
        const droppedId = (e.dataTransfer && e.dataTransfer.getData('text/plain')) || state.draggedTaskId;
        if (droppedId) {
          moveTaskStatus(droppedId, status);
        }
        state.draggedTaskId = null;
      });
    });
  }

  // =========================================================================
  // Filter Reset
  // =========================================================================

  function resetFilters(shouldRender = true) {
    state.filters.search = '';
    state.filters.status = 'all';
    state.filters.priority = 'all';
    state.filters.category = 'all';

    dom.searchInput.value = '';
    dom.filterStatus.value = 'all';
    dom.filterPriority.value = 'all';
    dom.filterCategory.value = 'all';

    if (shouldRender) {
      renderAll();
    }
  }

  // =========================================================================
  // Event Listeners
  // =========================================================================

  function bindEvents() {
    // Search
    dom.searchInput.addEventListener('input', (e) => {
      state.filters.search = e.target.value;
      renderAll();
    });

    dom.clearSearchBtn.addEventListener('click', () => {
      state.filters.search = '';
      dom.searchInput.value = '';
      dom.searchInput.focus();
      renderAll();
    });

    // View toggle
    dom.viewBoardBtn.addEventListener('click', () => {
      applyView('board');
      renderAll();
    });

    dom.viewListBtn.addEventListener('click', () => {
      applyView('list');
      renderAll();
    });

    // Theme toggle
    dom.themeToggleBtn.addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    // New Task triggers
    dom.newTaskBtn.addEventListener('click', () => openNewTaskModal('todo'));
    document.querySelectorAll('.column-add-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        openNewTaskModal(btn.dataset.addStatus || 'todo');
      });
    });

    // Filter & Sort selects
    dom.filterStatus.addEventListener('change', (e) => {
      state.filters.status = e.target.value;
      renderAll();
    });

    dom.filterPriority.addEventListener('change', (e) => {
      state.filters.priority = e.target.value;
      renderAll();
    });

    dom.filterCategory.addEventListener('change', (e) => {
      state.filters.category = e.target.value;
      renderAll();
    });

    dom.sortBy.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderAll();
    });

    dom.resetFiltersBtn.addEventListener('click', () => resetFilters(true));

    // Bulk / Demo actions
    dom.clearCompletedBtn.addEventListener('click', clearCompletedTasks);
    dom.resetDemoBtn.addEventListener('click', resetDemoData);

    // Task Modal Form
    dom.taskTitleInput.addEventListener('input', () => {
      if (dom.taskTitleInput.value.trim()) {
        clearTitleValidation();
      }
    });

    dom.taskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = dom.taskTitleInput.value.trim();
      if (!title) {
        dom.taskTitleInput.classList.add('invalid');
        dom.taskTitleError.hidden = false;
        dom.taskTitleInput.focus();
        return;
      }

      const payload = {
        title,
        description: dom.taskDescInput.value,
        status: dom.taskStatusInput.value,
        priority: dom.taskPriorityInput.value,
        dueDate: dom.taskDueDateInput.value,
        category: dom.taskCategoryInput.value
      };

      const editingId = dom.taskIdInput.value;
      closeTaskModal();

      if (editingId) {
        updateTask(editingId, payload);
      } else {
        createTask(payload);
      }
    });

    dom.taskModalClose.addEventListener('click', closeTaskModal);
    dom.taskCancelBtn.addEventListener('click', closeTaskModal);
    dom.taskModalBackdrop.addEventListener('click', (e) => {
      if (e.target === dom.taskModalBackdrop) closeTaskModal();
    });

    // Confirm Modal
    dom.confirmModalClose.addEventListener('click', closeConfirmModal);
    dom.confirmCancelBtn.addEventListener('click', closeConfirmModal);
    dom.confirmModalBackdrop.addEventListener('click', (e) => {
      if (e.target === dom.confirmModalBackdrop) closeConfirmModal();
    });
    dom.confirmAcceptBtn.addEventListener('click', () => {
      const action = state.confirmAction;
      closeConfirmModal();
      if (typeof action === 'function') {
        action();
      }
    });

    // Global keyboard escape for modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!dom.confirmModalBackdrop.hidden) {
          closeConfirmModal();
        } else if (!dom.taskModalBackdrop.hidden) {
          closeTaskModal();
        }
      }
    });

    bindDragAndDrop();
  }

  // =========================================================================
  // Initialization
  // =========================================================================

  function init() {
    loadPreferences();
    applyTheme(state.theme);
    applyView(state.view);
    state.tasks = loadTasks();
    bindEvents();
    renderAll();
  }

  init();
})();
