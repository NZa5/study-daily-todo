import test from 'node:test';
import assert from 'node:assert/strict';
import { TaskStore } from '../src/task-store.js';

test('new store starts with an empty task list', () => {
  const storage = { getItem: () => null, setItem: () => {} };
  const store = new TaskStore(storage);

  assert.deepEqual(store.getTasks(), []);
});
