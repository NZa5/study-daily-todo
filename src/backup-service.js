import {
  DASHBOARD_ACCENTS,
  DASHBOARD_SIZES,
  DASHBOARD_STORAGE_KEY,
  DASHBOARD_TITLE_MAX_LENGTH,
  DashboardStore
} from './dashboard-store.js';
import { TASK_STORAGE_KEY, TaskStore } from './task-store.js';
import { LINKS_STORAGE_KEY, LinksStore } from './widgets/links-widget.js';
import { NOTES_STORAGE_KEY, NotesStore } from './widgets/notes-widget.js';
import { TIMER_STORAGE_KEY, TimerStore } from './widgets/timer-widget.js';

export const BACKUP_FORMAT = 'personal-workbench-backup';
export const BACKUP_VERSION = 1;
export const THEME_STORAGE_KEY = 'personal-workbench.theme';
export const LEGACY_THEME_STORAGE_KEY = 'study-daily-todo.theme';

const THEMES = new Set(['light', 'dark']);
const WIDGET_IDS = new Set(['todo', 'notes', 'timer', 'links']);
const ACCENTS = new Set(DASHBOARD_ACCENTS);
const SIZES = new Set(DASHBOARD_SIZES);
const CATEGORIES = new Set(['study', 'daily']);
const PRIORITIES = new Set(['low', 'medium', 'high']);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const NOTES_MAX_LENGTH = 5000;
const TASK_TITLE_MAX_LENGTH = 80;
const LINK_NAME_MAX_LENGTH = 60;
const LINK_URL_MAX_LENGTH = 2048;
const IMPORT_KEYS = [
  DASHBOARD_STORAGE_KEY,
  THEME_STORAGE_KEY,
  TASK_STORAGE_KEY,
  NOTES_STORAGE_KEY,
  LINKS_STORAGE_KEY,
  TIMER_STORAGE_KEY
];

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isValidDateTime(value) {
  return typeof value === 'string' && value.length > 0 && Number.isFinite(Date.parse(value));
}

