import test from 'node:test';
import assert from 'node:assert/strict';
import { WIDGET_REGISTRY, getWidgetDefinition } from '../src/widget-registry.js';

test('registers the four trusted built-in widgets in default order', () => {
  assert.deepEqual(WIDGET_REGISTRY.map(({ id }) => id), [
    'todo',
    'notes',
    'timer',
    'links'
  ]);
  assert.equal(new Set(WIDGET_REGISTRY.map(({ id }) => id)).size, 4);
});

test('each widget definition has a title and a factory', () => {
  WIDGET_REGISTRY.forEach((widget) => {
    assert.equal(typeof widget.title, 'string');
    assert.ok(widget.title.length > 0);
    assert.equal(typeof widget.create, 'function');
  });
});

test('looks up known widgets and ignores unknown widgets', () => {
  assert.equal(getWidgetDefinition('todo').title, '待办清单');
  assert.equal(getWidgetDefinition('weather'), null);
});
