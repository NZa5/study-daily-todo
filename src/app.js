import { TaskStore } from './task-store.js';

const THEME_STORAGE_KEY = 'study-daily-todo.theme';
const store = new TaskStore(window.localStorage);
const form = document.querySelector('#task-form');
const titleInput = document.querySelector('#task-title');
const categoryInput = document.querySelector('#task-category');
const priorityInput = document.querySelector('#task-priority');
const dueDateInput = document.querySelector('#task-due-date');
const searchInput = document.querySelector('#task-search');
const message = document.querySelector('#form-message');
const filterList = document.querySelector('.filter-list');
const taskList = document.querySelector('#task-list');
const totalStat = document.querySelector('#stat-total');
const activeStat = document.querySelector('#stat-active');
const completedStat = document.querySelector('#stat-completed');
const rateStat = document.querySelector('#stat-rate');
const themeToggle = document.querySelector('#theme-toggle');
const themeLabel = themeToggle.querySelector('.theme-label');

let currentFilter = 'all';

function createIcon(iconName) {
  const icon = document.createElement('span');
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = iconName;
  return icon;
}

function showMessage(text = '', markTitleInvalid = Boolean(text)) {
  message.textContent = text;
  titleInput.setAttribute('aria-invalid', String(markTitleInvalid));
}

function readTheme() {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  themeToggle.setAttribute('aria-pressed', String(isDark));
  themeToggle.setAttribute('aria-label', isDark ? '切换到浅色模式' : '切换到深色模式');
  themeLabel.textContent = isDark ? '浅色模式' : '深色模式';
}

function renderFilters() {
  filterList.querySelectorAll('button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.filter === currentFilter));
  });
}

function renderStats() {
  const stats = store.getStats();
  totalStat.textContent = stats.total;
  activeStat.textContent = stats.active;
  completedStat.textContent = stats.completed;
  rateStat.textContent = `${stats.completionRate}%`;
}

function todayString() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function isTaskOverdue(task, currentDate = todayString()) {
  return !task.completed && Boolean(task.dueDate) && task.dueDate < currentDate;
}

function renderTasks() {
  const tasks = store.getTasks(currentFilter, searchInput.value);

  if (tasks.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = store.getStats().total === 0
      ? '暂无任务，先添加一条吧。'
      : '没有找到符合条件的任务';
    taskList.replaceChildren(empty);
    return;
  }

  const items = tasks.map((task) => {
    const item = document.createElement('li');
    item.className = `task-item${task.completed ? ' is-completed' : ''}`;

    const toggle = document.createElement('button');
    toggle.className = 'task-toggle';
    toggle.type = 'button';
    toggle.setAttribute('aria-label', task.completed ? `恢复任务：${task.title}` : `完成任务：${task.title}`);
    toggle.append(createIcon(task.completed ? '✓' : '○'));
    toggle.addEventListener('click', () => {
      runTaskAction(() => store.toggleTask(task.id));
    });

    const details = document.createElement('div');
    details.className = 'task-details';

    const title = document.createElement('span');
    title.className = 'task-title';
    title.textContent = task.title;

    const metadata = document.createElement('div');
    metadata.className = 'task-meta';

    const category = document.createElement('span');
    category.className = `category-badge category-${task.category}`;
    category.textContent = task.category === 'study' ? '学习' : '日常';

    const priority = document.createElement('span');
    priority.className = `priority-badge priority-${task.priority}`;
    priority.textContent = `${{ low: '低', medium: '中', high: '高' }[task.priority]}优先级`;

    metadata.append(category, priority);

    if (task.dueDate) {
      const dueDate = document.createElement('span');
      dueDate.className = 'due-date';
      dueDate.textContent = `截止：${task.dueDate}`;
      metadata.append(dueDate);
    }

    if (isTaskOverdue(task)) {
      const overdue = document.createElement('span');
      overdue.className = 'overdue-badge';
      overdue.textContent = '已逾期';
      metadata.append(overdue);
    }

    details.append(title, metadata);

    const remove = document.createElement('button');
    remove.className = 'task-delete';
    remove.type = 'button';
    remove.setAttribute('aria-label', `删除任务：${task.title}`);
    remove.append(createIcon('×'));
    remove.addEventListener('click', () => {
      if (window.confirm(`确定删除“${task.title}”吗？`)) {
        runTaskAction(() => store.deleteTask(task.id));
      }
    });

    item.append(toggle, details, remove);
    return item;
  });

  taskList.replaceChildren(...items);
}

function render() {
  renderFilters();
  renderStats();
  renderTasks();
}

function runTaskAction(action) {
  try {
    action();
    showMessage();
    render();
  } catch (error) {
    showMessage(error.message);
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();

  try {
    store.addTask({
      title: titleInput.value,
      category: categoryInput.value,
      priority: priorityInput.value,
      dueDate: dueDateInput.value
    });
    form.reset();
    currentFilter = 'all';
    showMessage();
    render();
  } catch (error) {
    showMessage(error.message);
  }
});

filterList.addEventListener('click', (event) => {
  const nextFilter = event.target.closest('button')?.dataset.filter;

  if (!nextFilter) {
    return;
  }

  currentFilter = nextFilter;
  render();
});

searchInput.addEventListener('input', render);

themeToggle.addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(nextTheme);

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    showMessage();
  } catch {
    showMessage('主题已切换，但浏览器没有保存偏好。', false);
  }
});

applyTheme(readTheme());
render();
