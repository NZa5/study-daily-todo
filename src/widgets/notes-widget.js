export const NOTES_STORAGE_KEY = 'personal-workbench.notes';

const NOTES_VERSION = 1;
const NOTES_MAX_LENGTH = 5000;

export class NotesStore {
  constructor(storage) {
    this.storage = storage;
    this.text = this.#load();
  }

  getText() {
    return this.text;
  }

  save(text) {
    if (typeof text !== 'string') {
      throw new Error('便签内容格式不正确');
    }

    if (text.length > NOTES_MAX_LENGTH) {
      throw new Error(`便签不能超过 ${NOTES_MAX_LENGTH} 个字符`);
    }

    const nextValue = { version: NOTES_VERSION, text };

    try {
      this.storage.setItem(NOTES_STORAGE_KEY, JSON.stringify(nextValue));
    } catch {
      throw new Error('便签未保存，请检查浏览器设置');
    }

    this.text = text;
  }

  clear() {
    this.save('');
  }

  #load() {
    try {
      const rawValue = this.storage.getItem(NOTES_STORAGE_KEY);

      if (!rawValue) {
        return '';
      }

      const savedValue = JSON.parse(rawValue);
      if (savedValue?.version !== NOTES_VERSION || typeof savedValue.text !== 'string') {
        return '';
      }

      return savedValue.text.slice(0, NOTES_MAX_LENGTH);
    } catch {
      return '';
    }
  }
}

export function createNotesWidget({
  storage,
  confirmAction = (message) => window.confirm(message),
  schedule = window.setTimeout.bind(window),
  cancelSchedule = window.clearTimeout.bind(window)
}) {
  const store = new NotesStore(storage);
  const widget = document.createElement('section');
  widget.setAttribute('aria-labelledby', 'notes-widget-title');
  widget.innerHTML = `
    <header class="widget-header">
      <div>
        <p class="widget-kicker">CAPTURE & REMEMBER</p>
        <h2 id="notes-widget-title" class="widget-title">便签</h2>
      </div>
      <span class="widget-status notes-count" aria-live="polite">0 字</span>
    </header>
    <label class="notes-editor">
      <span class="visually-hidden">便签内容</span>
      <textarea maxlength="${NOTES_MAX_LENGTH}" placeholder="记录灵感、重点或稍后要处理的事情……"></textarea>
    </label>
    <footer class="notes-footer">
      <p class="notes-save-status" aria-live="polite">内容会自动保存在当前浏览器中</p>
      <button class="secondary-button notes-clear" type="button">清空便签</button>
    </footer>
  `;

  const textarea = widget.querySelector('textarea');
  const count = widget.querySelector('.notes-count');
  const status = widget.querySelector('.notes-save-status');
  const clearButton = widget.querySelector('.notes-clear');
  let saveTimer = null;

  function renderText(text) {
    textarea.value = text;
    count.textContent = `${text.length} 字`;
    clearButton.disabled = text.length === 0;
  }

  function saveCurrentText({ throwOnError = false } = {}) {
    saveTimer = null;

    try {
      store.save(textarea.value);
      status.textContent = '已自动保存';
      status.dataset.state = 'saved';
    } catch (error) {
      status.textContent = error.message;
      status.dataset.state = 'error';
      if (throwOnError) {
        throw error;
      }
    }
  }

  textarea.addEventListener('input', () => {
    count.textContent = `${textarea.value.length} 字`;
    clearButton.disabled = textarea.value.length === 0;
    status.textContent = '正在保存…';
    status.dataset.state = 'pending';

    if (saveTimer !== null) {
      cancelSchedule(saveTimer);
    }

    saveTimer = schedule(saveCurrentText, 400);
  });

  textarea.addEventListener('blur', () => {
    if (saveTimer !== null) {
      cancelSchedule(saveTimer);
      saveCurrentText();
    }
  });

  widget.flushPendingChanges = () => {
    if (saveTimer === null) {
      return;
    }

    cancelSchedule(saveTimer);
    saveCurrentText({ throwOnError: true });
  };

  clearButton.addEventListener('click', () => {
    if (textarea.value && !confirmAction('确定清空便签吗？')) {
      return;
    }

    if (saveTimer !== null) {
      cancelSchedule(saveTimer);
      saveTimer = null;
    }

    try {
      store.clear();
      renderText('');
      status.textContent = '便签已清空';
      status.dataset.state = 'saved';
    } catch (error) {
      status.textContent = error.message;
      status.dataset.state = 'error';
    }
  });

  renderText(store.getText());
  return widget;
}
