import {
  DASHBOARD_ACCENTS,
  DASHBOARD_SIZES,
  DashboardStore
} from './dashboard-store.js';
import {
  createBackup,
  parseBackup,
  readThemePreference,
  restoreBackup,
  saveThemePreference
} from './backup-service.js';
import { getWidgetDefinition } from './widget-registry.js';

const ACCENT_LABELS = Object.freeze({
  violet: '紫罗兰',
  blue: '海蓝',
  green: '青绿',
  orange: '暖橙'
});
const SIZE_LABELS = Object.freeze({
  small: '小',
  medium: '中',
  large: '大'
});

const dashboardStore = new DashboardStore(window.localStorage);
const pageTitle = document.querySelector('#page-title');
const currentDate = document.querySelector('#current-date');
const dashboardGrid = document.querySelector('#dashboard-grid');
const dashboardEmpty = document.querySelector('#dashboard-empty');
const appMessage = document.querySelector('#app-message');
const themeToggle = document.querySelector('#theme-toggle');
const themeLabel = themeToggle.querySelector('.theme-label');
const customizeOpen = document.querySelector('#customize-open');
const emptyCustomizeOpen = document.querySelector('#empty-customize-open');
const customizeDialog = document.querySelector('#customize-dialog');
const customizeClose = document.querySelector('#customize-close');
const customizeDone = document.querySelector('#customize-done');
const titleForm = document.querySelector('#dashboard-title-form');
const titleInput = document.querySelector('#dashboard-title-input');
const accentOptions = document.querySelector('#accent-options');
const widgetSettings = document.querySelector('#widget-settings');
const dashboardReset = document.querySelector('#dashboard-reset');
const backupExport = document.querySelector('#backup-export');
const backupImport = document.querySelector('#backup-import');
const backupFileInput = document.querySelector('#backup-file-input');
const customizeMessage = document.querySelector('#customize-message');
let lastCustomizeTrigger = customizeOpen;

function readTheme() {
  return readThemePreference(window.localStorage);
}

function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  themeToggle.setAttribute('aria-pressed', String(isDark));
  themeToggle.setAttribute('aria-label', isDark ? '切换到浅色模式' : '切换到深色模式');
  themeLabel.textContent = isDark ? '浅色模式' : '深色模式';
}

function formatCurrentDate(date = new Date()) {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  }).format(date);
}

function dateTimeValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function renderDashboard() {
  const config = dashboardStore.getConfig();
  pageTitle.textContent = config.title;
  document.title = `${config.title} · 个人效率中心`;
  document.documentElement.dataset.accent = config.accent;
  currentDate.textContent = formatCurrentDate();
  currentDate.dateTime = dateTimeValue();

  const existingWidgets = new Map(
    [...dashboardGrid.querySelectorAll('[data-widget-id]')]
      .map((widget) => [widget.dataset.widgetId, widget])
  );
  let visibleCount = 0;

  config.widgets.forEach((widgetConfig) => {
    const definition = getWidgetDefinition(widgetConfig.id);
    if (!definition) {
      return;
    }

    const widget = existingWidgets.get(widgetConfig.id)
      ?? definition.create({ storage: window.localStorage });
    widget.classList.add('widget-card');
    DASHBOARD_SIZES.forEach((size) => widget.classList.remove(`widget-size-${size}`));
    widget.classList.add(`widget-size-${widgetConfig.size}`);
    widget.dataset.widgetId = widgetConfig.id;
    widget.hidden = !widgetConfig.visible;
    visibleCount += widgetConfig.visible ? 1 : 0;
    dashboardGrid.append(widget);
  });

  dashboardEmpty.hidden = visibleCount !== 0;
  dashboardGrid.append(dashboardEmpty);
}

function showCustomizeMessage(text = '', state = '') {
  customizeMessage.textContent = text;
  customizeMessage.dataset.state = state;
}

function createAccentOption(accent, selectedAccent) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'accent-option';
  button.dataset.accent = accent;
  button.setAttribute('aria-pressed', String(accent === selectedAccent));
  button.setAttribute('aria-label', `使用${ACCENT_LABELS[accent]}主题色`);

  const swatch = document.createElement('span');
  swatch.className = 'accent-swatch';
  swatch.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.textContent = ACCENT_LABELS[accent];
  button.append(swatch, label);

  button.addEventListener('click', () => {
    applyCustomization(
      () => dashboardStore.updateAccent(accent),
      `已切换为${ACCENT_LABELS[accent]}主题色。`,
      { focusSelector: `.accent-option[data-accent="${accent}"]` }
    );
  });

  return button;
}

