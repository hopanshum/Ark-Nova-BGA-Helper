import { mergeEvents, knownHand, ADD, REMOVE, CLEAR } from './handTracker.js';

const KEY_PREFIX = 'table:';
const MAX_TABLES = 30;

// Everything is saved per table, so games never mix.
export class StateManager {
  constructor(storage) {
    this.storage = storage;
    this.tableId = null;
    this.events = [];
    this.edits = [];
    this.playerNames = { yourName: null, opponentName: null };
    this.lineCount = 0;
    this.callbacks = [];
  }

  onStateChange(callback) {
    this.callbacks.push(callback);
  }

  notifyStateChange() {
    this.callbacks.forEach((callback) => callback(this));
  }

  async loadTable(tableId) {
    this.tableId = tableId;
    const key = KEY_PREFIX + tableId;
    const saved = (await this.storage.get(key))[key];
    if (saved) {
      this.events = saved.events;
      this.edits = saved.edits;
    }
    this.notifyStateChange();
  }

  save() {
    const data = { events: this.events, edits: this.edits, savedAt: Date.now() };
    return this.storage.set({ [KEY_PREFIX + this.tableId]: data });
  }

  async removeOldTables() {
    const all = await this.storage.get(null);
    const old = Object.keys(all)
      .filter((key) => key.startsWith(KEY_PREFIX) && key !== KEY_PREFIX + this.tableId)
      .sort((a, b) => all[b].savedAt - all[a].savedAt)
      .slice(MAX_TABLES - 1);
    await this.storage.remove([...old, 'trackerState']); // trackerState: old shared list
  }

  updatePlayerNames(yourName, opponentName) {
    this.playerNames = { yourName, opponentName };
    this.notifyStateChange();
  }

  updateFromLog({ events, lineCount }) {
    const merged = mergeEvents(this.events, events);
    const changed = JSON.stringify(merged) !== JSON.stringify(this.events);
    this.events = merged;
    this.lineCount = lineCount;
    if (changed) this.save();
    this.notifyStateChange();
  }

  edit(op, card) {
    this.edits.push({ op, card, after: this.events.length });
    this.save();
    this.notifyStateChange();
  }

  addOpponentTrackedCard(card) {
    this.edit(ADD, card);
  }

  removeOpponentTrackedCard(card) {
    this.edit(REMOVE, card);
  }

  clearOpponentTrackedCards() {
    this.edit(CLEAR);
  }

  getOpponentName() {
    return this.playerNames.opponentName;
  }

  getYourName() {
    return this.playerNames.yourName;
  }

  getOpponentTrackedCards() {
    return knownHand(this.events, this.edits, this.playerNames.opponentName);
  }
}

export const stateManager = new StateManager(globalThis.chrome?.storage?.local);
