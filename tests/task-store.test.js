import test from 'node:test';
import assert from 'node:assert/strict';
import { TaskStore } from '../src/task-store.js';

function createMemoryStorage(initialValue = null) {
  let value = initialValue;

  return {
    getItem: () => value,
    setItem: (_key, nextValue) => {
      value = nextValue;
    },
    read: () => value
  };
}

test('new store starts with an empty task list', () => {
  const storage = { getItem: () => null, setItem: () => {} };
  const store = new TaskStore(storage);

  assert.deepEqual(store.getTasks(), []);
});

test('adds a trimmed study task and persists it', () => {
  const storage = createMemoryStorage();
  const store = new TaskStore(storage);

  const task = store.addTask({ title: '  复习英语  ', category: 'study' });

  assert.equal(task.title, '复习英语');
  assert.equal(task.category, 'study');
  assert.equal(task.completed, false);
  assert.equal(store.getTasks().length, 1);
  assert.match(storage.read(), /复习英语/);
});

test('rejects empty titles and unsupported categories', () => {
  const store = new TaskStore(createMemoryStorage());

  assert.throws(() => store.addTask({ title: ' ', category: 'study' }), /任务名称/);
  assert.throws(() => store.addTask({ title: '买菜', category: 'work' }), /任务类别/);
});

test('uses an empty list when saved JSON is corrupted', () => {
  const storage = createMemoryStorage('{bad json');

  assert.deepEqual(new TaskStore(storage).getTasks(), []);
});

test('toggles, filters, and deletes a task', () => {
  const store = new TaskStore(createMemoryStorage());
  const studyTask = store.addTask({ title: '写作业', category: 'study' });
  store.addTask({ title: '倒垃圾', category: 'daily' });

  store.toggleTask(studyTask.id);

  assert.equal(store.getTasks('completed')[0].id, studyTask.id);
  assert.equal(store.getTasks('daily').length, 1);
  assert.equal(store.getTasks('active').length, 1);

  store.deleteTask(studyTask.id);

  assert.equal(store.getTasks().length, 1);
});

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

test('combines title search with category and status filters', () => {
  const store = new TaskStore(createMemoryStorage());
  const englishTask = store.addTask({ title: 'Learn JavaScript', category: 'study' });
  store.addTask({ title: '购买 JavaScript 书籍', category: 'daily' });
  store.addTask({ title: '复习英语', category: 'study' });
  store.toggleTask(englishTask.id);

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
