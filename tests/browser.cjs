// Run a throwaway copy of the real static page in Chrome. No npm dependencies.
'use strict';

const { spawnSync } = require('node:child_process');
const { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');

const chrome = process.env.CHROME_BIN ||
  (process.env.GITHUB_ACTIONS && process.platform === 'linux' ? 'google-chrome' : '');
if (!chrome) {
  console.log('Browser tests skipped. Set CHROME_BIN to a Chrome or Chromium executable to run them.');
  process.exit(0);
}

async function exercise() {
  const $ = (selector) => {
    const element = document.querySelector(selector);
    if (!element) throw new Error('Missing element ' + selector);
    return element;
  };
  const click = (selector) => $(selector).click();
  const enter = (selector, value, event = 'input') => {
    const el = $(selector);
    el.value = value;
    el.dispatchEvent(new Event(event, { bubbles: true }));
  };
  let passed = 0;
  const check = (ok, message) => {
    if (!ok) throw new Error('Check ' + (passed + 1) + ' failed. ' + message);
    passed++;
  };
  const generate = (roll = 0, pick = 0) => {
    const random = Math.random;
    const sequence = [roll, pick];
    Math.random = () => sequence.shift() ?? 0;
    try { click('.pixel-button'); } finally { Math.random = random; }
  };
  const score = () => $('#score').textContent;
  const value = () => $('#compliment').textContent;
  const gain = () => $('#gain').textContent;
  const recall = () => click('#recall');
  const copy = () => click('#copy');
  const stub = writeText => Object.defineProperty(navigator, 'clipboard', { value: {writeText}, configurable: true });
  const start = value();
  check($('#recall').disabled && $('#reset').disabled && $('#copy').disabled, 'nothing to recall');
  generate(.999);
  const best = value();
  check(best.startsWith('PLAYER ONE, ') && gain() === '+99 PTS' && $('#max').textContent === '099', 'default handle and first record');
  check($('#recall').disabled && $('#kind').textContent === 'NEW BEST', 'record already visible');
  generate();
  const second = value();
  check(second !== best && score() === '149' && $('#rarity').textContent === 'RARITY: NICE', 'latest roll');
  check(!$('#recall').disabled, 'enable history');
  generate();
  check(best === value() && gain() === '+50 PTS', 'two rolls can share a template');
  recall();
  check(value() === best && gain() === '99 PTS' && $('#recall').textContent === 'SHOW LATEST', 'identity comes from the roll');
  recall();
  check(gain() === '+50 PTS' && score() === '199', 'latest restored without rescoring');
  enter('#handle', '秋$&<b>é</b>');
  enter('#vibe', 'kind', 'change');
  generate(.999);
  const tie = value();
  check(value().startsWith('秋$&<B>É</B>,') && !document.querySelector('#compliment b'), 'literal handle');
  check(!$('#recall').disabled && $('#kind').textContent === 'LATEST ROLL', 'tie preserves first record');
  let finish;
  stub(() => new Promise(resolve => { finish = resolve; }));
  copy();
  recall();
  finish();
  await Promise.resolve();
  check($('#copy').textContent === 'COPY' && value() === best, 'late completion cannot change feedback on recall');
  let copied;
  stub(async text => { copied = text; });
  copy();
  await Promise.resolve();
  check(copied === best && $('#copy').textContent === 'COPIED!', 'copy recalled record');
  recall();
  check(value() === tie && $('#combo').textContent === 'COMBO x4' && score() === '298', 'unchanged combo');
  check($('#handle').value === '秋$&<b>é</b>' && $('#vibe').value === 'kind', 'draft preserved');
  stub(() => Promise.reject(new Error('unavailable')));
  copy();
  await Promise.resolve();
  check(getSelection().toString() === tie && $('#copy').textContent === 'SELECT TEXT', 'select current text on failure');
  click('#reset');
  check(score() === '000' && $('#max').textContent === '000' && value() === start && !gain(), 'reset scores');
  check($('#recall').disabled && $('#copy').disabled && document.activeElement === $('#handle'), 'reset recall, copy and focus');
  enter('#handle', 'ß'.repeat(24));
  for (let i = 0; i < 20; i++) generate();
  check(score() === '1000' && $('#score-fill').style.width === '100%', 'exact milestone');
  check($('#target').textContent === 'GOALS 1 · NEXT 2000 PTS', 'next goal');
  generate(.999);
  check(score() === '1099' && $('#score-fill').style.width === '9.9%', 'carry into next goal');
  check($('#max').textContent === '099' && $('#recall').disabled && $('#kind').textContent === 'NEW BEST', 'new record');
  for (let i = 0; i < 10; i++) generate(.999);
  check(score() === '2089' && $('#score-fill').style.width === '8.9%' && $('#target').textContent.includes('NEXT 3000'), 'overshoot milestone');
  check(document.documentElement.scrollWidth <= document.documentElement.clientWidth, 'long uppercase expansion fits');
  click('#reset');
  check($('#target').textContent === 'GOALS 0 · NEXT 1000 PTS' && $('#score-fill').style.width === '0%', 'reset milestones');
  return passed;
}

async function report() {
  try {
    const n = await exercise();
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth + 1) {
      throw new Error('Page overflow. Width ' + root.clientWidth + ' content ' + root.scrollWidth);
    }
    if (window.firstPageError) throw new Error(window.firstPageError);
    window.parent.document.body.textContent = 'Checks passed ' + n + ' at ' + window.innerWidth;
  } catch (err) {
    window.parent.document.body.textContent = 'Check failure ' + encodeURIComponent(err.stack || err.message);
  }
}

