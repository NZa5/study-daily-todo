import { TaskStore } from './task-store.js';

const store = new TaskStore(window.localStorage);
const form = document.querySelector('#task-form');
const titleInput = document.querySelector('#task-title');
const categoryInput = document.querySelector('#task-category');
const message = document.querySelector('#form-message');
const filterList = document.querySelector('.filter-list');
const taskList = document.querySelector('#task-list');

let currentFilter = 'all';

function createIcon(iconName) {
  const icon = document.createElement('span');
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = iconName;
  return icon;
}

function showMessage(text = '') {
  message.textContent = text;
  titleInput.setAttribute('aria-invalid', String(Boolean(text)));
}

function renderFilters() {
  filterList.querySelectorAll('button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.filter === currentFilter));
  });
}

function renderTasks() {
  const tasks = store.getTasks(currentFilter);

  if (tasks.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = '暂无任务，先添加一条吧。';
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

    const title = document.createElement('span');
    title.className = 'task-title';
    title.textContent = task.title;

    const category = document.createElement('span');
    category.className = `category-badge category-${task.category}`;
    category.textContent = task.category === 'study' ? '学习' : '日常';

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

    item.append(toggle, title, category, remove);
    return item;
  });

  taskList.replaceChildren(...items);
}

function render() {
  renderFilters();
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
    store.addTask({ title: titleInput.value, category: categoryInput.value });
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

render();
