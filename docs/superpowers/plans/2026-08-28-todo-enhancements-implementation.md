# 待办清单第二阶段增强 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** 为现有待办清单增加优先级、截止日期、过期提示、搜索、统计和持久化深色模式，同时兼容第一阶段保存的旧任务。

**Architecture:** 继续使用原生 HTML、CSS 和 JavaScript。TaskStore 负责数据兼容、验证、组合查询和统计；app.js 负责表单、列表、过期提示和主题交互；现有 localStorage 键保持不变，避免丢失旧数据。

**Tech Stack:** HTML5、CSS3、原生 JavaScript ES Modules、localStorage、Node.js 20+ 内置 node:test。

## Global Constraints

- 不使用第三方前端框架、数据库、账号系统或浏览器通知。
- 旧任务缺少 priority 时补为 medium，缺少 dueDate 时补为空字符串。
- 任务优先级只允许 low、medium、high。
- 搜索与现有筛选同时生效，统计始终基于全部任务。
- 没有任务时完成率为 0%。
- 深色模式选择保存在 localStorage；读取失败时回退到浅色主题。
- 手机 390px 与电脑 1280px 宽度都必须可用。
- 每项功能先验证失败，再写最小实现，通过验证后独立提交。

---

## Planned File Structure

~~~text
src/task-store.js                  扩展任务模型、旧数据兼容、搜索和统计
tests/task-store.test.js           新增数据迁移、验证、搜索和统计测试
index.html                         新增优先级、截止日期、统计、搜索和主题控件
src/app.js                         新增页面交互、过期判断和主题持久化
style.css                          新增统计卡、标签、搜索框和深色主题样式
tests/manual-browser-checklist.md  新增第二阶段浏览器验收步骤
README.md                          更新功能说明和截图
docs/screenshots/desktop.png       更新后的桌面预览
docs/screenshots/mobile.png        新增手机宽度预览
docs/项目记录.md                   补充第二阶段开发记录和面试讲解点
~~~

### Task 1: 扩展任务模型并兼容旧数据

**Files:**

- Modify: src/task-store.js
- Modify: tests/task-store.test.js

**Interfaces:**

- Consumes: 第一阶段任务对象和 localStorage 中已有的 JSON。
- Produces: addTask({ title, category, priority = 'medium', dueDate = '' })。
- Produces: 标准任务对象 { id, title, category, priority, dueDate, completed, createdAt }。
- Preserves: TASK_STORAGE_KEY = 'study-daily-todo.tasks'。

- [ ] **Step 1: Write failing tests for new fields and old-data migration**

~~~js
test('adds priority and an optional due date', () => {
  const store = new TaskStore(createMemoryStorage());

  const task = store.addTask({
    title: '准备面试',
    category: 'study',
    priority: 'high',
    dueDate: '2026-09-10'
  });

  assert.equal(task.priority, 'high');
  assert.equal(task.dueDate, '2026-09-10');
});

test('defaults new tasks to medium priority and no due date', () => {
  const store = new TaskStore(createMemoryStorage());
  const task = store.addTask({ title: '散步', category: 'daily' });

  assert.equal(task.priority, 'medium');
  assert.equal(task.dueDate, '');
});

test('migrates tasks saved by the first version', () => {
  const oldTask = {
    id: 'old-1',
    title: '复习英语',
    category: 'study',
    completed: false,
    createdAt: '2026-08-27T08:00:00.000Z'
  };
  const store = new TaskStore(createMemoryStorage(JSON.stringify([oldTask])));

  assert.deepEqual(store.getTasks()[0], {
    ...oldTask,
    priority: 'medium',
    dueDate: ''
  });
});

test('rejects unsupported priorities and invalid date strings', () => {
  const store = new TaskStore(createMemoryStorage());

  assert.throws(
    () => store.addTask({ title: '买菜', category: 'daily', priority: 'urgent' }),
    /任务优先级/
  );
  assert.throws(
    () => store.addTask({ title: '买菜', category: 'daily', dueDate: '09-10-2026' }),
    /截止日期格式/
  );
});
~~~

- [ ] **Step 2: Run tests and confirm the new assertions fail**

Run: npm test

Expected: FAIL because priority, dueDate, migration and validation are not implemented.

- [ ] **Step 3: Implement normalization and validation**

~~~js
const PRIORITIES = new Set(['low', 'medium', 'high']);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function normalizeTask(task) {
  return {
    ...task,
    priority: PRIORITIES.has(task.priority) ? task.priority : 'medium',
    dueDate: typeof task.dueDate === 'string' ? task.dueDate : ''
  };
}

