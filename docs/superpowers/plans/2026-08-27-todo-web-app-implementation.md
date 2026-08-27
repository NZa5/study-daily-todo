# 学习与日常待办清单 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** 构建可部署到 GitHub Pages 的响应式待办清单网页，支持学习与日常任务的新增、完成、删除、筛选与本地保存。

**Architecture:** 纯静态 HTML、CSS 和浏览器原生 JavaScript 模块。TaskStore 只处理任务数据、验证和 localStorage；app.js 只处理 DOM 渲染与事件。单元测试用 Node.js 内置 node:test 验证数据逻辑，浏览器清单验证交互和手机布局。

**Tech Stack:** HTML5、CSS3、原生 JavaScript ES Modules、localStorage、Node.js 内置 node:test。

## Global Constraints

- 不使用第三方前端框架、数据库或账号系统。
- 任务类别固定为 study 与 daily，页面显示为“学习”和“日常”。
- 任务数据仅保存在当前浏览器的 localStorage，不实现跨设备同步。
- 手机与电脑浏览器都必须可以完成核心操作。
- 公开发布前，README 和代码中不得包含账号密码、令牌、私人任务内容或个人隐私数据。
- 每个任务完成后运行列出的验证，并创建一次 Git 提交。

---

## Planned File Structure

~~~text
index.html                         页面结构、表单和筛选控件
style.css                          样式和响应式布局
src/task-store.js                  数据模型、验证、筛选和本地保存
src/app.js                         DOM 渲染和事件处理
tests/task-store.test.js           Node 单元测试
tests/manual-browser-checklist.md  浏览器验收步骤
package.json                       npm test 命令
.gitignore                         忽略生成文件
README.md                          项目说明与部署链接
~~~

### Task 1: 建立可测试的项目骨架

**Files:**

- Create: package.json
- Create: .gitignore
- Create: src/task-store.js
- Create: tests/task-store.test.js

**Interfaces:**

- Produces: TaskStore class with constructor(storage) and getTasks().
- Produces: npm test command running node --test.

- [ ] **Step 1: Write the failing test**

~~~js
import test from 'node:test';
import assert from 'node:assert/strict';
import { TaskStore } from '../src/task-store.js';

test('new store starts with an empty task list', () => {
  const storage = { getItem: () => null, setItem: () => {} };
  const store = new TaskStore(storage);
  assert.deepEqual(store.getTasks(), []);
});
~~~

- [ ] **Step 2: Run test to verify it fails**

Run: npm test

Expected: FAIL because TaskStore is not exported.

- [ ] **Step 3: Write the minimal implementation**

~~~json
{
  "name": "study-daily-todo",
  "private": true,
  "type": "module",
  "scripts": { "test": "node --test" }
}
~~~

~~~js
export class TaskStore {
  constructor(storage) {
    this.storage = storage;
    this.tasks = [];
  }
  getTasks() {
    return [];
  }
}
~~~

~~~text
node_modules/
.DS_Store
~~~

- [ ] **Step 4: Run test to verify it passes**

Run: npm test

Expected: PASS with one passing test.

- [ ] **Step 5: Commit**

~~~powershell
git add package.json .gitignore src/task-store.js tests/task-store.test.js
git commit -m "chore: add testable project skeleton"
~~~

### Task 2: 实现创建、验证、保存与异常恢复

**Files:**

- Modify: src/task-store.js
- Modify: tests/task-store.test.js

**Interfaces:**

- Consumes: TaskStore(storage); storage supplies getItem(key) and setItem(key, value).
- Produces: TASK_STORAGE_KEY, addTask({ title, category }), and getTasks(filter = all).
- Produces: task object { id, title, category, completed, createdAt }.

- [ ] **Step 1: Write failing tests**

~~~js
test('adds a trimmed study task and persists it', () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  };
  const task = new TaskStore(storage).addTask({ title: '  复习英语  ', category: 'study' });
  assert.equal(task.title, '复习英语');
  assert.equal(task.category, 'study');
  assert.equal(task.completed, false);
  assert.match(values.get('study-daily-todo.tasks'), /复习英语/);
});