function createWidgetSetting(widgetConfig, index, widgetCount) {
  const definition = getWidgetDefinition(widgetConfig.id);
  const row = document.createElement('article');
  row.className = 'widget-setting';
  row.dataset.settingWidgetId = widgetConfig.id;
  row.tabIndex = -1;

  const heading = document.createElement('div');
  heading.className = 'widget-setting-heading';
  const visibilityLabel = document.createElement('label');
  visibilityLabel.className = 'visibility-toggle';
  const visibilityInput = document.createElement('input');
  visibilityInput.type = 'checkbox';
  visibilityInput.checked = widgetConfig.visible;
  visibilityInput.setAttribute('aria-label', `${widgetConfig.visible ? '隐藏' : '显示'}${definition.title}`);
  const visibilityControl = document.createElement('span');
  visibilityControl.className = 'visibility-control';
  visibilityLabel.append(visibilityInput, visibilityControl);

  const title = document.createElement('div');
  const titleText = document.createElement('strong');
  titleText.textContent = definition.title;
  const visibilityStatus = document.createElement('span');
  visibilityStatus.textContent = widgetConfig.visible ? '正在显示' : '已隐藏，内容仍会保留';
  title.append(titleText, visibilityStatus);
  heading.append(visibilityLabel, title);

  visibilityInput.addEventListener('change', () => {
    applyCustomization(
      () => dashboardStore.setWidgetVisibility(widgetConfig.id, visibilityInput.checked),
      visibilityInput.checked ? `${definition.title}已显示。` : `${definition.title}已隐藏，内容仍会保留。`,
      { focusSelector: `[data-setting-widget-id="${widgetConfig.id}"] input[type="checkbox"]` }
    );
  });

  const controls = document.createElement('div');
  controls.className = 'widget-setting-controls';
  const sizeLabel = document.createElement('label');
  sizeLabel.className = 'widget-size-field';
  const sizeText = document.createElement('span');
  sizeText.textContent = '尺寸';
  const sizeSelect = document.createElement('select');
  sizeSelect.setAttribute('aria-label', `${definition.title}尺寸`);
  DASHBOARD_SIZES.forEach((size) => {
    const option = document.createElement('option');
    option.value = size;
    option.textContent = SIZE_LABELS[size];
    option.selected = size === widgetConfig.size;
    sizeSelect.append(option);
  });
  sizeLabel.append(sizeText, sizeSelect);
  sizeSelect.addEventListener('change', () => {
    const selectedSize = sizeSelect.value;
    applyCustomization(
      () => dashboardStore.setWidgetSize(widgetConfig.id, selectedSize),
      `${definition.title}已调整为${SIZE_LABELS[selectedSize]}尺寸。`,
      { focusSelector: `[data-setting-widget-id="${widgetConfig.id}"] select` }
    );
  });

  const moveControls = document.createElement('div');
  moveControls.className = 'move-controls';
  const moveUp = document.createElement('button');
  moveUp.type = 'button';
  moveUp.className = 'move-button';
  moveUp.textContent = '上移';
  moveUp.disabled = index === 0;
  moveUp.setAttribute('aria-label', `上移${definition.title}`);
  const moveDown = document.createElement('button');
  moveDown.type = 'button';
  moveDown.className = 'move-button';
  moveDown.textContent = '下移';
  moveDown.disabled = index === widgetCount - 1;
  moveDown.setAttribute('aria-label', `下移${definition.title}`);
  moveControls.append(moveUp, moveDown);

  moveUp.addEventListener('click', () => {
    applyCustomization(
      () => dashboardStore.moveWidget(widgetConfig.id, 'up'),
      `${definition.title}已上移。`,
      { focusSelector: `[data-setting-widget-id="${widgetConfig.id}"]` }
    );
  });
  moveDown.addEventListener('click', () => {
    applyCustomization(
      () => dashboardStore.moveWidget(widgetConfig.id, 'down'),
      `${definition.title}已下移。`,
      { focusSelector: `[data-setting-widget-id="${widgetConfig.id}"]` }
    );
  });

  controls.append(sizeLabel, moveControls);
  row.append(heading, controls);
  return row;
}

