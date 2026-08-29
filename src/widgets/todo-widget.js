import { TaskStore } from '../task-store.js';

function createIcon(iconName) {
  const icon = document.createElement('span');
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = iconName;
  return icon;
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

export function createTodoWidget({ storage, confirmAction = window.confirm.bind(window) }) {
  const store = new TaskStore(storage);
  const widget = document.createElement('section');
  widget.setAttribute('aria-labelledby', 'todo-widget-title');
  widget.innerHTML = `
    <header class="widget-header">
      <div>
        <p class="widget-kicker">PLAN & COMPLETE</p>
        <h2 id="todo-widget-title" class="widget-title">待办清单</h2>
      </div>
      <span class="widget-status"><span class="privacy-dot" aria-hidden="true"></span>本地保存</span>
    </header>

    <form class="task-form" novalidate>
      <label class="field field-title">
        <span>任务名称</span>
        <input name="title" type="text" maxlength="80" placeholder="例如：完成 JavaScript 第一课" autocomplete="off" required>
      </label>
      <label class="field field-category">
        <span>类别</span>
        <select name="category">
          <option value="study">学习</option>
          <option value="daily">日常</option>
        </select>
      </label>
      <label class="field field-priority">
        <span>优先级</span>
        <select name="priority">
          <option value="low">低</option>
          <option value="medium" selected>中</option>
          <option value="high">高</option>
        </select>
      </label>
      <label class="field field-due-date">
        <span>截止日期（可选）</span>
        <input name="dueDate" type="date">
      </label>
      <button class="add-button" type="submit">添加任务</button>
      <p class="form-message" aria-live="polite"></p>
    </form>

    <section class="stats-grid" aria-label="任务统计">
      <div class="stat-card"><span>总任务</span><strong data-stat="total">0</strong></div>
      <div class="stat-card"><span>未完成</span><strong data-stat="active">0</strong></div>
      <div class="stat-card"><span>已完成</span><strong data-stat="completed">0</strong></div>
      <div class="stat-card"><span>完成率</span><strong data-stat="rate">0%</strong></div>
    </section>

    <div class="task-toolbar">
      <label class="field search-field">
        <span>搜索任务</span>
        <input type="search" placeholder="输入标题关键词" autocomplete="off">
      </label>
      <nav class="filter-list" aria-label="任务筛选">
        <button type="button" data-filter="all" aria-pressed="true">全部</button>
        <button type="button" data-filter="active" aria-pressed="false">未完成</button>
        <button type="button" data-filter="completed" aria-pressed="false">已完成</button>
        <button type="button" data-filter="study" aria-pressed="false">学习</button>
        <button type="button" data-filter="daily" aria-pressed="false">日常</button>
      </nav>
    </div>

    <ul class="task-list" aria-live="polite"></ul>
  `;

  const form = widget.querySelector('.task-form');
  const titleInput = form.elements.title;
  const categoryInput = form.elements.category;
  const priorityInput = form.elements.priority;
  const dueDateInput = form.elements.dueDate;
  const searchInput = widget.querySelector('.search-field input');
  const message = widget.querySelector('.form-message');
  const filterList = widget.querySelector('.filter-list');
  const taskList = widget.querySelector('.task-list');
  const totalStat = widget.querySelector('[data-stat="total"]');
  const activeStat = widget.querySelector('[data-stat="active"]');
  const completedStat = widget.querySelector('[data-stat="completed"]');
  const rateStat = widget.querySelector('[data-stat="rate"]');

  let currentFilter = 'all';

  function showMessage(text = '') {
    message.textContent = text;
    titleInput.setAttribute('aria-invalid', String(Boolean(text)));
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

  function runTaskAction(action) {
    try {
      action();
      showMessage();
      render();
    } catch (error) {
      showMessage(error.message);
    }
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
        if (confirmAction(`确定删除“${task.title}”吗？`)) {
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
  render();

  return widget;
}
