export const TIMER_STORAGE_KEY = 'personal-workbench.timer';

const TIMER_VERSION = 1;
const DEFAULT_DURATION_MINUTES = 25;
const MIN_DURATION_MINUTES = 1;
const MAX_DURATION_MINUTES = 180;
const TIMER_STATUSES = new Set(['idle', 'running', 'paused', 'completed']);

function validateDuration(durationMinutes) {
  if (
    !Number.isInteger(durationMinutes)
    || durationMinutes < MIN_DURATION_MINUTES
    || durationMinutes > MAX_DURATION_MINUTES
  ) {
    throw new Error('计时时长必须是 1 到 180 分钟的整数');
  }
}

function createIdleState(durationMinutes = DEFAULT_DURATION_MINUTES) {
  return {
    durationMinutes,
    status: 'idle',
    remainingSeconds: durationMinutes * 60,
    endAt: null
  };
}

function cloneState(state) {
  return { ...state };
}

function calculateRemainingSeconds(endAt, currentTime) {
  return Math.max(0, Math.ceil((endAt - currentTime) / 1000));
}

function normalizeSavedState(savedState) {
  if (!savedState || !TIMER_STATUSES.has(savedState.status)) {
    return null;
  }

  try {
    validateDuration(savedState.durationMinutes);
  } catch {
    return null;
  }

  const fullDurationSeconds = savedState.durationMinutes * 60;

  if (savedState.status === 'running') {
    if (!Number.isFinite(savedState.endAt) || savedState.endAt <= 0) {
      return null;
    }

    return {
      durationMinutes: savedState.durationMinutes,
      status: 'running',
      remainingSeconds: fullDurationSeconds,
      endAt: savedState.endAt
    };
  }

  if (savedState.status === 'paused') {
    if (
      !Number.isInteger(savedState.remainingSeconds)
      || savedState.remainingSeconds <= 0
      || savedState.remainingSeconds > fullDurationSeconds
    ) {
      return null;
    }

    return {
      durationMinutes: savedState.durationMinutes,
      status: 'paused',
      remainingSeconds: savedState.remainingSeconds,
      endAt: null
    };
  }

  if (savedState.status === 'completed') {
    return {
      durationMinutes: savedState.durationMinutes,
      status: 'completed',
      remainingSeconds: 0,
      endAt: null
    };
  }

  return createIdleState(savedState.durationMinutes);
}

export class TimerStore {
  constructor(storage, { now = () => Date.now() } = {}) {
    this.storage = storage;
    this.now = now;
    this.state = this.#load();
  }

  getState(currentTime = this.now()) {
    if (this.state.status !== 'running') {
      return cloneState(this.state);
    }

    const remainingSeconds = calculateRemainingSeconds(this.state.endAt, currentTime);
    if (remainingSeconds === 0) {
      return this.#replaceState({
        durationMinutes: this.state.durationMinutes,
        status: 'completed',
        remainingSeconds: 0,
        endAt: null
      });
    }

    return {
      ...this.state,
      remainingSeconds
    };
  }

  selectDuration(durationMinutes) {
    validateDuration(durationMinutes);
    return this.#replaceState(createIdleState(durationMinutes));
  }

  start(currentTime = this.now()) {
    const currentState = this.getState(currentTime);
    if (currentState.status === 'running') {
      return currentState;
    }

    const remainingSeconds = currentState.status === 'paused'
      ? currentState.remainingSeconds
      : currentState.durationMinutes * 60;

    return this.#replaceState({
      durationMinutes: currentState.durationMinutes,
      status: 'running',
      remainingSeconds,
      endAt: currentTime + remainingSeconds * 1000
    });
  }

  pause(currentTime = this.now()) {
    const currentState = this.getState(currentTime);
    if (currentState.status !== 'running') {
      return currentState;
    }

    return this.#replaceState({
      durationMinutes: currentState.durationMinutes,
      status: 'paused',
      remainingSeconds: currentState.remainingSeconds,
      endAt: null
    });
  }

  resume(currentTime = this.now()) {
    const currentState = this.getState(currentTime);
    if (currentState.status !== 'paused') {
      return currentState;
    }

    return this.#replaceState({
      durationMinutes: currentState.durationMinutes,
      status: 'running',
      remainingSeconds: currentState.remainingSeconds,
      endAt: currentTime + currentState.remainingSeconds * 1000
    });
  }

  reset() {
    return this.#replaceState(createIdleState(this.state.durationMinutes));
  }

  #load() {
    try {
      const rawValue = this.storage.getItem(TIMER_STORAGE_KEY);
      if (!rawValue) {
        return createIdleState();
      }

      const savedValue = JSON.parse(rawValue);
      if (savedValue?.version !== TIMER_VERSION) {
        return createIdleState();
      }

      return normalizeSavedState(savedValue.state) ?? createIdleState();
    } catch {
      return createIdleState();
    }
  }

  #replaceState(nextState) {
    try {
      this.storage.setItem(TIMER_STORAGE_KEY, JSON.stringify({
        version: TIMER_VERSION,
        state: nextState
      }));
    } catch {
      throw new Error('计时器未保存，请检查浏览器设置');
    }

    this.state = nextState;
    return cloneState(nextState);
  }
}

function formatRemainingTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function createTimerWidget({
  storage,
  scheduleInterval = window.setInterval.bind(window),
  cancelInterval = window.clearInterval.bind(window)
}) {
  const store = new TimerStore(storage);
  const widget = document.createElement('section');
  widget.setAttribute('aria-labelledby', 'timer-widget-title');
  widget.innerHTML = `
    <header class="widget-header">
      <div>
        <p class="widget-kicker">FOCUS & FLOW</p>
        <h2 id="timer-widget-title" class="widget-title">专注计时器</h2>
      </div>
      <span class="widget-status timer-status" aria-live="polite">准备开始</span>
    </header>
    <div class="timer-content">
      <div class="timer-dial" aria-label="剩余时间">
        <strong class="timer-time" role="timer">25:00</strong>
        <span class="timer-duration">共 25 分钟</span>
      </div>
      <div class="timer-settings">
        <div class="timer-presets" aria-label="计时预设">
          <button type="button" class="timer-preset" data-duration="25">25 分钟专注</button>
          <button type="button" class="timer-preset" data-duration="5">5 分钟休息</button>
        </div>
        <form class="timer-custom-form" novalidate>
          <label class="field">
            <span>自定义分钟</span>
            <input name="duration" type="number" min="${MIN_DURATION_MINUTES}" max="${MAX_DURATION_MINUTES}" step="1" inputmode="numeric" placeholder="1–180">
          </label>
          <button type="submit" class="secondary-button">应用</button>
        </form>
      </div>
    </div>
    <div class="timer-actions">
      <button type="button" class="add-button timer-primary">开始</button>
      <button type="button" class="secondary-button timer-reset">重置</button>
    </div>
    <p class="timer-message" aria-live="polite">选择时长后开始，刷新页面也能继续计时。</p>
  `;

  const status = widget.querySelector('.timer-status');
  const time = widget.querySelector('.timer-time');
  const duration = widget.querySelector('.timer-duration');
  const dial = widget.querySelector('.timer-dial');
  const presetButtons = [...widget.querySelectorAll('.timer-preset')];
  const customForm = widget.querySelector('.timer-custom-form');
  const durationInput = customForm.elements.duration;
  const primaryButton = widget.querySelector('.timer-primary');
  const resetButton = widget.querySelector('.timer-reset');
  const message = widget.querySelector('.timer-message');
  let intervalId = null;

  function showMessage(text, state = '') {
    message.textContent = text;
    message.dataset.state = state;
  }

  function stopTicker() {
    if (intervalId !== null) {
      cancelInterval(intervalId);
      intervalId = null;
    }
  }

  function startTicker() {
    if (intervalId === null) {
      intervalId = scheduleInterval(render, 1000);
    }
  }

  function render() {
    let state;
    try {
      state = store.getState();
    } catch (error) {
      stopTicker();
      showMessage(error.message, 'error');
      return;
    }

    const fullDurationSeconds = state.durationMinutes * 60;
    const progress = fullDurationSeconds === 0
      ? 0
      : state.remainingSeconds / fullDurationSeconds;

    time.textContent = formatRemainingTime(state.remainingSeconds);
    duration.textContent = `共 ${state.durationMinutes} 分钟`;
    dial.style.setProperty('--timer-progress', `${progress * 360}deg`);
    presetButtons.forEach((button) => {
      button.setAttribute('aria-pressed', String(Number(button.dataset.duration) === state.durationMinutes));
    });

    if (state.status === 'running') {
      status.textContent = '正在计时';
      primaryButton.textContent = '暂停';
      startTicker();
    } else if (state.status === 'paused') {
      status.textContent = '已暂停';
      primaryButton.textContent = '继续';
      stopTicker();
    } else if (state.status === 'completed') {
      status.textContent = '本轮完成';
      primaryButton.textContent = '再来一次';
      stopTicker();
      showMessage('本轮计时已完成，可以休息一下。', 'success');
    } else {
      status.textContent = '准备开始';
      primaryButton.textContent = '开始';
      stopTicker();
    }

    resetButton.disabled = state.status === 'idle'
      && state.remainingSeconds === fullDurationSeconds;
  }

  function selectDuration(durationMinutes, successMessage) {
    try {
      store.selectDuration(durationMinutes);
      durationInput.value = '';
      showMessage(successMessage, 'success');
      render();
    } catch (error) {
      showMessage(error.message, 'error');
    }
  }

  presetButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const durationMinutes = Number(button.dataset.duration);
      const label = durationMinutes === 25 ? '专注' : '休息';
      selectDuration(durationMinutes, `已选择 ${durationMinutes} 分钟${label}计时。`);
    });
  });

  customForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const durationMinutes = Number(durationInput.value);
    selectDuration(durationMinutes, `已设置 ${durationMinutes} 分钟计时。`);
  });

  primaryButton.addEventListener('click', () => {
    try {
      const currentState = store.getState();
      if (currentState.status === 'running') {
        store.pause();
        showMessage('计时已暂停，剩余时间已保存。');
      } else if (currentState.status === 'paused') {
        store.resume();
        showMessage('继续计时。', 'success');
      } else {
        store.start();
        showMessage('计时已开始，可以专心处理眼前的事情。', 'success');
      }
      render();
    } catch (error) {
      showMessage(error.message, 'error');
    }
  });

  resetButton.addEventListener('click', () => {
    try {
      store.reset();
      showMessage('计时已重置。');
      render();
    } catch (error) {
      showMessage(error.message, 'error');
    }
  });

  render();
  return widget;
}