function memoryStorage(initialValue = null) {
  let value = initialValue;
  return {
    getItem: () => value,
    setItem: (_key, nextValue) => { value = nextValue; }
  };
}

test('rejects empty titles and unsupported categories', () => {
  const store = new TaskStore(memoryStorage());
  assert.throws(() => store.addTask({ title: ' ', category: 'study' }), /任务名称/);
  assert.throws(() => store.addTask({ title: '买菜', category: 'work' }), /任务类别/);
});

test('uses an empty list when saved JSON is corrupted', () => {
  const storage = { getItem: () => '{bad json', setItem: () => {} };
  assert.deepEqual(new TaskStore(storage).getTasks(), []);
});
~~~

- [ ] **Step 2: Run tests to verify they fail**

Run: npm test

Expected: FAIL because addTask is missing.

- [ ] **Step 3: Implement the minimal data model**

~~~js
export const TASK_STORAGE_KEY = 'study-daily-todo.tasks';
const CATEGORIES = new Set(['study', 'daily']);

export class TaskStore {
  constructor(storage) {
    this.storage = storage;
    this.tasks = this.#load();
  }
  getTasks(filter = 'all') {
    const matches = {
      all: () => true,
      active: (task) => !task.completed,
      completed: (task) => task.completed,
      study: (task) => task.category === 'study',
      daily: (task) => task.category === 'daily'
    }[filter] ?? (() => true);
    return this.tasks.filter(matches).map((task) => ({ ...task }));
  }
  addTask({ title, category }) {
    const normalizedTitle = String(title ?? '').trim();
    if (!normalizedTitle) throw new Error('任务名称不能为空');
    if (!CATEGORIES.has(category)) throw new Error('任务类别不正确');
    const task = { id: crypto.randomUUID(), title: normalizedTitle, category, completed: false, createdAt: new Date().toISOString() };
    this.tasks = [task, ...this.tasks];
    this.#save();
    return { ...task };
  }
  #load() {
    try {
      const raw = this.storage.getItem(TASK_STORAGE_KEY);
      const tasks = raw ? JSON.parse(raw) : [];
      return Array.isArray(tasks) ? tasks : [];
    } catch {
      return [];
    }
  }
  #save() { this.storage.setItem(TASK_STORAGE_KEY, JSON.stringify(this.tasks)); }
}
~~~

- [ ] **Step 4: Run tests to verify they pass**

Run: npm test

Expected: PASS with all tests passing.

- [ ] **Step 5: Commit**

~~~powershell
git add src/task-store.js tests/task-store.test.js
git commit -m "feat: add task creation and local storage"
~~~

### Task 3: 实现完成、删除与筛选

**Files:**

- Modify: src/task-store.js
- Modify: tests/task-store.test.js

**Interfaces:**

- Consumes: tasks returned by addTask.
- Produces: toggleTask(id) and deleteTask(id), both persist the resulting list.

- [ ] **Step 1: Write failing tests**

~~~js
test('toggles, filters, and deletes a task', () => {
  const store = new TaskStore(memoryStorage());
  const study = store.addTask({ title: '写作业', category: 'study' });
  store.addTask({ title: '倒垃圾', category: 'daily' });

  store.toggleTask(study.id);
  assert.equal(store.getTasks('completed')[0].id, study.id);
  assert.equal(store.getTasks('daily').length, 1);
  assert.equal(store.getTasks('active').length, 1);

  store.deleteTask(study.id);
  assert.equal(store.getTasks().length, 1);
});
~~~

- [ ] **Step 2: Run tests to verify they fail**

Run: npm test

Expected: FAIL because toggleTask and deleteTask are missing.

- [ ] **Step 3: Implement the minimal lifecycle operations**

