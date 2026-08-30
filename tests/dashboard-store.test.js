import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DASHBOARD_ACCENTS,
  DASHBOARD_SIZES,
  DASHBOARD_STORAGE_KEY,
  DASHBOARD_TITLE_MAX_LENGTH,
  DashboardStore
} from '../src/dashboard-store.js';

function createMemoryStorage(initialValues = {}) {
  const values = new Map(Object.entries(initialValues));

  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    read: (key) => values.get(key) ?? null
  };
}

test('starts with the default workbench title, accent, and four widgets', () => {
  const store = new DashboardStore(createMemoryStorage());

  assert.deepEqual(store.getConfig(), {
    version: 1,
    title: '我的工作台',
    accent: 'violet',
    widgets: [
      { id: 'todo', visible: true, size: 'large' },
      { id: 'notes', visible: true, size: 'medium' },
      { id: 'timer', visible: true, size: 'small' },
      { id: 'links', visible: true, size: 'large' }
    ]
  });
});

test('exposes the supported customization choices', () => {
  assert.deepEqual(DASHBOARD_ACCENTS, ['violet', 'blue', 'green', 'orange']);
  assert.deepEqual(DASHBOARD_SIZES, ['small', 'medium', 'large']);
  assert.equal(DASHBOARD_TITLE_MAX_LENGTH, 40);
});

test('persists title, accent, visibility, and widget size', () => {
  const storage = createMemoryStorage();
  const store = new DashboardStore(storage);

  store.updateTitle('  我的学习中心  ');
  store.updateAccent('blue');
  store.setWidgetVisibility('notes', false);
  store.setWidgetSize('todo', 'medium');

  const restored = new DashboardStore(storage).getConfig();
  assert.equal(restored.title, '我的学习中心');
  assert.equal(restored.accent, 'blue');
  assert.deepEqual(restored.widgets[0], { id: 'todo', visible: true, size: 'medium' });
  assert.deepEqual(restored.widgets[1], { id: 'notes', visible: false, size: 'medium' });
});

test('moves widgets without crossing the first or last position', () => {
  const store = new DashboardStore(createMemoryStorage());

  assert.equal(store.moveWidget('todo', 'up'), false);
  assert.equal(store.moveWidget('links', 'down'), false);
  assert.equal(store.moveWidget('timer', 'up'), true);
  assert.deepEqual(store.getConfig().widgets.map(({ id }) => id), [
    'todo',
    'timer',
    'notes',
    'links'
  ]);
});

test('allows every widget to be hidden and persists the empty layout', () => {
  const storage = createMemoryStorage();
  const store = new DashboardStore(storage);

  store.getConfig().widgets.forEach(({ id }) => store.setWidgetVisibility(id, false));

  const restored = new DashboardStore(storage).getConfig();
  assert.equal(restored.widgets.every(({ visible }) => !visible), true);
});

test('reset restores layout settings without deleting widget content', () => {
  const storage = createMemoryStorage({
    'personal-workbench.notes': JSON.stringify({ version: 1, text: '保留这条便签' })
  });
  const store = new DashboardStore(storage);
  store.updateTitle('临时名称');
  store.setWidgetVisibility('links', false);

  store.resetLayout();

  assert.equal(store.getConfig().title, '我的工作台');
  assert.equal(store.getConfig().widgets.find(({ id }) => id === 'links').visible, true);
  assert.match(storage.read('personal-workbench.notes'), /保留这条便签/);
});

test('repairs duplicate, unknown, missing, and invalid widget settings', () => {
  const savedConfig = {
    version: 1,
    title: '  工作中心  ',
    accent: 'pink',
    widgets: [
      { id: 'links', visible: false, size: 'tiny' },
      { id: 'links', visible: true, size: 'small' },
      { id: 'weather', visible: true, size: 'large' },
      { id: 'todo', visible: 'yes', size: 'medium' }
    ]
  };
  const storage = createMemoryStorage({
    [DASHBOARD_STORAGE_KEY]: JSON.stringify(savedConfig)
  });

  assert.deepEqual(new DashboardStore(storage).getConfig(), {
    version: 1,
    title: '工作中心',
    accent: 'violet',
    widgets: [
      { id: 'links', visible: false, size: 'large' },
      { id: 'todo', visible: true, size: 'medium' },
      { id: 'notes', visible: true, size: 'medium' },
      { id: 'timer', visible: true, size: 'small' }
    ]
  });
});

test('uses the default config when saved JSON is corrupted', () => {
  const storage = createMemoryStorage({ [DASHBOARD_STORAGE_KEY]: '{bad json' });

  assert.equal(new DashboardStore(storage).getConfig().title, '我的工作台');
});

test('rejects invalid mutations and reports storage failures', () => {
  const store = new DashboardStore(createMemoryStorage());

  assert.throws(() => store.updateTitle('   '), /工作台名称/);
  assert.throws(() => store.updateTitle('很长'.repeat(21)), /40/);
  assert.throws(() => store.updateAccent('pink'), /主题色/);
  assert.throws(() => store.setWidgetVisibility('weather', true), /组件/);
  assert.throws(() => store.setWidgetSize('todo', 'huge'), /尺寸/);
  assert.throws(() => store.moveWidget('todo', 'left'), /移动方向/);

  const failingStorage = {
    getItem: () => null,
    setItem: () => {
      throw new Error('blocked');
    }
  };
  assert.throws(
    () => new DashboardStore(failingStorage).updateTitle('学习中心'),
    /工作台设置未保存/
  );
});
