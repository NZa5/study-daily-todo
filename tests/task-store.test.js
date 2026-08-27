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
