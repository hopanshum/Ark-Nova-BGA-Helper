import test from 'node:test';
import assert from 'node:assert/strict';
import { readLog } from '../scripts/logParser.js';
import { knownHand } from '../scripts/handTracker.js';
import { StateManager } from '../scripts/stateManager.js';
import { L, makeLog, undone } from './helpers.js';

const hand = (lines, edits = []) => knownHand(readLog(makeLog(lines)).events, edits, 'Opp');

const cases = {
  'snapped card is known': [[[1, L.snap('Opp', 'Cougar')]], ['Cougar']],
  'your own cards are not listed': [[[1, L.snap('Me', 'Cougar')]], []],
  'played cards leave the hand': [[
    [1, L.snap('Opp', 'Cougar')], [1, L.take('Opp', 'Side Entrance')], [1, L.take('Opp', 'Africa')],
    [2, L.playAnimal('Opp', 'Cougar')], [3, L.playSponsor('Opp', 'Side Entrance')], [4, L.playProject('Opp', 'Africa')],
  ], []],
  'buying from the display changes nothing': [[[1, L.buy('Opp', 'Cougar')]], []],
  'undone buy from the display is not listed': [[[1, undone(L.buy('Opp', 'Cougar'))]], []],
  'named draws are known, sources are not': [[
    [1, L.university('Opp', 'Leopard')], [2, L.hunter('Opp', 'Llama')], [3, L.bonus('Opp', 'Sloth Bear')], [4, L.fill('Caracal', 'Indian Peafowl')],
  ], ['Leopard', 'Llama']],
  'card names may contain commas': [[[1, L.take('Opp', 'One, Two')]], ['One, Two']],

  'marking alone is not a card in hand': [[[1, L.mark('Opp', 'Cougar')]], []],
  'marked card discarded by a wave goes to its marker': [[
    [1, L.mark('Opp', 'Cougar')], [2, L.wave('Llama')], [2, L.markGive('Opp', 'Cougar')],
  ], ['Cougar']],
  'marked card discarded by a shark attack goes to its marker': [[
    [1, L.mark('Opp', 'Cougar')], [2, L.shark('Me', 'Llama')], [2, L.markGive('Opp', 'Cougar')],
  ], ['Cougar']],
  'marked card dug away goes to its marker': [[
    [1, L.mark('Opp', 'Cougar')], [2, L.dig('Me', 'Llama')], [2, L.markGive('Opp', 'Cougar')],
  ], ['Cougar']],
  'several marked cards at once': [[[2, L.markGive('Opp', 'Cougar', 'Llama')]], ['Cougar', 'Llama']],
  'your own marked card is not listed': [[[2, L.markGive('Me', 'Cougar')]], []],
  'undone discard of a marked card': [[[1, L.mark('Opp', 'Cougar')], [2, undone(L.markGive('Opp', 'Cougar'))]], []],

  'undone play from hand is known': [[[1, undone(L.playAnimal('Opp', 'Cougar'))]], ['Cougar']],
  'undone snap is not listed': [[[1, undone(L.snap('Opp', 'Cougar'))]], []],
  'snap then play, both undone': [[[1, undone(L.snap('Opp', 'Cougar'))], [2, undone(L.playAnimal('Opp', 'Cougar'))]], []],
  'snap kept, play undone': [[[1, L.snap('Opp', 'Cougar')], [2, undone(L.playAnimal('Opp', 'Cougar'))]], ['Cougar']],
  'undone play, later played for real': [[[1, undone(L.playAnimal('Opp', 'Cougar'))], [2, L.playAnimal('Opp', 'Cougar')]], []],
  'an old undone snap does not hide a later undone play': [[
    [1, undone(L.snap('Opp', 'Cougar'))], [2, L.finish('Opp')], [9, undone(L.playAnimal('Opp', 'Cougar'))],
  ], ['Cougar']],

  'pilfering: card you gave': [[[1, L.pilferYouGive('Cougar')]], ['Cougar']],
  'pilfering: card you got': [[[1, L.snap('Opp', 'Cougar')], [2, L.pilferYouGet('Cougar')]], []],
};
for (const [name, [lines, expected]] of Object.entries(cases)) {
  test(name, () => assert.deepEqual(hand(lines), expected));
}

