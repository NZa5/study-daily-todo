export const TASK_STORAGE_KEY = 'study-daily-todo.tasks';

const CATEGORIES = new Set(['study', 'daily']);

export class TaskStore {
  constructor(storage) {
    this.storage = storage;
    this.tasks = this.#load();
  }

  getTasks(filter = 'all') {
    const matches = {
      all: () => true,
      active: (task) => !task.completed,
      completed: (task) => task.completed,
      study: (task) => task.category === 'study',
      daily: (task) => task.category === 'daily'
    }[filter] ?? (() => true);

    return this.tasks.filter(matches).map((task) => ({ ...task }));
  }

  addTask({ title, category }) {
    const normalizedTitle = String(title ?? '').trim();

    if (!normalizedTitle) {
      throw new Error('任务名称不能为空');
    }

    if (!CATEGORIES.has(category)) {
      throw new Error('任务类别不正确');
    }

    const task = {
      id: crypto.randomUUID(),
      title: normalizedTitle,
      category,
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

      return Array.isArray(tasks) ? tasks : [];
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