function renderCustomizationPanel({ syncTitle = false } = {}) {
  const config = dashboardStore.getConfig();
  if (syncTitle) {
    titleInput.value = config.title;
    titleInput.removeAttribute('aria-invalid');
  }

  accentOptions.replaceChildren(
    ...DASHBOARD_ACCENTS.map((accent) => createAccentOption(accent, config.accent))
  );
  widgetSettings.replaceChildren(
    ...config.widgets.map((widget, index) => (
      createWidgetSetting(widget, index, config.widgets.length)
    ))
  );
}

function applyCustomization(action, successMessage, {
  syncTitle = false,
  focusSelector = ''
} = {}) {
  try {
    action();
    renderDashboard();
    renderCustomizationPanel({ syncTitle });
    showCustomizeMessage(successMessage, 'success');
    appMessage.textContent = '';
    if (focusSelector) {
      document.querySelector(focusSelector)?.focus();
    }
    return true;
  } catch (error) {
    renderCustomizationPanel();
    showCustomizeMessage(error.message, 'error');
    if (focusSelector) {
      document.querySelector(focusSelector)?.focus();
    }
    return false;
  }
}

function openCustomization(event) {
  lastCustomizeTrigger = event.currentTarget;
  renderCustomizationPanel({ syncTitle: true });
  showCustomizeMessage();
  customizeDialog.showModal();
  window.requestAnimationFrame(() => {
    titleInput.focus();
    titleInput.select();
  });
}

function downloadBackup() {
  try {
    dashboardGrid.querySelectorAll('[data-widget-id]').forEach((widget) => {
      widget.flushPendingChanges?.();
    });
    const backup = createBackup(window.localStorage);
    const content = JSON.stringify(backup, null, 2);
    const blobUrl = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const downloadLink = document.createElement('a');
    downloadLink.href = blobUrl;
    downloadLink.download = `personal-workbench-backup-${backup.exportedAt.slice(0, 10)}.json`;
    downloadLink.hidden = true;
    document.body.append(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 0);
    showCustomizeMessage('备份文件已导出，请妥善保存。', 'success');
  } catch (error) {
    showCustomizeMessage(error.message, 'error');
  }
}

async function importSelectedBackup() {
  const file = backupFileInput.files?.[0];
  if (!file) {
    return;
  }

  try {
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('备份文件不能超过 5 MB');
    }

    const backup = parseBackup(await file.text());
    const confirmed = window.confirm(
      `确定导入“${file.name}”吗？这会覆盖当前工作台的布局、任务、便签、链接和计时器设置。`
    );
    if (!confirmed) {
      showCustomizeMessage('已取消导入，当前数据没有变化。');
      return;
    }

    restoreBackup(window.localStorage, backup);
    showCustomizeMessage('导入成功，正在重新加载工作台。', 'success');
    window.setTimeout(() => window.location.reload(), 250);
  } catch (error) {
    showCustomizeMessage(error.message, 'error');
  } finally {
    backupFileInput.value = '';
  }
}

themeToggle.addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(nextTheme);

  try {
    saveThemePreference(window.localStorage, nextTheme);
    appMessage.textContent = '';
  } catch (error) {
    appMessage.textContent = error.message;
  }
});

customizeOpen.addEventListener('click', openCustomization);
emptyCustomizeOpen.addEventListener('click', openCustomization);
customizeClose.addEventListener('click', () => customizeDialog.close());
customizeDone.addEventListener('click', () => customizeDialog.close());
customizeDialog.addEventListener('close', () => {
  lastCustomizeTrigger?.focus({ preventScroll: true });
});

titleForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const saved = applyCustomization(
    () => dashboardStore.updateTitle(titleInput.value),
    '工作台名称已保存。',
    { syncTitle: true }
  );
  titleInput.setAttribute('aria-invalid', String(!saved));
});

dashboardReset.addEventListener('click', () => {
  if (!window.confirm('确定恢复默认布局吗？任务、便签、链接和计时器内容不会被删除。')) {
    return;
  }

  applyCustomization(
    () => dashboardStore.resetLayout(),
    '已恢复默认布局，组件内容保持不变。',
    { syncTitle: true }
  );
});

backupExport.addEventListener('click', downloadBackup);
backupImport.addEventListener('click', () => backupFileInput.click());
backupFileInput.addEventListener('change', importSelectedBackup);

applyTheme(readTheme());
renderDashboard();