addTask({ title, category, priority = 'medium', dueDate = '' }) {
  const normalizedTitle = String(title ?? '').trim();
  const normalizedDueDate = String(dueDate ?? '').trim();

  if (!normalizedTitle) throw new Error('任务名称不能为空');
  if (!CATEGORIES.has(category)) throw new Error('任务类别不正确');
  if (!PRIORITIES.has(priority)) throw new Error('任务优先级不正确');
  if (normalizedDueDate && !DATE_PATTERN.test(normalizedDueDate)) {
    throw new Error('截止日期格式不正确');
  }

  const task = {
    id: crypto.randomUUID(),
    title: normalizedTitle,
    category,
    priority,
    dueDate: normalizedDueDate,
    completed: false,
    createdAt: new Date().toISOString()
  };
  this.#replaceTasks([task, ...this.tasks]);
  return { ...task };
}
~~~

Update the successful array branch in #load:

~~~js
return Array.isArray(tasks) ? tasks.map(normalizeTask) : [];
~~~

- [ ] **Step 4: Run the full test suite**

Run: npm test

Expected: all old and new tests PASS.

- [ ] **Step 5: Commit**

~~~powershell
git add src/task-store.js tests/task-store.test.js
git commit -m "feat: add priority and due dates"
~~~

### Task 2: 实现组合搜索与任务统计

**Files:**

- Modify: src/task-store.js
- Modify: tests/task-store.test.js

**Interfaces:**

- Consumes: normalized task objects from Task 1。
- Produces: getTasks(filter = 'all', searchTerm = '')。
- Produces: getStats() returning { total, active, completed, completionRate }。
- Search semantics: trim query, convert both query and title with toLocaleLowerCase(), then use includes()。

- [ ] **Step 1: Write failing tests for search and statistics**

~~~js
test('combines title search with category and status filters', () => {
  const store = new TaskStore(createMemoryStorage());
  const english = store.addTask({ title: 'Learn JavaScript', category: 'study' });
  store.addTask({ title: '购买 JavaScript 书籍', category: 'daily' });
  store.addTask({ title: '复习英语', category: 'study' });
  store.toggleTask(english.id);

  assert.equal(store.getTasks('all', 'javascript').length, 2);
  assert.equal(store.getTasks('study', 'JAVASCRIPT').length, 1);
  assert.equal(store.getTasks('completed', 'learn').length, 1);
  assert.equal(store.getTasks('daily', '英语').length, 0);
});

test('calculates task statistics from all tasks', () => {
  const store = new TaskStore(createMemoryStorage());
  const completedTask = store.addTask({ title: '写作业', category: 'study' });
  store.addTask({ title: '倒垃圾', category: 'daily' });
  store.toggleTask(completedTask.id);

  assert.deepEqual(store.getStats(), {
    total: 2,
    active: 1,
    completed: 1,
    completionRate: 50
  });
});

test('uses a zero completion rate for an empty list', () => {
  assert.deepEqual(new TaskStore(createMemoryStorage()).getStats(), {
    total: 0,
    active: 0,
    completed: 0,
    completionRate: 0
  });
});
~~~

- [ ] **Step 2: Run tests and confirm failure**

Run: npm test

Expected: FAIL because getTasks ignores searchTerm and getStats is missing.

- [ ] **Step 3: Implement combined queries and statistics**

~~~js
getTasks(filter = 'all', searchTerm = '') {
  const matchesFilter = {
    all: () => true,
    active: (task) => !task.completed,
    completed: (task) => task.completed,
    study: (task) => task.category === 'study',
    daily: (task) => task.category === 'daily'
  }[filter] ?? (() => true);
  const query = String(searchTerm ?? '').trim().toLocaleLowerCase();

  return this.tasks
    .filter((task) => matchesFilter(task))
    .filter((task) => task.title.toLocaleLowerCase().includes(query))
    .map((task) => ({ ...task }));
}

getStats() {
  const total = this.tasks.length;
  const completed = this.tasks.filter((task) => task.completed).length;
  const active = total - completed;
  const completionRate = total === 0 ? 0 : Math.round((completed / total) * 100);

  return { total, active, completed, completionRate };
}
~~~

- [ ] **Step 4: Run the full test suite**

Run: npm test

Expected: all tests PASS, including existing add, toggle, filter and delete behavior.

- [ ] **Step 5: Commit**

