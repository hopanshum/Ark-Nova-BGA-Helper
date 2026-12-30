// Works out the opponent's known hand from log events plus manual edits.
import { GAIN, PLAY, COMMIT } from './logParser.js';

export const ADD = 'add';
export const REMOVE = 'remove';
export const CLEAR = 'clear';

const same = (a, b) => a.toLowerCase() === b.toLowerCase();

// Keeps saved events for moves that are no longer in the log.
export function mergeEvents(saved, current) {
  const byMove = new Map();
  const group = (events) => {
    const groups = new Map();
    events.forEach((e) => groups.set(e.move, [...(groups.get(e.move) || []), e]));
    return groups;
  };
  group(saved).forEach((events, move) => byMove.set(move, events));
  group(current).forEach((events, move) => {
    if (events.length >= (byMove.get(move) || []).length) byMove.set(move, events);
  });
  return [...byMove.keys()].sort((a, b) => a - b).flatMap((move) => byMove.get(move));
}

// Each edit stores how many events existed when it was made ("after"). It
// overrides all of those, while later events still apply on top of it.
export function knownHand(events, edits, opponentName) {
  let hand = [];
  let returned = []; // cards whose gain was undone: they left the hand again

  const add = (card) => {
    if (!hand.some((c) => same(c, card))) hand.push(card);
  };
  const remove = (card) => {
    hand = hand.filter((c) => !same(c, card));
  };
  const applyEdits = (position) => {
    edits.filter((e) => e.after === position).forEach((e) => {
      if (e.op === ADD) add(e.card);
      if (e.op === REMOVE) remove(e.card);
      if (e.op === CLEAR) hand = [];
    });
  };

  applyEdits(0);
  events.forEach((event, i) => {
    const isOpponent = event.player === null || event.player === opponentName;
    if (event.type === COMMIT && !event.undone) returned = [];
    if (isOpponent) {
      event.cards.forEach((card) => {
        if (event.type === GAIN && event.undone) returned.push(card);
        if (event.type === GAIN && !event.undone) {
          add(card);
          returned = returned.filter((c) => !same(c, card));
        }
        // An undone play shows a card that is still in hand, unless the
        // card was only gained in the same undone turn.
        if (event.type === PLAY && event.undone && !returned.some((c) => same(c, card))) add(card);
        if (event.type === PLAY && !event.undone) remove(card);
      });
    }
    applyEdits(i + 1);
  });
  return hand;
}
