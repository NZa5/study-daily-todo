export const LINKS_STORAGE_KEY = 'personal-workbench.links';

const LINKS_VERSION = 1;
const NAME_MAX_LENGTH = 60;
const URL_MAX_LENGTH = 2048;

function normalizeLinkInput({ name, url }) {
  const normalizedName = String(name ?? '').trim();
  const normalizedUrl = String(url ?? '').trim();

  if (!normalizedName) {
    throw new Error('链接名称不能为空');
  }

  if (normalizedName.length > NAME_MAX_LENGTH) {
    throw new Error(`链接名称不能超过 ${NAME_MAX_LENGTH} 个字符`);
  }

  if (!normalizedUrl) {
    throw new Error('链接地址不能为空');
  }

  if (normalizedUrl.length > URL_MAX_LENGTH) {
    throw new Error('链接地址过长');
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(normalizedUrl);
  } catch {
    throw new Error('链接地址必须以 HTTP 或 HTTPS 开头');
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error('链接地址只允许 HTTP 或 HTTPS');
  }

  return { name: normalizedName, url: normalizedUrl };
}

function cloneLink(link) {
  return { ...link };
}

export class LinksStore {
  constructor(storage, {
    createId = () => crypto.randomUUID(),
    now = () => new Date().toISOString()
  } = {}) {
    this.storage = storage;
    this.createId = createId;
    this.now = now;
    this.links = this.#load();
  }

  getLinks() {
    return this.links.map(cloneLink);
  }

  addLink(input) {
    const normalized = normalizeLinkInput(input);
    const link = {
      id: this.createId(),
      ...normalized,
      createdAt: this.now()
    };

    this.#replaceLinks([...this.links, link]);
    return cloneLink(link);
  }

  updateLink(id, input) {
    const normalized = normalizeLinkInput(input);
    const currentLink = this.links.find((link) => link.id === id);

    if (!currentLink) {
      throw new Error('快捷链接不存在');
    }

    const updatedLink = { ...currentLink, ...normalized };
    this.#replaceLinks(this.links.map((link) => (
      link.id === id ? updatedLink : link
    )));
    return cloneLink(updatedLink);
  }

  deleteLink(id) {
    if (!this.links.some((link) => link.id === id)) {
      throw new Error('快捷链接不存在');
    }

    this.#replaceLinks(this.links.filter((link) => link.id !== id));
  }

  #load() {
    try {
      const rawValue = this.storage.getItem(LINKS_STORAGE_KEY);

      if (!rawValue) {
        return [];
      }

      const savedValue = JSON.parse(rawValue);
      if (savedValue?.version !== LINKS_VERSION || !Array.isArray(savedValue.links)) {
        return [];
      }

      const seenIds = new Set();
      return savedValue.links.flatMap((link) => {
        if (
          !link
          || typeof link.id !== 'string'
          || !link.id
          || seenIds.has(link.id)
          || typeof link.createdAt !== 'string'
        ) {
          return [];
        }

        try {
          const normalized = normalizeLinkInput(link);
          seenIds.add(link.id);
          return [{ id: link.id, ...normalized, createdAt: link.createdAt }];
        } catch {
          return [];
        }
      });
    } catch {
      return [];
    }
  }

  #replaceLinks(nextLinks) {
    try {
      this.storage.setItem(LINKS_STORAGE_KEY, JSON.stringify({
        version: LINKS_VERSION,
        links: nextLinks
      }));
    } catch {
      throw new Error('快捷链接未保存，请检查浏览器设置');
    }

    this.links = nextLinks;
  }
}