~~~powershell
git add src/task-store.js tests/task-store.test.js
git commit -m "feat: add task search and statistics"
~~~

### Task 3: 增加表单字段、统计、搜索和过期提示

**Files:**

- Modify: index.html
- Modify: src/app.js
- Modify: tests/manual-browser-checklist.md

**Interfaces:**

- Consumes: addTask and getTasks/getStats interfaces from Tasks 1–2。
- Produces DOM ids: task-priority, task-due-date, task-search, stat-total, stat-active, stat-completed, stat-rate。
- Produces isTaskOverdue(task, todayString) in app.js; a task is overdue only when incomplete, has dueDate, and dueDate is earlier than todayString。

- [ ] **Step 1: Add failing browser acceptance items**

~~~markdown
## 第二阶段功能

- [ ] 添加任务时可以选择低、中、高优先级和可选截止日期。
- [ ] 未完成且截止日期早于今天的任务显示“已过期”。
- [ ] 完成过期任务后，“已过期”提示消失。
- [ ] 搜索可以匹配中文和不区分大小写的英文。
- [ ] 搜索与类别、完成状态筛选同时生效。
- [ ] 总数、未完成、已完成和完成率随操作更新。
- [ ] 搜索无结果时显示“没有找到符合条件的任务”。
~~~

- [ ] **Step 2: Establish the failing browser baseline**

Run the local server and open http://127.0.0.1:4173/.

Expected: priority, due date, search and statistics controls are absent.

- [ ] **Step 3: Add exact page controls**

Add the following controls to index.html:

~~~html
<label class="field field-priority" for="task-priority">
  <span>优先级</span>
  <select id="task-priority" name="priority">
    <option value="low">低</option>
    <option value="medium" selected>中</option>
    <option value="high">高</option>
  </select>
</label>
<label class="field field-due-date" for="task-due-date">
  <span>截止日期</span>
  <input id="task-due-date" name="dueDate" type="date">
</label>

<section class="stats-grid" aria-label="任务统计">
  <article><span>总任务</span><strong id="stat-total">0</strong></article>
  <article><span>未完成</span><strong id="stat-active">0</strong></article>
  <article><span>已完成</span><strong id="stat-completed">0</strong></article>
  <article><span>完成率</span><strong id="stat-rate">0%</strong></article>
</section>

<label class="search-field" for="task-search">
  <span class="visually-hidden">搜索任务</span>
  <input id="task-search" type="search" placeholder="搜索任务名称">
</label>
~~~

- [ ] **Step 4: Wire the controls and render new task metadata**

Add the exact DOM references:

~~~js
const priorityInput = document.querySelector('#task-priority');
const dueDateInput = document.querySelector('#task-due-date');
const searchInput = document.querySelector('#task-search');
const statTotal = document.querySelector('#stat-total');
const statActive = document.querySelector('#stat-active');
const statCompleted = document.querySelector('#stat-completed');
const statRate = document.querySelector('#stat-rate');
~~~

Update form submission to call:

~~~js
store.addTask({
  title: titleInput.value,
  category: categoryInput.value,
  priority: priorityInput.value,
  dueDate: dueDateInput.value
});
~~~

Add search handling and statistics rendering:

~~~js
searchInput.addEventListener('input', render);

function renderStats() {
  const stats = store.getStats();
  statTotal.textContent = String(stats.total);
  statActive.textContent = String(stats.active);
  statCompleted.textContent = String(stats.completed);
  statRate.textContent = stats.completionRate + '%';
}

