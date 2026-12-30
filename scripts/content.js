import { injectTrackerUI, renderTrackerUI, showError } from './trackerUI.js';
import { readLog, observeLog } from './logParser.js';
import { updatePlayerNames } from './playerNameParser.js';
import { updateCardTags, observeCards } from './cardTagger.js';
import { stateManager } from './stateManager.js';
import { initReminders } from './reminders';
import { startInGameFrame, reportMissingPanel } from './frameGuard.js';

// BGA fills in the players and boards some time after the page loads.
function waitForGame() {
  return new Promise((resolve) => {
    const check = () => {
      const logsEl = document.querySelector('#logs');
      const ready = logsEl
        && document.querySelector('.player-name')
        && document.querySelector('.player-board-inPlay-sponsors');
      if (ready) resolve(logsEl);
      else setTimeout(check, 250);
    };
    check();
  });
}

async function onStart() {
  stateManager.onStateChange(renderTrackerUI);
  const panel = injectTrackerUI();

  // BGA may rebuild the page while loading, which would remove the panel.
  setInterval(() => {
    if (!panel.isConnected && document.body) document.body.appendChild(panel);
  }, 1000);

  try {
    await track();
  } catch (error) {
    showError(error);
  }
}

async function track() {
  const tableId = new URLSearchParams(window.location.search).get('table');
  await stateManager.loadTable(tableId);
  stateManager.removeOldTables();

  let logsEl = await waitForGame();
  updatePlayerNames();

  const update = () => stateManager.updateFromLog(readLog(logsEl));
  update();
  observeLog(logsEl, update);

  setInterval(() => {
    const current = document.querySelector('#logs');
    if (!current || current === logsEl) return;
    logsEl = current;
    update();
    observeLog(logsEl, update);
  }, 1000);

  updateCardTags();
  observeCards();
  initReminders();
}

function run() {
  reportMissingPanel(window, chrome.runtime.getManifest().version);
  startInGameFrame(window, onStart);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', run);
} else {
  run();
}
