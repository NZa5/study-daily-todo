import test from 'node:test';
import assert from 'node:assert/strict';
import { LINKS_STORAGE_KEY, LinksStore } from '../src/widgets/links-widget.js';

function createMemoryStorage(initialValues = {}) {
  const values = new Map(Object.entries(initialValues));

  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    read: (key) => values.get(key) ?? null
  };
}

function createStore(storage = createMemoryStorage()) {
  return new LinksStore(storage, {
    createId: () => 'link-1',
    now: () => '2026-08-29T12:00:00.000Z'
  });
}

test('new links store starts with an empty list', () => {
  assert.deepEqual(createStore().getLinks(), []);
});

test('adds a trimmed link and persists its metadata', () => {
  const storage = createMemoryStorage();
  const store = createStore(storage);

  const link = store.addLink({
    name: '  GitHub 项目  ',
    url: '  https://github.com/NZa5/study-daily-todo  '
  });

  assert.deepEqual(link, {
    id: 'link-1',
    name: 'GitHub 项目',
    url: 'https://github.com/NZa5/study-daily-todo',
    createdAt: '2026-08-29T12:00:00.000Z'
  });
  assert.deepEqual(JSON.parse(storage.read(LINKS_STORAGE_KEY)), {
    version: 1,
    links: [link]
  });
});

test('accepts HTTP and HTTPS but rejects empty and unsafe addresses', () => {
  const store = createStore();

  assert.doesNotThrow(() => store.addLink({ name: '本地页面', url: 'http://127.0.0.1:4173/' }));
  assert.throws(() => store.addLink({ name: ' ', url: 'https://example.com' }), /名称/);
  assert.throws(() => store.addLink({ name: '示例', url: ' ' }), /地址/);
  assert.throws(() => store.addLink({ name: '示例', url: 'example.com' }), /HTTP/);
  assert.throws(() => store.addLink({ name: '脚本', url: 'javascript:alert(1)' }), /HTTP/);
  assert.throws(() => store.addLink({ name: '数据', url: 'data:text/html,test' }), /HTTP/);
  assert.throws(() => store.addLink({ name: '文件', url: 'file:///C:/test.txt' }), /HTTP/);
});

test('edits a link without replacing its id or creation time', () => {
  const store = createStore();
  const original = store.addLink({ name: '文档', url: 'https://example.com/old' });

  const updated = store.updateLink(original.id, {
    name: '  新文档  ',
    url: ' https://example.com/new '
  });

  assert.deepEqual(updated, {
    ...original,
    name: '新文档',
    url: 'https://example.com/new'
  });
  assert.deepEqual(store.getLinks(), [updated]);
});

test('deletes a saved link', () => {
  const store = createStore();
  const link = store.addLink({ name: '删除示例', url: 'https://example.com' });

  store.deleteLink(link.id);

  assert.deepEqual(store.getLinks(), []);
});

test('uses an empty list for corrupted data and reports storage failures', () => {
  const corrupted = createMemoryStorage({ [LINKS_STORAGE_KEY]: '{bad json' });
  const invalid = createMemoryStorage({
    [LINKS_STORAGE_KEY]: JSON.stringify({ version: 1, links: 'not-an-array' })
  });
  assert.deepEqual(createStore(corrupted).getLinks(), []);
  assert.deepEqual(createStore(invalid).getLinks(), []);

  const failingStore = createStore({
    getItem: () => null,
    setItem: () => {
      throw new Error('blocked');
    }
  });
  assert.throws(
    () => failingStore.addLink({ name: '无法保存', url: 'https://example.com' }),
    /快捷链接未保存/
  );
  assert.deepEqual(failingStore.getLinks(), []);
});
