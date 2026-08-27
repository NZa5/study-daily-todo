export const TASK_STORAGE_KEY = 'study-daily-todo.tasks';

const CATEGORIES = new Set(['study', 'daily']);
const PRIORITIES = new Set(['low', 'medium', 'high']);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function normalizeTask(task) {
  return {
    ...task,
    priority: PRIORITIES.has(task.priority) ? task.priority : 'medium',
    dueDate: typeof task.dueDate === 'string' ? task.dueDate : ''
  };
}

export class TaskStore {
  constructor(storage) {
    this.storage = storage;
    this.tasks = this.#load();
  }

  getTasks(filter = 'all', searchTerm = '') {
    const matches = {
      all: () => true,
      active: (task) => !task.completed,
      completed: (task) => task.completed,
      study: (task) => task.category === 'study',
      daily: (task) => task.category === 'daily'
    }[filter] ?? (() => true);
    const query = String(searchTerm ?? '').trim().toLocaleLowerCase();

    return this.tasks
      .filter(matches)
      .filter((task) => task.title.toLocaleLowerCase().includes(query))
      .map((task) => ({ ...task }));
  }

  getStats() {
    const total = this.tasks.length;
    const completed = this.tasks.filter((task) => task.completed).length;
    const active = total - completed;
    const completionRate = total === 0 ? 0 : Math.round((completed / total) * 100);

    return { total, active, completed, completionRate };
  }

  addTask({ title, category, priority = 'medium', dueDate = '' }) {
    const normalizedTitle = String(title ?? '').trim();
    const normalizedDueDate = String(dueDate ?? '').trim();

    if (!normalizedTitle) {
      throw new Error('任务名称不能为空');
    }

    if (!CATEGORIES.has(category)) {
      throw new Error('任务类别不正确');
    }

    if (!PRIORITIES.has(priority)) {
      throw new Error('任务优先级不正确');
    }

    if (normalizedDueDate && !DATE_PATTERN.test(normalizedDueDate)) {
      throw new Error('截止日期格式不正确');
    }

    const task = {
      id: crypto.randomUUID(),
      title: normalizedTitle,
      category,
      priority,
      dueDate: normalizedDueDate,
      completed: false,
      createdAt: new Date().toISOString()
    };

    this.#replaceTasks([task, ...this.tasks]);

    return { ...task };
  }

  toggleTask(id) {
    const nextTasks = this.tasks.map((task) => {
      if (task.id !== id) {
        return task;
      }

      return { ...task, completed: !task.completed };
    });
    this.#replaceTasks(nextTasks);
  }

  deleteTask(id) {
    this.#replaceTasks(this.tasks.filter((task) => task.id !== id));
  }

  #load() {
    try {
      const rawTasks = this.storage.getItem(TASK_STORAGE_KEY);
      const tasks = rawTasks ? JSON.parse(rawTasks) : [];

      return Array.isArray(tasks) ? tasks.map(normalizeTask) : [];
    } catch {
      return [];
    }
  }

  #replaceTasks(nextTasks) {
    try {
      this.storage.setItem(TASK_STORAGE_KEY, JSON.stringify(nextTasks));
    } catch {
      throw new Error('任务未保存，请检查浏览器设置');
    }

    this.tasks = nextTasks;
  }
}
