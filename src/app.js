import { DashboardStore } from './dashboard-store.js';
import { getWidgetDefinition } from './widget-registry.js';

const THEME_STORAGE_KEY = 'study-daily-todo.theme';
const dashboardStore = new DashboardStore(window.localStorage);
const pageTitle = document.querySelector('#page-title');
const currentDate = document.querySelector('#current-date');
const dashboardGrid = document.querySelector('#dashboard-grid');
const appMessage = document.querySelector('#app-message');
const themeToggle = document.querySelector('#theme-toggle');
const themeLabel = themeToggle.querySelector('.theme-label');

function readTheme() {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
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

  const widgets = config.widgets
    .filter(({ visible }) => visible)
    .map((widgetConfig) => {
      const definition = getWidgetDefinition(widgetConfig.id);

      if (!definition) {
        return null;
      }

      const widget = definition.create({ storage: window.localStorage });
      widget.classList.add('widget-card', `widget-size-${widgetConfig.size}`);
      widget.dataset.widgetId = widgetConfig.id;
      return widget;
    })
    .filter(Boolean);

  dashboardGrid.replaceChildren(...widgets);
}

themeToggle.addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(nextTheme);

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    appMessage.textContent = '';
  } catch {
    appMessage.textContent = '主题已切换，但浏览器没有保存偏好。';
  }
});

applyTheme(readTheme());
renderDashboard();