export function createLinksWidget({
  storage,
  confirmAction = (message) => window.confirm(message)
}) {
  const store = new LinksStore(storage);
  const widget = document.createElement('section');
  widget.setAttribute('aria-labelledby', 'links-widget-title');
  widget.innerHTML = `
    <header class="widget-header">
      <div>
        <p class="widget-kicker">OPEN & GO</p>
        <h2 id="links-widget-title" class="widget-title">快捷链接</h2>
      </div>
      <span class="widget-status links-count">0 个链接</span>
    </header>
    <form class="links-form" novalidate>
      <label class="field">
        <span>名称</span>
        <input name="name" type="text" maxlength="${NAME_MAX_LENGTH}" placeholder="例如：GitHub" autocomplete="off" required>
      </label>
      <label class="field">
        <span>网址</span>
        <input name="url" type="url" maxlength="${URL_MAX_LENGTH}" placeholder="https://example.com" autocomplete="url" required>
      </label>
      <div class="links-form-actions">
        <button class="add-button links-submit" type="submit">添加链接</button>
        <button class="secondary-button links-cancel" type="button" hidden>取消编辑</button>
      </div>
      <p class="links-message" aria-live="polite"></p>
    </form>
    <ul class="links-list" aria-live="polite"></ul>
  `;

  const form = widget.querySelector('.links-form');
  const nameInput = form.elements.name;
  const urlInput = form.elements.url;
  const submitButton = widget.querySelector('.links-submit');
  const cancelButton = widget.querySelector('.links-cancel');
  const message = widget.querySelector('.links-message');
  const count = widget.querySelector('.links-count');
  const list = widget.querySelector('.links-list');
  let editingId = null;

  function showMessage(text = '', state = '') {
    message.textContent = text;
    message.dataset.state = state;
  }

  function resetForm() {
    editingId = null;
    form.reset();
    submitButton.textContent = '添加链接';
    cancelButton.hidden = true;
    nameInput.removeAttribute('aria-invalid');
    urlInput.removeAttribute('aria-invalid');
  }

  function startEditing(link) {
    editingId = link.id;
    nameInput.value = link.name;
    urlInput.value = link.url;
    submitButton.textContent = '保存修改';
    cancelButton.hidden = false;
    showMessage('正在编辑快捷链接');
    nameInput.focus();
  }

  function render() {
    const links = store.getLinks();
    count.textContent = `${links.length} 个链接`;

    if (links.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'links-empty';
      empty.textContent = '还没有快捷链接，先添加一个常用网站吧。';
      list.replaceChildren(empty);
      return;
    }

    const items = links.map((link) => {
      const item = document.createElement('li');
      item.className = 'link-item';

      const anchor = document.createElement('a');
      anchor.className = 'link-anchor';
      anchor.href = link.url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';

      const mark = document.createElement('span');
      mark.className = 'link-mark';
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = link.name.slice(0, 1).toLocaleUpperCase();

      const details = document.createElement('span');
      details.className = 'link-details';
      const title = document.createElement('strong');
      title.textContent = link.name;
      const address = document.createElement('span');
      address.textContent = new URL(link.url).hostname;
      details.append(title, address);
      anchor.append(mark, details);

      const actions = document.createElement('span');
      actions.className = 'link-actions';
      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'link-action';
      editButton.textContent = '编辑';
      editButton.setAttribute('aria-label', `编辑链接：${link.name}`);
      editButton.addEventListener('click', () => startEditing(link));

      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'link-action is-danger';
      deleteButton.textContent = '删除';
      deleteButton.setAttribute('aria-label', `删除链接：${link.name}`);
      deleteButton.addEventListener('click', () => {
        if (!confirmAction(`确定删除“${link.name}”吗？`)) {
          return;
        }

        try {
          store.deleteLink(link.id);
          if (editingId === link.id) {
            resetForm();
          }
          showMessage('快捷链接已删除', 'success');
          render();
        } catch (error) {
          showMessage(error.message, 'error');
        }
      });

      actions.append(editButton, deleteButton);
      item.append(anchor, actions);
      return item;
    });

    list.replaceChildren(...items);
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    try {
      if (editingId) {
        store.updateLink(editingId, { name: nameInput.value, url: urlInput.value });
        showMessage('快捷链接已更新', 'success');
      } else {
        store.addLink({ name: nameInput.value, url: urlInput.value });
        showMessage('快捷链接已添加', 'success');
      }

      resetForm();
      render();
    } catch (error) {
      showMessage(error.message, 'error');
      nameInput.setAttribute('aria-invalid', String(!nameInput.value.trim()));
      urlInput.setAttribute('aria-invalid', 'true');
    }
  });

  cancelButton.addEventListener('click', () => {
    resetForm();
    showMessage('已取消编辑');
  });

  render();
  return widget;
}