test('search effect: the source card is not mistaken for the drawn card', () => {
  assert.equal(hand([[1, L.search('Opp', 'Leopard', 'Expert')]])[0], 'Leopard');
  assert.deepEqual(hand([[1, L.search('Opp', 'Leopard', 'Expert')]]), ['Leopard']);
});

function fakeStorage(data = {}) {
  return {
    data,
    get: async (key) => structuredClone(key === null ? data : key in data ? { [key]: data[key] } : {}),
    set: async (items) => { Object.assign(data, structuredClone(items)); },
    remove: async (keys) => keys.forEach((key) => delete data[key]),
  };
}
async function open(storage, table, lines) {
  const state = new StateManager(storage);
  await state.loadTable(table);
  state.updatePlayerNames('Me', 'Opp');
  if (lines) state.updateFromLog(readLog(makeLog(lines)));
  return state;
}
const snap = [1, L.snap('Opp', 'Cougar')];

test('opening a game midway reads the earlier log', async () => {
  assert.deepEqual((await open(fakeStorage(), '1', [snap])).getOpponentTrackedCards(), ['Cougar']);
});

test('refreshing does not double-count or lose anything', async () => {
  const storage = fakeStorage();
  await open(storage, '1', [snap]);
  assert.deepEqual((await open(storage, '1', [snap])).getOpponentTrackedCards(), ['Cougar']);
});

test('revealed cards survive if undone lines vanish on refresh', async () => {
  const storage = fakeStorage();
  await open(storage, '1', [[1, undone(L.playAnimal('Opp', 'Cougar'))]]);
  assert.deepEqual((await open(storage, '1', [[2, L.finish('Opp')]])).getOpponentTrackedCards(), ['Cougar']);
});

test('tables do not share cards', async () => {
  const storage = fakeStorage();
  await open(storage, '1', [snap]);
  assert.deepEqual((await open(storage, '2')).getOpponentTrackedCards(), []);
});

test('manual remove survives log updates and a refresh', async () => {
  const storage = fakeStorage();
  const state = await open(storage, '1', [snap]);
  state.removeOpponentTrackedCard('Cougar');
  state.updateFromLog(readLog(makeLog([snap, [2, L.finish('Opp')]])));
  assert.deepEqual(state.getOpponentTrackedCards(), []);
  assert.deepEqual((await open(storage, '1', [snap, [2, L.finish('Opp')]])).getOpponentTrackedCards(), []);
});

test('manual add stays until the card is really played, in any letter case', async () => {
  const state = await open(fakeStorage(), '1', [snap]);
  state.addOpponentTrackedCard('sloth bear');
  assert.deepEqual(state.getOpponentTrackedCards(), ['Cougar', 'sloth bear']);
  state.updateFromLog(readLog(makeLog([snap, [2, L.playAnimal('Opp', 'Sloth Bear')]])));
  assert.deepEqual(state.getOpponentTrackedCards(), ['Cougar']);
});

test('undoing an older line does not override a manual edit', async () => {
  const state = await open(fakeStorage(), '1', [[1, L.playAnimal('Opp', 'Cougar')]]);
  state.removeOpponentTrackedCard('Cougar');
  state.updateFromLog(readLog(makeLog([[1, undone(L.playAnimal('Opp', 'Cougar'))]])));
  assert.deepEqual(state.getOpponentTrackedCards(), []);
});

test('clear all, then new cards are still tracked', async () => {
  const state = await open(fakeStorage(), '1', [snap]);
  state.clearOpponentTrackedCards();
  state.updateFromLog(readLog(makeLog([snap, [2, L.snap('Opp', 'Llama')]])));
  assert.deepEqual(state.getOpponentTrackedCards(), ['Llama']);
});
