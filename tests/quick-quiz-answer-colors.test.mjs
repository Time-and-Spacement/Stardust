import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('quick quiz wrong answers stay red even while hovered in every theme', () => {
  assert.match(html, /#quizAnswers\s+\.answer\.wrong\s*,\s*#quizAnswers\s+\.answer\.wrong:hover\s*\{[^}]*background:\s*#762d40\s*!important/s);
  assert.match(html, /#quizAnswers\s+\.answer\.wrong\s*,\s*#quizAnswers\s+\.answer\.wrong:hover\s*\{[^}]*border:\s*2px solid #ff839a\s*!important/s);
});

test('quick quiz correct answers stay green even while hovered in every theme', () => {
  assert.match(html, /#quizAnswers\s+\.answer\.correct\s*,\s*#quizAnswers\s+\.answer\.correct:hover\s*\{[^}]*background:\s*#176b45\s*!important/s);
});