function todayString(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

function isTaskOverdue(task, currentDate = todayString()) {
  return !task.completed && Boolean(task.dueDate) && task.dueDate < currentDate;
}
~~~

Update renderTasks to call store.getTasks(currentFilter, searchInput.value). Replace the task-title/category construction with:

~~~js
const details = document.createElement('div');
details.className = 'task-details';

const title = document.createElement('span');
title.className = 'task-title';
title.textContent = task.title;

const metadata = document.createElement('div');
metadata.className = 'task-metadata';

const category = document.createElement('span');
category.className = 'category-badge category-' + task.category;
category.textContent = task.category === 'study' ? '学习' : '日常';

const priority = document.createElement('span');
priority.className = 'priority-badge priority-' + task.priority;
priority.textContent = { low: '低优先级', medium: '中优先级', high: '高优先级' }[task.priority];
metadata.append(category, priority);

if (task.dueDate) {
  const dueDate = document.createElement('span');
  dueDate.className = 'due-date';
  dueDate.textContent = '截止 ' + task.dueDate;
  metadata.append(dueDate);
}

if (isTaskOverdue(task)) {
  const overdue = document.createElement('span');
  overdue.className = 'overdue-badge';
  overdue.textContent = '已过期';
  metadata.append(overdue);
}

details.append(title, metadata);
item.append(toggle, details, remove);
~~~

Use this exact empty-result decision:

~~~js
empty.textContent = store.getStats().total === 0
  ? '暂无任务，先添加一条吧。'
  : '没有找到符合条件的任务';
~~~

Update render() exactly:

~~~js
function render() {
  renderFilters();
  renderStats();
  renderTasks();
}
~~~

- [ ] **Step 5: Verify and commit**

Run: npm test, node --check src/app.js, then complete the Task 3 browser items.

Expected: automated tests PASS; new controls work; stats and overdue state update immediately.

~~~powershell
git add index.html src/app.js tests/manual-browser-checklist.md
git commit -m "feat: add enhanced task controls"
~~~

### Task 4: 实现深色模式与响应式视觉增强

**Files:**

- Modify: index.html
- Modify: src/app.js
- Modify: style.css
- Modify: tests/manual-browser-checklist.md

**Interfaces:**

- Produces: THEME_STORAGE_KEY = 'study-daily-todo.theme' in app.js。
- Produces: html[data-theme='dark'] visual state。
- Theme values are exactly light and dark; invalid or unreadable saved values fall back to light。

- [ ] **Step 1: Add failing theme and responsive checks**

~~~markdown
## 第二阶段视觉

- [ ] 点击主题按钮可以在浅色和深色之间切换。
- [ ] 刷新页面后保持上次选择的主题。
- [ ] 深色主题下表单、统计卡、任务标签和提示文字清晰可读。
- [ ] 在 390px 宽度下，统计卡为两列，表单和搜索框没有横向溢出。
- [ ] 在 1280px 宽度下，表单和任务卡信息排列整齐。
~~~

- [ ] **Step 2: Establish the failing theme baseline**

Run the local page, click the intended header location, and refresh.

Expected: no theme button exists and the theme cannot persist.

- [ ] **Step 3: Add the theme button and persistence**

Add to the header:

~~~html
<button id="theme-toggle" class="theme-toggle" type="button" aria-label="切换到深色模式">
  <span aria-hidden="true">◐</span>
</button>
~~~

Add to app.js:

~~~js
const THEME_STORAGE_KEY = 'study-daily-todo.theme';
const themeToggle = document.querySelector('#theme-toggle');

function readTheme() {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.setAttribute('aria-label', theme === 'dark' ? '切换到浅色模式' : '切换到深色模式');
}

themeToggle.addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(nextTheme);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  } catch {
    message.textContent = '主题设置未保存，但任务功能仍可使用';
  }
});

applyTheme(readTheme());
~~~

- [ ] **Step 4: Add explicit light/dark tokens and responsive rules**

Define color variables in :root, replace fixed surface/text/border colors with variables, and add:

~~~css
:root {
  --page-bg: #f5f7ff;
  --surface: rgb(255 255 255 / 88%);
  --surface-solid: #fff;
  --text: #182033;
  --muted: #66708d;
  --border: #e6e8f1;
}

