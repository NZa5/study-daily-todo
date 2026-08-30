import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  LEGACY_THEME_STORAGE_KEY,
  THEME_STORAGE_KEY,
  createBackup,
  parseBackup,
  readThemePreference,
  restoreBackup,
  saveThemePreference
} from '../src/backup-service.js';

function createMemoryStorage(initialValues = {}, { failOnceOnKey = '' } = {}) {
  const values = new Map(Object.entries(initialValues));
  let shouldFail = Boolean(failOnceOnKey);
  let writes = 0;

  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      writes += 1;
      if (shouldFail && key === failOnceOnKey) {
        shouldFail = false;
        throw new Error('blocked');
      }
      values.set(key, value);
    },
    removeItem: (key) => values.delete(key),
    read: (key) => values.get(key) ?? null,
    entries: () => Object.fromEntries(values),
    writeCount: () => writes
  };
}

function createValidBackup() {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: '2026-08-30T00:00:00.000Z',
    data: {
      dashboard: {
        version: 1,
        title: '我的全能中心',
        accent: 'blue',
        widgets: [
          { id: 'todo', visible: true, size: 'medium' },
          { id: 'timer', visible: true, size: 'small' },
          { id: 'notes', visible: false, size: 'medium' },
          { id: 'links', visible: true, size: 'large' }
        ]
      },
      theme: 'dark',
      tasks: [{
        id: 'task-1',
        title: '准备面试讲解',
        category: 'study',
        priority: 'high',
        dueDate: '2026-09-10',
        completed: false,
        createdAt: '2026-08-30T00:00:00.000Z'
      }],
      notes: '保留这条便签',
      links: [{
        id: 'link-1',
        name: 'GitHub 项目',
        url: 'https://github.com/NZa5/study-daily-todo',
        createdAt: '2026-08-30T00:00:00.000Z'
      }],
      timer: { durationMinutes: 45 }
    }
  };
}

test('migrates the legacy theme key and prefers an existing new key', () => {
  const legacyStorage = createMemoryStorage({ [LEGACY_THEME_STORAGE_KEY]: 'dark' });
  assert.equal(readThemePreference(legacyStorage), 'dark');
  assert.equal(legacyStorage.read(THEME_STORAGE_KEY), 'dark');

  const newStorage = createMemoryStorage({
    [THEME_STORAGE_KEY]: 'light',
    [LEGACY_THEME_STORAGE_KEY]: 'dark'
  });
  assert.equal(readThemePreference(newStorage), 'light');
});

test('saves only supported theme values and reports storage errors', () => {
  const storage = createMemoryStorage();
  saveThemePreference(storage, 'dark');
  assert.equal(storage.read(THEME_STORAGE_KEY), 'dark');
  assert.throws(() => saveThemePreference(storage, 'sepia'), /主题/);

  const failingStorage = createMemoryStorage({}, { failOnceOnKey: THEME_STORAGE_KEY });
  assert.throws(() => saveThemePreference(failingStorage, 'light'), /主题未保存/);
});

test('exports all supported data while reducing an active timer to its duration', () => {
  const source = createValidBackup();
  const storage = createMemoryStorage({
    'personal-workbench.dashboard': JSON.stringify(source.data.dashboard),
    [THEME_STORAGE_KEY]: source.data.theme,
    'study-daily-todo.tasks': JSON.stringify(source.data.tasks),
    'personal-workbench.notes': JSON.stringify({ version: 1, text: source.data.notes }),
    'personal-workbench.links': JSON.stringify({ version: 1, links: source.data.links }),
    'personal-workbench.timer': JSON.stringify({
      version: 1,
      state: {
        durationMinutes: 45,
        status: 'running',
        remainingSeconds: 2700,
        endAt: 9_999_999_999_999
      }
    })
  });

  const backup = createBackup(storage, {
    now: () => '2026-08-30T00:00:00.000Z'
  });

  assert.deepEqual(backup, source);
  assert.deepEqual(backup.data.timer, { durationMinutes: 45 });
  assert.equal('status' in backup.data.timer, false);
  assert.equal('endAt' in backup.data.timer, false);
});

test('parses and normalizes a valid backup document', () => {
  const parsed = parseBackup(JSON.stringify(createValidBackup()));

  assert.deepEqual(parsed, createValidBackup());
  assert.notEqual(parsed, createValidBackup());
});

test('rejects wrong formats, versions, unknown widgets, and unsafe links', () => {
  const cases = [
    { mutate: (backup) => { backup.format = 'other'; }, message: /格式/ },
    { mutate: (backup) => { backup.version = 2; }, message: /版本/ },
    { mutate: (backup) => { backup.data.dashboard.widgets[0].id = 'weather'; }, message: /组件/ },
    { mutate: (backup) => { backup.data.links[0].url = 'javascript:alert(1)'; }, message: /链接/ },
    { mutate: (backup) => { backup.data.timer.durationMinutes = 181; }, message: /计时/ }
  ];

  cases.forEach(({ mutate, message }) => {
    const backup = createValidBackup();
    mutate(backup);
    assert.throws(() => parseBackup(JSON.stringify(backup)), message);
  });
});

test('validates the whole backup before writing any imported data', () => {
  const storage = createMemoryStorage({ existing: 'keep' });
  const invalidBackup = createValidBackup();
  invalidBackup.data.notes = 123;

  assert.throws(() => restoreBackup(storage, invalidBackup), /便签/);
  assert.equal(storage.writeCount(), 0);
  assert.deepEqual(storage.entries(), { existing: 'keep' });
});

test('restores every data area and resets the imported timer to idle', () => {
  const storage = createMemoryStorage();
  const backup = createValidBackup();

  restoreBackup(storage, backup);

  assert.deepEqual(JSON.parse(storage.read('personal-workbench.dashboard')), backup.data.dashboard);
  assert.equal(storage.read(THEME_STORAGE_KEY), 'dark');
  assert.deepEqual(JSON.parse(storage.read('study-daily-todo.tasks')), backup.data.tasks);
  assert.deepEqual(JSON.parse(storage.read('personal-workbench.notes')), {
    version: 1,
    text: backup.data.notes
  });
  assert.deepEqual(JSON.parse(storage.read('personal-workbench.links')), {
    version: 1,
    links: backup.data.links
  });
  assert.deepEqual(JSON.parse(storage.read('personal-workbench.timer')), {
    version: 1,
    state: {
      durationMinutes: 45,
      status: 'idle',
      remainingSeconds: 2700,
      endAt: null
    }
  });
});

test('rolls back earlier writes when browser storage fails during import', () => {
  const originals = {
    'personal-workbench.dashboard': 'old-dashboard',
    [THEME_STORAGE_KEY]: 'light',
    'study-daily-todo.tasks': 'old-tasks',
    'personal-workbench.notes': 'old-notes',
    'personal-workbench.links': 'old-links',
    'personal-workbench.timer': 'old-timer'
  };
  const storage = createMemoryStorage(originals, {
    failOnceOnKey: 'personal-workbench.links'
  });

  assert.throws(() => restoreBackup(storage, createValidBackup()), /导入失败/);
  assert.deepEqual(storage.entries(), originals);
});
