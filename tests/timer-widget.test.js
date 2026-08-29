import test from 'node:test';
import assert from 'node:assert/strict';
import { TIMER_STORAGE_KEY, TimerStore } from '../src/widgets/timer-widget.js';

function createMemoryStorage(initialValues = {}) {
  const values = new Map(Object.entries(initialValues));

  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    read: (key) => values.get(key) ?? null
  };
}

function createClock(start = 1_800_000_000_000) {
  let currentTime = start;

  return {
    now: () => currentTime,
    advance: (milliseconds) => {
      currentTime += milliseconds;
    }
  };
}

test('starts with the 25 minute focus preset and can select the 5 minute break', () => {
  const store = new TimerStore(createMemoryStorage());

  assert.deepEqual(store.getState(), {
    durationMinutes: 25,
    status: 'idle',
    remainingSeconds: 1500,
    endAt: null
  });

  assert.deepEqual(store.selectDuration(5), {
    durationMinutes: 5,
    status: 'idle',
    remainingSeconds: 300,
    endAt: null
  });
});

test('accepts only whole durations from 1 to 180 minutes', () => {
  const store = new TimerStore(createMemoryStorage());

  assert.doesNotThrow(() => store.selectDuration(1));
  assert.doesNotThrow(() => store.selectDuration(180));
  [0, 181, 1.5, '25', Number.NaN].forEach((duration) => {
    assert.throws(() => store.selectDuration(duration), /1 到 180/);
  });
});

test('starting saves an absolute target end time', () => {
  const storage = createMemoryStorage();
  const clock = createClock();
  const store = new TimerStore(storage, { now: clock.now });

  const state = store.start();

  assert.equal(state.status, 'running');
  assert.equal(state.remainingSeconds, 1500);
  assert.equal(state.endAt, clock.now() + 1500 * 1000);
  assert.deepEqual(JSON.parse(storage.read(TIMER_STORAGE_KEY)), {
    version: 1,
    state
  });
});

test('pausing calculates and saves the remaining seconds', () => {
  const storage = createMemoryStorage();
  const clock = createClock();
  const store = new TimerStore(storage, { now: clock.now });
  store.start();
  clock.advance(30_000);

  const state = store.pause();

  assert.equal(state.status, 'paused');
  assert.equal(state.remainingSeconds, 1470);
  assert.equal(state.endAt, null);
  assert.equal(JSON.parse(storage.read(TIMER_STORAGE_KEY)).state.remainingSeconds, 1470);
});

test('resuming creates a new target time from the paused remainder', () => {
  const clock = createClock();
  const store = new TimerStore(createMemoryStorage(), { now: clock.now });
  store.start();
  clock.advance(30_000);
  store.pause();
  clock.advance(10_000);

  const state = store.resume();

  assert.equal(state.status, 'running');
  assert.equal(state.remainingSeconds, 1470);
  assert.equal(state.endAt, clock.now() + 1470 * 1000);
});

test('a new store restores a running timer from its target time', () => {
  const storage = createMemoryStorage();
  const clock = createClock();
  const originalStore = new TimerStore(storage, { now: clock.now });
  originalStore.start();
  clock.advance(65_000);

  const restoredStore = new TimerStore(storage, { now: clock.now });

  assert.deepEqual(restoredStore.getState(), {
    durationMinutes: 25,
    status: 'running',
    remainingSeconds: 1435,
    endAt: 1_800_001_500_000
  });
});

test('reaching zero completes the timer without returning a negative value', () => {
  const storage = createMemoryStorage();
  const clock = createClock();
  const store = new TimerStore(storage, { now: clock.now });
  store.selectDuration(1);
  store.start();
  clock.advance(61_000);

  const state = store.getState();

  assert.deepEqual(state, {
    durationMinutes: 1,
    status: 'completed',
    remainingSeconds: 0,
    endAt: null
  });
  assert.equal(JSON.parse(storage.read(TIMER_STORAGE_KEY)).state.status, 'completed');
});

test('reset restores the full currently selected duration', () => {
  const clock = createClock();
  const store = new TimerStore(createMemoryStorage(), { now: clock.now });
  store.selectDuration(5);
  store.start();
  clock.advance(42_000);
  store.pause();

  assert.deepEqual(store.reset(), {
    durationMinutes: 5,
    status: 'idle',
    remainingSeconds: 300,
    endAt: null
  });
});

test('uses defaults for corrupted data and does not mutate state when saving fails', () => {
  const corrupted = createMemoryStorage({ [TIMER_STORAGE_KEY]: '{bad json' });
  assert.equal(new TimerStore(corrupted).getState().durationMinutes, 25);

  const failingStore = new TimerStore({
    getItem: () => null,
    setItem: () => {
      throw new Error('blocked');
    }
  });

  assert.throws(() => failingStore.selectDuration(5), /计时器未保存/);
  assert.equal(failingStore.getState().durationMinutes, 25);
});