:root[data-theme="dark"] {
  color-scheme: dark;
  --page-bg: #111827;
  --surface: rgb(25 34 52 / 94%);
  --surface-solid: #202a3d;
  --text: #eef2ff;
  --muted: #a9b3ca;
  --border: #344057;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

@media (max-width: 600px) {
  .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .task-form { grid-template-columns: 1fr; }
  .search-field, .search-field input { width: 100%; }
}
~~~

Add the component rules using the same variables:

~~~css
.header-copy { min-width: 0; flex: 1; }
.theme-toggle {
  display: grid;
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 12px;
  color: var(--text);
  background: var(--surface-solid);
}
.stats-grid article {
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface-solid);
}
.stats-grid span { display: block; color: var(--muted); font-size: 0.78rem; }
.stats-grid strong { display: block; margin-top: 5px; color: var(--text); font-size: 1.35rem; }
.search-field input {
  min-height: 42px;
  padding: 0 13px;
  border: 1px solid var(--border);
  border-radius: 11px;
  color: var(--text);
  background: var(--surface-solid);
}
.task-item { grid-template-columns: auto minmax(0, 1fr) auto; }
.task-details { min-width: 0; }
.task-metadata { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 7px; align-items: center; }
.priority-badge, .due-date, .overdue-badge { padding: 4px 8px; border-radius: 7px; font-size: 0.74rem; font-weight: 700; }
.priority-low { color: #14705a; background: #e2f6ef; }
.priority-medium { color: #8a5b12; background: #fff3d7; }
.priority-high, .overdue-badge { color: #b42334; background: #ffe7ea; }
.due-date { color: var(--muted); background: var(--page-bg); }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
~~~

- [ ] **Step 5: Verify and commit**

Run: npm test and node --check src/app.js. Complete every “第二阶段视觉” checklist item at 390px and 1280px.

Expected: tests PASS; both themes are readable; refresh preserves the theme; no horizontal overflow.

~~~powershell
git add index.html src/app.js style.css tests/manual-browser-checklist.md
git commit -m "feat: add dark theme and responsive stats"
~~~

### Task 5: 更新项目展示材料并执行发布前验证

**Files:**

- Modify: README.md
- Modify: docs/项目记录.md
- Replace: docs/screenshots/desktop.png
- Create: docs/screenshots/mobile.png
- Modify: tests/manual-browser-checklist.md

**Interfaces:**

- Consumes: completed Tasks 1–4。
- Produces: GitHub-ready documentation and screenshots describing the second-stage features。

- [ ] **Step 1: Add the release checks before updating documentation**

~~~markdown
## 第二阶段发布检查

- [ ] README 列出优先级、截止日期、搜索、统计和深色模式。
- [ ] README 同时显示桌面和手机预览。
- [ ] 项目记录包含第二阶段实现过程和面试讲解点。
- [ ] npm test 全部通过，src/app.js 语法检查通过。
- [ ] git diff --check 没有格式错误。
- [ ] 公开页面在手机和电脑浏览器中可打开。
~~~

- [ ] **Step 2: Confirm the documentation baseline is incomplete**

Run: rg -n '优先级|深色模式|手机端预览' README.md docs/项目记录.md

Expected: one or more required second-stage topics are absent.

- [ ] **Step 3: Update README and the project record**

README feature list must include:

~~~markdown
- 设置低、中、高优先级和可选截止日期
- 标记已过期的未完成任务
- 搜索任务并与状态、类别筛选组合使用
- 查看总数、未完成数、已完成数和完成率
- 切换浅色或深色主题并保存选择
~~~

README must display both screenshots:

~~~markdown
![桌面端预览](./docs/screenshots/desktop.png)
![手机端预览](./docs/screenshots/mobile.png)
~~~

Append this section to docs/项目记录.md:

~~~markdown
## 第二阶段增强

第二阶段增加了优先级、截止日期、过期提示、搜索、任务统计和深色模式。读取旧任务时会补齐默认优先级和空截止日期，因此升级功能不会丢失第一阶段数据。搜索条件与类别、完成状态筛选组合使用；统计则始终从全部任务计算。

面试时可以重点说明：如何兼容旧数据、为什么列表筛选与总统计分开计算、如何判断过期任务，以及如何使用 localStorage 分别保存任务和主题设置。
~~~

- [ ] **Step 4: Generate screenshots and run full verification**

Start the local static server, generate a 1280×900 desktop screenshot and a 390×844 mobile screenshot, inspect both images, then stop the server and remove temporary browser profiles.

Run:

~~~powershell
npm test
node --check src/app.js
git diff --check
git status --short
~~~

Expected: all tests PASS, syntax and diff checks report no errors, only intended files are changed, and both screenshots show readable layouts.

- [ ] **Step 5: Commit**

~~~powershell
git add README.md 'docs/项目记录.md' docs/screenshots/desktop.png docs/screenshots/mobile.png tests/manual-browser-checklist.md
git commit -m "docs: document todo app enhancements"
~~~

## Plan Self-Review

- Spec coverage: Task 1 covers fields, validation and old-data migration; Task 2 covers combined search and statistics; Task 3 covers form, cards, overdue states and empty-search messaging; Task 4 covers theme persistence and responsive visuals; Task 5 covers documentation, screenshots and release checks.
- Placeholder scan: every implementation step contains concrete code, commands or exact acceptance criteria.
- Type consistency: priority values remain low/medium/high; dueDate remains an empty string or YYYY-MM-DD; getTasks uses filter then searchTerm; getStats returns total/active/completed/completionRate; theme values remain light/dark.
- Scope check: all work stays inside the existing static application and requires no new subsystem or dependency.
