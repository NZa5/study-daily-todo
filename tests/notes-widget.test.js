import test from 'node:test';
import assert from 'node:assert/strict';
import { NOTES_STORAGE_KEY, NotesStore } from '../src/widgets/notes-widget.js';

function createMemoryStorage(initialValues = {}) {
  const values = new Map(Object.entries(initialValues));

  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    read: (key) => values.get(key) ?? null
  };
}

test('new notes store starts with empty text', () => {
  assert.equal(new NotesStore(createMemoryStorage()).getText(), '');
});

test('saves note text and restores it in a new store', () => {
  const storage = createMemoryStorage();
  const store = new NotesStore(storage);

  store.save('今天复习 JavaScript');

  assert.equal(store.getText(), '今天复习 JavaScript');
  assert.deepEqual(JSON.parse(storage.read(NOTES_STORAGE_KEY)), {
    version: 1,
    text: '今天复习 JavaScript'
  });
  assert.equal(new NotesStore(storage).getText(), '今天复习 JavaScript');
});

test('clears saved note text', () => {
  const storage = createMemoryStorage();
  const store = new NotesStore(storage);
  store.save('稍后清空');

  store.clear();

  assert.equal(store.getText(), '');
  assert.equal(new NotesStore(storage).getText(), '');
});

test('uses empty text when saved notes are corrupted or invalid', () => {
  const corrupted = createMemoryStorage({ [NOTES_STORAGE_KEY]: '{bad json' });
  const invalid = createMemoryStorage({
    [NOTES_STORAGE_KEY]: JSON.stringify({ version: 1, text: 123 })
  });

  assert.equal(new NotesStore(corrupted).getText(), '');
  assert.equal(new NotesStore(invalid).getText(), '');
});

test('reports storage failures without changing the current note', () => {
  let savedValue = JSON.stringify({ version: 1, text: '原来的内容' });
  const storage = {
    getItem: () => savedValue,
    setItem: () => {
      throw new Error('blocked');
    }
  };
  const store = new NotesStore(storage);

  assert.throws(() => store.save('没有保存的新内容'), /便签未保存/);
  assert.equal(store.getText(), '原来的内容');
});