const root = join(__dirname, '..');
const temp = mkdtempSync(join(tmpdir(), 'static-ui-'));
try {
  for (const file of ["app.js","style.css"]) {
    copyFileSync(join(root, file), join(temp, file));
  }
  const entry = join(temp, 'index.html');
  const html = readFileSync(join(root, 'index.html'), 'utf8')
    .replace('<head>', () => '<head><script>addEventListener("error", e => { window.firstPageError ||= e.message || "Script error"; });</script>')
    .replace('</body>', () => '<script>' + exercise + '\nwindow.addEventListener(\'load\', ' + report + ', { once: true });</script></body>');
  for (const width of [320,768,1280]) {
    // A desktop Chrome window may silently clamp 320px to 500px. A same-origin
    // inline frame gives the page the requested CSS viewport, even on a laptop.
    const escaped = html.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    const frame = '<!doctype html><meta charset="utf-8"><body><iframe width="' +
      width + '" height="900" srcdoc="' + escaped + '"></iframe></body>';
    writeFileSync(entry, width < 500 ? frame : html);
    const result = spawnSync(chrome, [
      '--headless', '--window-size=' + width + ',900', '--no-first-run', '--disable-background-networking', '--disable-sync',
      '--user-data-dir=' + join(temp, 'profile-' + width), '--dump-dom', pathToFileURL(entry).href,
    ], { encoding: 'utf8', timeout: 45000, maxBuffer: 8 * 1024 * 1024 });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error('Chrome exited early. ' + result.stderr.slice(-800));
    const output = result.stdout.match(/<body[^>]*>Checks passed (\d+) at (\d+)\s*<\/body>/);
    if (!output) {
      const error = result.stdout.match(/<body[^>]*>Check failure ([^<]*)<\/body>/);
      throw new Error(error ? decodeURIComponent(error[1].trim()) : 'No test result from Chrome');
    }
    if (Number(output[2]) !== width) {
      throw new Error('Expected viewport ' + width + 'px but got ' + output[2] + 'px');
    }
    console.log('Browser checks passed ' + output[1] + ' at ' + output[2] + 'px');
  }
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
}
