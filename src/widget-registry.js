import { createTodoWidget } from './widgets/todo-widget.js';

function createPlaceholderWidget({ title, description, symbol }) {
  const widget = document.createElement('section');
  widget.setAttribute('aria-label', title);
  widget.className = 'placeholder-widget';

  const mark = document.createElement('div');
  mark.className = 'placeholder-mark';
  mark.setAttribute('aria-hidden', 'true');
  mark.textContent = symbol;

  const content = document.createElement('div');
  const heading = document.createElement('h2');
  heading.className = 'widget-title';
  heading.textContent = title;
  const text = document.createElement('p');
  text.textContent = description;
  const badge = document.createElement('span');
  badge.className = 'coming-soon-badge';
  badge.textContent = '即将开放';

  content.append(heading, text, badge);
  widget.append(mark, content);

  return widget;
}

export const WIDGET_REGISTRY = Object.freeze([
  Object.freeze({ id: 'todo', title: '待办清单', create: createTodoWidget }),
  Object.freeze({
    id: 'notes',
    title: '便签',
    create: () => createPlaceholderWidget({
      title: '便签',
      description: '随手记录灵感、重点和临时信息。',
      symbol: 'N'
    })
  }),
  Object.freeze({
    id: 'timer',
    title: '专注计时器',
    create: () => createPlaceholderWidget({
      title: '专注计时器',
      description: '用专注与休息节奏完成重要事情。',
      symbol: 'T'
    })
  }),
  Object.freeze({
    id: 'links',
    title: '快捷链接',
    create: () => createPlaceholderWidget({
      title: '快捷链接',
      description: '集中保存每天都会打开的网站。',
      symbol: 'L'
    })
  })
]);

export function getWidgetDefinition(id) {
  return WIDGET_REGISTRY.find((widget) => widget.id === id) ?? null;
}
