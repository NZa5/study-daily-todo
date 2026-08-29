import { createTodoWidget } from './widgets/todo-widget.js';
import { createNotesWidget } from './widgets/notes-widget.js';
import { createLinksWidget } from './widgets/links-widget.js';
import { createTimerWidget } from './widgets/timer-widget.js';

export const WIDGET_REGISTRY = Object.freeze([
  Object.freeze({ id: 'todo', title: '待办清单', create: createTodoWidget }),
  Object.freeze({ id: 'notes', title: '便签', create: createNotesWidget }),
  Object.freeze({ id: 'timer', title: '专注计时器', create: createTimerWidget }),
  Object.freeze({ id: 'links', title: '快捷链接', create: createLinksWidget })
]);

export function getWidgetDefinition(id) {
  return WIDGET_REGISTRY.find((widget) => widget.id === id) ?? null;
}
