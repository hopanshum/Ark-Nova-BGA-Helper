import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { PANEL_ID, startInGameFrame, reportMissingPanel } from '../scripts/frameGuard.js';

const TABLEVIEW = 'https://boardgamearena.com/tableview?table=1';
const GAME = 'https://boardgamearena.com/1/arknova?table=1';
const ARK = '<div id="logs"></div><div class="player-board-hand"></div>';

const open = (url, body = '') => new JSDOM(`<body>${body}</body>`, { url }).window;
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function run(win) {
  startInGameFrame(win, () => {
    const panel = win.document.createElement('div');
    panel.id = PANEL_ID;
    win.document.body.appendChild(panel);
  });
}
const panels = (win) => win.document.querySelectorAll(`#${PANEL_ID}`).length;

test('normal game page starts straight away', () => {
  const win = open(GAME);
  run(win);
  assert.equal(panels(win), 1);
});

test('tableview starts when the game is already on the page', () => {
  const win = open(TABLEVIEW, ARK);
  run(win);
  assert.equal(panels(win), 1);
});

test('tableview waits for a game that is added later, and starts once', async () => {
  const win = open(TABLEVIEW);
  run(win);
  assert.equal(panels(win), 0);
  win.document.body.insertAdjacentHTML('beforeend', ARK);
  await tick();
  win.document.body.insertAdjacentHTML('beforeend', '<div class="ark-card"></div>');
  await tick();
  assert.equal(panels(win), 1);
});

test('tableview for another game shows no panel', async () => {
  const win = open(TABLEVIEW, '<div id="logs"></div>');
  run(win);
  win.document.body.insertAdjacentHTML('beforeend', '<div class="other"></div>');
  await tick();
  assert.equal(panels(win), 0);
});

test('a game frame shows its panel even if another frame already has one', () => {
  const top = open(TABLEVIEW, '<iframe></iframe>');
  const old = top.frames[0].document;
  const panel = old.createElement('div');
  panel.id = PANEL_ID;
  old.body.appendChild(panel);
  const game = open(GAME);
  run(game);
  assert.equal(panels(game), 1);
});

test('the outer page leaves the panel to the game frame', () => {
  const win = open(TABLEVIEW, `${ARK}<iframe src="${GAME}"></iframe>`);
  run(win);
  assert.equal(panels(win), 0);
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('a missing panel is reported on screen', async () => {
  const win = open(TABLEVIEW, `<iframe src="${GAME}"></iframe>`);
  reportMissingPanel(win, '9.9', 0);
  await wait(1200);
  assert.match(win.document.getElementById('card-tracker-notice').textContent, /v9\.9 is running, but its box is missing/);
  win.close();
});

test('nothing is reported for other games', async () => {
  const win = open(TABLEVIEW, '<iframe src="https://boardgamearena.com/1/chess?table=1"></iframe>');
  reportMissingPanel(win, '9.9', 0);
  await wait(1200);
  assert.equal(win.document.getElementById('card-tracker-notice'), null);
  win.close();
});