~~~js
toggleTask(id) {
  this.tasks = this.tasks.map((task) =>
    task.id === id ? { ...task, completed: !task.completed } : task
  );
  this.#save();
}
deleteTask(id) {
  this.tasks = this.tasks.filter((task) => task.id !== id);
  this.#save();
}
~~~

- [ ] **Step 4: Run tests to verify they pass**

Run: npm test

Expected: PASS with all tests passing.

- [ ] **Step 5: Commit**

~~~powershell
git add src/task-store.js tests/task-store.test.js
git commit -m "feat: manage and filter tasks"
~~~

### Task 4: 制作响应式界面并接入 TaskStore

**Files:**

- Create: index.html
- Create: style.css
- Create: src/app.js
- Create: tests/manual-browser-checklist.md

**Interfaces:**

- Consumes: browser window.localStorage and TaskStore methods from Tasks 2–3.
- Produces: 不刷新页面即可新增、完成、删除和筛选任务的网页。

- [ ] **Step 1: Write manual acceptance checklist before coding**

~~~markdown
# 浏览器验收

- [ ] 打开页面时显示标题、输入框、类别选择和五个筛选按钮。
- [ ] 空任务提交后显示“任务名称不能为空”。
- [ ] 可添加“学习”和“日常”任务，显示类别正确。
- [ ] 点击完成后样式改变，刷新页面后状态仍保留。
- [ ] 删除确认框选择“取消”时任务保留；选择“确定”时任务消失。
- [ ] 全部、未完成、已完成、学习、日常筛选结果正确。
- [ ] 在 390px 与 1280px 宽度下，输入框和所有按钮可见且可点击。
~~~

- [ ] **Step 2: Run checklist to establish the failing baseline**

Run: Open index.html in a browser.

Expected: Page is absent, so all checklist items fail or cannot be performed.

- [ ] **Step 3: Implement the semantic page and event wiring**

~~~html
<main class="todo-app">
  <header><h1>我的待办清单</h1><p>管理学习与日常任务</p></header>
  <form id="task-form" novalidate>
    <label>任务名称<input id="task-title" maxlength="80" required></label>
    <label>类别<select id="task-category"><option value="study">学习</option><option value="daily">日常</option></select></label>
    <button type="submit">添加任务</button><p id="form-message" aria-live="polite"></p>
  </form>
  <nav aria-label="任务筛选">
    <button data-filter="all">全部</button><button data-filter="active">未完成</button><button data-filter="completed">已完成</button><button data-filter="study">学习</button><button data-filter="daily">日常</button>
  </nav>
  <ul id="task-list" aria-live="polite"></ul>
</main>
<script type="module" src="./src/app.js"></script>
~~~

~~~js
import { TaskStore } from './task-store.js';
const store = new TaskStore(window.localStorage);
let filter = 'all';
const list = document.querySelector('#task-list');

function render() {
  const tasks = store.getTasks(filter);
  if (tasks.length === 0) {
    const empty = Object.assign(document.createElement('li'), { textContent: '暂无任务，先添加一条吧。' });
    empty.className = 'empty-state';
    list.replaceChildren(empty);
    return;
  }
  list.replaceChildren(...tasks.map((task) => {
    const item = document.createElement('li');
    item.classList.toggle('is-completed', task.completed);
    const title = Object.assign(document.createElement('span'), { textContent: task.title });
    const category = Object.assign(document.createElement('span'), { textContent: task.category === 'study' ? '学习' : '日常' });
    const toggle = Object.assign(document.createElement('button'), { textContent: task.completed ? '恢复' : '完成' });
    toggle.addEventListener('click', () => { store.toggleTask(task.id); render(); });
    const remove = Object.assign(document.createElement('button'), { textContent: '删除' });
    remove.addEventListener('click', () => { if (window.confirm('确定删除这条任务吗？')) { store.deleteTask(task.id); render(); } });
    item.append(title, category, toggle, remove);
    return item;
  }));
}