function isValidDate(value) {
  if (value === '') {
    return true;
  }

  if (!DATE_PATTERN.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function normalizeDashboard(dashboard) {
  if (!isObject(dashboard) || dashboard.version !== 1) {
    throw new Error('备份中的工作台配置版本不正确');
  }

  const title = typeof dashboard.title === 'string' ? dashboard.title.trim() : '';
  if (!title || title.length > DASHBOARD_TITLE_MAX_LENGTH) {
    throw new Error('备份中的工作台名称不正确');
  }

  if (!ACCENTS.has(dashboard.accent)) {
    throw new Error('备份中的主题色不正确');
  }

  if (!Array.isArray(dashboard.widgets) || dashboard.widgets.length !== WIDGET_IDS.size) {
    throw new Error('备份中的组件配置不完整');
  }

  const seenIds = new Set();
  const widgets = dashboard.widgets.map((widget) => {
    if (
      !isObject(widget)
      || !WIDGET_IDS.has(widget.id)
      || seenIds.has(widget.id)
      || typeof widget.visible !== 'boolean'
      || !SIZES.has(widget.size)
    ) {
      throw new Error('备份中的组件配置不正确');
    }

    seenIds.add(widget.id);
    return { id: widget.id, visible: widget.visible, size: widget.size };
  });

  if (seenIds.size !== WIDGET_IDS.size) {
    throw new Error('备份中的组件配置不完整');
  }

  return { version: 1, title, accent: dashboard.accent, widgets };
}

function normalizeTasks(tasks) {
  if (!Array.isArray(tasks)) {
    throw new Error('备份中的待办数据不正确');
  }

  const seenIds = new Set();
  return tasks.map((task) => {
    const title = typeof task?.title === 'string' ? task.title.trim() : '';
    const dueDate = typeof task?.dueDate === 'string' ? task.dueDate : '';
    if (
      !isObject(task)
      || typeof task.id !== 'string'
      || !task.id
      || seenIds.has(task.id)
      || !title
      || title.length > TASK_TITLE_MAX_LENGTH
      || !CATEGORIES.has(task.category)
      || !PRIORITIES.has(task.priority)
      || !isValidDate(dueDate)
      || typeof task.completed !== 'boolean'
      || !isValidDateTime(task.createdAt)
    ) {
      throw new Error('备份中的待办数据不正确');
    }

    seenIds.add(task.id);
    return {
      id: task.id,
      title,
      category: task.category,
      priority: task.priority,
      dueDate,
      completed: task.completed,
      createdAt: task.createdAt
    };
  });
}

function normalizeNotes(notes) {
  if (typeof notes !== 'string' || notes.length > NOTES_MAX_LENGTH) {
    throw new Error('备份中的便签数据不正确');
  }

  return notes;
}

function normalizeLinks(links) {
  if (!Array.isArray(links)) {
    throw new Error('备份中的快捷链接数据不正确');
  }

  const seenIds = new Set();
  return links.map((link) => {
    const name = typeof link?.name === 'string' ? link.name.trim() : '';
    const url = typeof link?.url === 'string' ? link.url.trim() : '';
    let parsedUrl;
    try {
      parsedUrl = new URL(url);
    } catch {
      throw new Error('备份中的快捷链接地址不正确');
    }

    if (
      !isObject(link)
      || typeof link.id !== 'string'
      || !link.id
      || seenIds.has(link.id)
      || !name
      || name.length > LINK_NAME_MAX_LENGTH
      || !url
      || url.length > LINK_URL_MAX_LENGTH
      || (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:')
      || !isValidDateTime(link.createdAt)
    ) {
      throw new Error('备份中的快捷链接数据不正确');
    }

    seenIds.add(link.id);
    return { id: link.id, name, url, createdAt: link.createdAt };
  });
}

function normalizeTimer(timer) {
  if (
    !isObject(timer)
    || !Number.isInteger(timer.durationMinutes)
    || timer.durationMinutes < 1
    || timer.durationMinutes > 180
  ) {
    throw new Error('备份中的计时器设置不正确');
  }

  return { durationMinutes: timer.durationMinutes };
}

function validateBackupDocument(backup) {
  if (!isObject(backup) || backup.format !== BACKUP_FORMAT) {
    throw new Error('备份文件格式不正确');
  }

  if (backup.version !== BACKUP_VERSION) {
    throw new Error('不支持这个备份文件版本');
  }

  if (!isValidDateTime(backup.exportedAt)) {
    throw new Error('备份文件的导出时间不正确');
  }

  if (!isObject(backup.data)) {
    throw new Error('备份文件缺少工作台数据');
  }

  if (!THEMES.has(backup.data.theme)) {
    throw new Error('备份中的深浅主题不正确');
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: backup.exportedAt,
    data: {
      dashboard: normalizeDashboard(backup.data.dashboard),
      theme: backup.data.theme,
      tasks: normalizeTasks(backup.data.tasks),
      notes: normalizeNotes(backup.data.notes),
      links: normalizeLinks(backup.data.links),
      timer: normalizeTimer(backup.data.timer)
    }
  };
}

export function readThemePreference(storage) {
  try {
    const currentTheme = storage.getItem(THEME_STORAGE_KEY);
    if (THEMES.has(currentTheme)) {
      return currentTheme;
    }

    const legacyTheme = storage.getItem(LEGACY_THEME_STORAGE_KEY);
    if (THEMES.has(legacyTheme)) {
      try {
        storage.setItem(THEME_STORAGE_KEY, legacyTheme);
      } catch {
        // The legacy preference still applies for this page even if migration cannot persist.
      }
      return legacyTheme;
    }
  } catch {
    return 'light';
  }

  return 'light';
}

export function saveThemePreference(storage, theme) {
  if (!THEMES.has(theme)) {
    throw new Error('主题设置不正确');
  }

  try {
    storage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    throw new Error('主题未保存，请检查浏览器设置');
  }
}

export function createBackup(storage, {
  now = () => new Date().toISOString()
} = {}) {
  let tasks;
  try {
    tasks = new TaskStore(storage).getTasks();
  } catch {
    throw new Error('当前待办数据格式异常，无法导出');
  }

  const dashboard = new DashboardStore(storage).getConfig();
  const notes = new NotesStore(storage).getText();
  const links = new LinksStore(storage).getLinks();
  const timer = new TimerStore(storage).getState();
  const backup = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now(),
    data: {
      dashboard,
      theme: readThemePreference(storage),
      tasks,
      notes,
      links,
      timer: { durationMinutes: timer.durationMinutes }
    }
  };

  return validateBackupDocument(backup);
}

export function parseBackup(text) {
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error('备份文件不是有效的 JSON');
  }

  return validateBackupDocument(backup);
}

function createStorageValues(backup) {
  const durationMinutes = backup.data.timer.durationMinutes;
  return new Map([
    [DASHBOARD_STORAGE_KEY, JSON.stringify(backup.data.dashboard)],
    [THEME_STORAGE_KEY, backup.data.theme],
    [TASK_STORAGE_KEY, JSON.stringify(backup.data.tasks)],
    [NOTES_STORAGE_KEY, JSON.stringify({ version: 1, text: backup.data.notes })],
    [LINKS_STORAGE_KEY, JSON.stringify({ version: 1, links: backup.data.links })],
    [TIMER_STORAGE_KEY, JSON.stringify({
      version: 1,
      state: {
        durationMinutes,
        status: 'idle',
        remainingSeconds: durationMinutes * 60,
        endAt: null
      }
    })]
  ]);
}

export function restoreBackup(storage, backupDocument) {
  const backup = validateBackupDocument(backupDocument);
  const nextValues = createStorageValues(backup);
  const previousValues = new Map();

  try {
    IMPORT_KEYS.forEach((key) => previousValues.set(key, storage.getItem(key)));
  } catch {
    throw new Error('无法读取当前工作台数据，导入已取消');
  }

  try {
    nextValues.forEach((value, key) => storage.setItem(key, value));
  } catch {
    let rollbackFailed = false;
    [...previousValues.entries()].reverse().forEach(([key, value]) => {
      try {
        if (value === null) {
          storage.removeItem(key);
        } else {
          storage.setItem(key, value);
        }
      } catch {
        rollbackFailed = true;
      }
    });

    if (rollbackFailed) {
      throw new Error('导入失败，浏览器也无法完整恢复原有数据');
    }
    throw new Error('导入失败，原有工作台数据已恢复');
  }

  return backup;
}
