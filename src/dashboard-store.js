export const DASHBOARD_STORAGE_KEY = 'personal-workbench.dashboard';
export const DASHBOARD_TITLE_MAX_LENGTH = 40;
export const DASHBOARD_ACCENTS = Object.freeze(['violet', 'blue', 'green', 'orange']);
export const DASHBOARD_SIZES = Object.freeze(['small', 'medium', 'large']);

const CONFIG_VERSION = 1;
const ACCENTS = new Set(DASHBOARD_ACCENTS);
const SIZES = new Set(DASHBOARD_SIZES);
const DEFAULT_WIDGETS = [
  { id: 'todo', visible: true, size: 'large' },
  { id: 'notes', visible: true, size: 'medium' },
  { id: 'timer', visible: true, size: 'small' },
  { id: 'links', visible: true, size: 'large' }
];
const DEFAULT_WIDGETS_BY_ID = new Map(DEFAULT_WIDGETS.map((widget) => [widget.id, widget]));

function createDefaultConfig() {
  return {
    version: CONFIG_VERSION,
    title: '我的工作台',
    accent: 'violet',
    widgets: DEFAULT_WIDGETS.map((widget) => ({ ...widget }))
  };
}

function cloneConfig(config) {
  return {
    ...config,
    widgets: config.widgets.map((widget) => ({ ...widget }))
  };
}

function normalizeConfig(savedConfig) {
  if (!savedConfig || typeof savedConfig !== 'object' || savedConfig.version !== CONFIG_VERSION) {
    return createDefaultConfig();
  }

  const defaultConfig = createDefaultConfig();
  const savedTitle = typeof savedConfig.title === 'string' ? savedConfig.title.trim() : '';
  const title = savedTitle && savedTitle.length <= DASHBOARD_TITLE_MAX_LENGTH
    ? savedTitle
    : defaultConfig.title;
  const accent = ACCENTS.has(savedConfig.accent)
    ? savedConfig.accent
    : defaultConfig.accent;
  const widgets = [];
  const seenIds = new Set();

  if (Array.isArray(savedConfig.widgets)) {
    savedConfig.widgets.forEach((savedWidget) => {
      const defaultWidget = DEFAULT_WIDGETS_BY_ID.get(savedWidget?.id);

      if (!defaultWidget || seenIds.has(savedWidget.id)) {
        return;
      }

      seenIds.add(savedWidget.id);
      widgets.push({
        id: savedWidget.id,
        visible: typeof savedWidget.visible === 'boolean'
          ? savedWidget.visible
          : defaultWidget.visible,
        size: SIZES.has(savedWidget.size) ? savedWidget.size : defaultWidget.size
      });
    });
  }

  DEFAULT_WIDGETS.forEach((defaultWidget) => {
    if (!seenIds.has(defaultWidget.id)) {
      widgets.push({ ...defaultWidget });
    }
  });

  return { version: CONFIG_VERSION, title, accent, widgets };
}

export class DashboardStore {
  constructor(storage) {
    this.storage = storage;
    this.config = this.#load();
  }

  getConfig() {
    return cloneConfig(this.config);
  }

  updateTitle(title) {
    const normalizedTitle = String(title ?? '').trim();

    if (!normalizedTitle) {
      throw new Error('工作台名称不能为空');
    }

    if (normalizedTitle.length > DASHBOARD_TITLE_MAX_LENGTH) {
      throw new Error(`工作台名称不能超过 ${DASHBOARD_TITLE_MAX_LENGTH} 个字符`);
    }

    this.#replaceConfig({ ...this.config, title: normalizedTitle });
  }

  updateAccent(accent) {
    if (!ACCENTS.has(accent)) {
      throw new Error('主题色不正确');
    }

    this.#replaceConfig({ ...this.config, accent });
  }

  setWidgetVisibility(id, visible) {
    this.#requireWidget(id);

    if (typeof visible !== 'boolean') {
      throw new Error('组件显示状态不正确');
    }

    this.#replaceConfig({
      ...this.config,
      widgets: this.config.widgets.map((widget) => (
        widget.id === id ? { ...widget, visible } : { ...widget }
      ))
    });
  }

  setWidgetSize(id, size) {
    this.#requireWidget(id);

    if (!SIZES.has(size)) {
      throw new Error('组件尺寸不正确');
    }

    this.#replaceConfig({
      ...this.config,
      widgets: this.config.widgets.map((widget) => (
        widget.id === id ? { ...widget, size } : { ...widget }
      ))
    });
  }

  moveWidget(id, direction) {
    if (direction !== 'up' && direction !== 'down') {
      throw new Error('组件移动方向不正确');
    }

    const currentIndex = this.#requireWidget(id);
    const nextIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;

    if (nextIndex < 0 || nextIndex >= this.config.widgets.length) {
      return false;
    }

    const widgets = this.config.widgets.map((widget) => ({ ...widget }));
    [widgets[currentIndex], widgets[nextIndex]] = [widgets[nextIndex], widgets[currentIndex]];
    this.#replaceConfig({ ...this.config, widgets });

    return true;
  }

  resetLayout() {
    this.#replaceConfig(createDefaultConfig());
  }

  #load() {
    try {
      const rawConfig = this.storage.getItem(DASHBOARD_STORAGE_KEY);
      return rawConfig ? normalizeConfig(JSON.parse(rawConfig)) : createDefaultConfig();
    } catch {
      return createDefaultConfig();
    }
  }

  #replaceConfig(nextConfig) {
    try {
      this.storage.setItem(DASHBOARD_STORAGE_KEY, JSON.stringify(nextConfig));
    } catch {
      throw new Error('工作台设置未保存，请检查浏览器设置');
    }

    this.config = nextConfig;
  }

  #requireWidget(id) {
    const index = this.config.widgets.findIndex((widget) => widget.id === id);

    if (index === -1) {
      throw new Error('组件不存在');
    }

    return index;
  }
}