document.querySelector('#task-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const message = document.querySelector('#form-message');
  try {
    store.addTask({ title: document.querySelector('#task-title').value, category: document.querySelector('#task-category').value });
    event.currentTarget.reset();
    message.textContent = '';
    filter = 'all';
    render();
  } catch (error) {
    message.textContent = error.message;
  }
});
document.querySelector('nav').addEventListener('click', (event) => {
  const nextFilter = event.target.dataset.filter;
  if (!nextFilter) return;
  filter = nextFilter;
  render();
});
render();
~~~

~~~css
body { margin: 0; font-family: system-ui, sans-serif; background: #f5f7fb; color: #182230; }
.todo-app { width: min(100% - 32px, 720px); margin: 32px auto; }
form, nav, li { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
button, input, select { min-height: 44px; font: inherit; }
.is-completed span:first-child { text-decoration: line-through; color: #667085; }
.empty-state { color: #667085; }
@media (max-width: 480px) { .todo-app { margin: 16px auto; } form > label { width: 100%; } input, select, button { width: 100%; } }
~~~

- [ ] **Step 4: Run browser checklist and unit tests**

Run: Complete every item in tests/manual-browser-checklist.md, then run npm test.

Expected: Every checklist item passes and all Node tests PASS.

- [ ] **Step 5: Commit**

~~~powershell
git add index.html style.css src/app.js tests/manual-browser-checklist.md
git commit -m "feat: add responsive todo interface"
~~~

### Task 5: 完成 README、部署检查与 GitHub Pages 发布

**Files:**

- Create: README.md
- Modify: tests/manual-browser-checklist.md

**Interfaces:**

- Consumes: the working static page from Task 4.
- Produces: GitHub-ready repository with usage, validation and deployment information.

- [ ] **Step 1: Write failing release checklist**

~~~markdown
## 发布检查

- [ ] README 有项目介绍、功能、本地使用、技术栈、截图位置和线上链接位置。
- [ ] git status --short 没有敏感文件。
- [ ] npm test 通过。
- [ ] GitHub Pages 链接可在手机与电脑打开。
~~~

- [ ] **Step 2: Verify release checklist initially fails**

Run: Get-Content README.md

Expected: README is absent.

- [ ] **Step 3: Write README and deployment instructions**

~~~markdown
# 学习与日常待办清单

一个在浏览器中管理学习和日常任务的小工具。

## 功能

- 添加学习或日常任务
- 切换完成状态、删除任务、按状态或类别筛选
- 使用浏览器本地保存数据
- 适配手机与电脑浏览器

## 本地使用

直接用浏览器打开 index.html，或在项目根目录运行静态文件服务器后访问页面。

## 技术栈

HTML、CSS、JavaScript、localStorage、Node.js 内置测试。

## 在线演示

部署完成后填写 GitHub Pages 链接。
~~~

After the user confirms a public repository name, create the remote repository, push main, then configure Settings → Pages → Deploy from a branch → main → /(root). Copy the generated HTTPS link into README.

- [ ] **Step 4: Perform final verification**

Run: npm test; complete the browser checklist on the deployed URL from phone and computer.

Expected: All Node tests PASS and every manual check passes.

- [ ] **Step 5: Commit and publish after confirmation**

~~~powershell
git add README.md tests/manual-browser-checklist.md
git commit -m "docs: prepare project for GitHub Pages"
git status --short
~~~

Expected: Working tree is clean. Do not create or publish the GitHub repository until the user confirms the repository name and public visibility.

## Plan Self-Review

- Spec coverage: Task 2 covers new tasks, categories, validation, persistence and corrupted saved data; Task 3 covers task status, deletion and filters; Task 4 covers responsive interactive UI; Task 5 covers README, privacy check and deployment.
- Placeholder scan: no incomplete task markers or unspecified implementation steps remain.
- Type consistency: category and filter values are consistent across TaskStore, tests and UI; UI calls only interfaces defined by Tasks 2–3.
