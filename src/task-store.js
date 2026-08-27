export class TaskStore {
  constructor(storage) {
    this.storage = storage;
    this.tasks = [];
  }

  getTasks() {
    return [];
  }
}
