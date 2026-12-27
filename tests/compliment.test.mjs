import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { runInNewContext } from 'node:vm';

const require = createRequire(import.meta.url);
const { banks, pick, roll, rate, praise, progress } = require('../app.js');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('app.js loads without a DOM', () => {
  assert.equal(typeof document, 'undefined');
  assert.deepEqual(Object.keys(banks).sort(), ['brave', 'chaos', 'craft', 'kind']);
});

test('every bank has three templates, each with one {name} slot', () => {
  for (const [vibe, lines] of Object.entries(banks)) {
    assert.equal(lines.length, 3, `${vibe} should hold 3 templates`);
    for (const line of lines) {
      assert.equal(line.split('{name}').length - 1, 1, `${vibe} template must hold exactly one {name}`);
    }
  }
});

test('flavors in index.html match the banks in app.js', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const options = [...html.matchAll(/<option value="([a-z]+)">/g)].map(m => m[1]).sort();
  assert.deepEqual(options, Object.keys(banks).sort());
});

test('praise fills the slot and uppercases the handle', () => {
  const line = praise('kind', 'ada');
  assert.match(line, /ADA/);
  assert.doesNotMatch(line, /\{name\}/);
  assert.ok(banks.kind.includes(line.replace('ADA', '{name}')));
});

test('praise treats $ patterns in the handle literally', () => {
  const line = praise('craft', '$&');
  assert.match(line, /^\$&, /);
  assert.doesNotMatch(line, /\{name\}/);
});

test('a previous compliment is excluded without changing the bank', () => {
  for (const [vibe, lines] of Object.entries(banks)) {
    for (const line of lines) {
      const previous = line.replace('{name}', 'ADA');
      assert.notEqual(praise(vibe, 'ada', previous), previous);
    }
    assert.equal(lines.length, 3);
  }
});

test('pick always returns a member of the bank', () => {
  for (let i = 0; i < 200; i++) assert.ok(banks.chaos.includes(pick(banks.chaos)));
});

test('roll stays inside the documented 50-99 range', () => {
  for (let i = 0; i < 500; i++) {
    const points = roll();
    assert.ok(Number.isInteger(points) && points >= 50 && points <= 99, `out of range: ${points}`);
  }
});

test('rarity thresholds match the documented tiers', () => {
  assert.equal(rate(50), 'NICE');
  assert.equal(rate(65), 'NICE');
  assert.equal(rate(66), 'RARE');
  assert.equal(rate(85), 'RARE');
  assert.equal(rate(86), 'ULTRA RARE');
  assert.equal(rate(99), 'ULTRA RARE');
});

test('a delayed clipboard result cannot change the next compliment or its copy feedback', async () => {
  const elements = new Map();
  function querySelector(selector) {
    if (!elements.has(selector)) {
      elements.set(selector, {
        value: '', style: {}, focus() { this.focused = true; },
        addEventListener(type, listener) { this[type] = listener; }
      });
    }
    return elements.get(selector);
  }
  let finishCopy;
  const clipboard = {
    writeText() {
      return new Promise((resolve, reject) => { finishCopy = { resolve, reject }; });
    }
  };
  runInNewContext(readFileSync(join(root, 'app.js'), 'utf8'), {
    document: { querySelector }, navigator: { clipboard }, clearTimeout, setTimeout
  });
  querySelector('#vibe').value = 'craft';
  const generate = () => querySelector('#compliment-form').submit({ preventDefault() {} });
  const copy = querySelector('#copy');
  generate();
  for (const outcome of ['resolve', 'reject']) {
    const pending = copy.click();
    generate();
    finishCopy[outcome]();
    await pending;
    assert.equal(copy.textContent, 'COPY');
  }
  const pending = copy.click();
  querySelector('#reset').click();
  finishCopy.resolve();
  await pending;
  assert.equal(copy.textContent, 'COPY');
  assert.equal(copy.disabled, true);
  assert.equal(querySelector('#handle').focused, true);
  assert.equal(querySelector('#score').textContent, '000');
  assert.equal(querySelector('#max').textContent, '000');
  assert.equal(querySelector('#combo').textContent, 'COMBO x0');
  assert.equal(querySelector('#gain').textContent, '');
  assert.equal(querySelector('#score-fill').style.width, '0%');
});

test('the next roll can exclude both the best on screen and the previous roll', () => {
  for (const [vibe, lines] of Object.entries(banks)) {
    const actual = lines.map(line => line.replace('{name}', 'ADA'));
    for (let i = 0; i < actual.length; i++) {
      assert.equal(praise(vibe, 'ada', actual.filter((_, j) => i !== j)), actual[i]);
    }
  }
});

test('every point carries over across the next 20 goals', () => {
  assert.deepEqual(progress(0), { completed: 0, fill: 0, next: 1000 });
  assert.deepEqual(progress(999), { completed: 0, fill: 99.9, next: 1000 });
  assert.deepEqual(progress(1000), { completed: 1, fill: 100, next: 2000 });
  assert.deepEqual(progress(1001), { completed: 1, fill: 0.1, next: 2000 });
  for (let total = 0; total <= 20000; total++) {
    const { completed, fill, next } = progress(total);
    assert.ok(fill >= 0 && fill <= 100);
    assert.ok(total < next && next - total <= 1000);
    assert.equal(completed * 1000 + Math.round(fill * 10) % 1000, total);
  }
});
