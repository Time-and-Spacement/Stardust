import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('toast uses semantic surface and foreground tokens instead of fixed colors', () => {
  const rules = [...html.matchAll(/\.toast\\s*\\{([^}]*)\\}/g)];
  assert.ok(rules.length > 0, 'toast CSS rule should exist');
  const css = rules.at(-1)[1];
  assert.match(css, /background\\s*:\\s*var\\(--panel2\\)/);
  assert.match(css, /color\\s*:\\s*var\\(--text\\)/);
  assert.match(css, /border\\s*:\\s*1px solid var\\(--line\\)/);
});

test('all four Stardust themes define the tokens used by toast', () => {
  for (const theme of ['cosmic-dark', 'cosmic-bright', 'nature-dark', 'nature-bright']) {
    const selector = new RegExp('html\\\\[data-stardust-theme="' + theme + '"\\\\]\\\\s+body\\\\s*\\\\{([^}]*)\\\\}');
    const match = html.match(selector);
    assert.ok(match, theme + ' theme variables should exist');
    for (const token of ['--panel2:', '--text:', '--line:']) {
      assert.ok(match[1].includes(token), theme + ' should define ' + token);
    }
  }
});
