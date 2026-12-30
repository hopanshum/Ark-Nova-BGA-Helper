// Decides which frame shows the tracker. With "all_frames" the script runs in
// both the outer /tableview page and the game's own frame inside it.
//
// A game frame never checks other frames: BGA can swap or hide frames while
// loading, and the one the player ends up seeing must always have the panel.

export const PANEL_ID = 'card-tracker-container';
const NOTICE_ID = 'card-tracker-notice';
const NOTICE_DELAY_MS = 8000;

// /tableview is used by every BGA game, so wait for Ark Nova's own elements.
const ARK_NOVA_SELECTOR = '.player-board-inPlay-sponsors, .player-board-hand, .ark-card';

export function isTableview(win) {
  return win.location.pathname === '/tableview';
}

export function hasArkNovaGame(doc) {
  return Boolean(doc.querySelector('#logs') && doc.querySelector(ARK_NOVA_SELECTOR));
}

function gameFrames(doc) {
  return [...doc.querySelectorAll('iframe')].filter((f) => /\/arknova(mw)?\?/.test(f.src));
}

// Calls start() at most once, in frames that should show the panel.
export function startInGameFrame(win, start) {
  if (!isTableview(win)) {
    start();
    return;
  }

  const tryStart = () => {
    if (!hasArkNovaGame(win.document) || gameFrames(win.document).length > 0) return false;
    start();
    return true;
  };
  if (tryStart()) return;

  const observer = new win.MutationObserver(() => {
    if (tryStart()) observer.disconnect();
  });
  observer.observe(win.document.documentElement, { childList: true, subtree: true });
}

function describeFrame(frame) {
  const size = `${frame.offsetWidth}x${frame.offsetHeight}`;
  try {
    const doc = frame.contentDocument;
    const panel = doc.getElementById(PANEL_ID);
    const box = panel?.getBoundingClientRect();
    const ok = Boolean(box && box.width && frame.offsetWidth);
    return {
      ok,
      text: `${frame.contentWindow.location.pathname} ${size} ${doc.readyState}`
        + ` log:${Boolean(doc.querySelector('#logs'))} ark:${hasArkNovaGame(doc)} box:${Boolean(panel)}`,
    };
  } catch (error) {
    return { ok: false, text: `${size} not readable (${error.name})` };
  }
}

// Runs in the outer page. If a game frame is showing but has no panel, says so
// on screen instead of failing silently.
export function reportMissingPanel(win, version, delay = NOTICE_DELAY_MS) {
  if (!isTableview(win)) return;
  let missingSince = null;
  win.setInterval(() => {
    const frames = gameFrames(win.document).map(describeFrame);
    let notice = win.document.getElementById(NOTICE_ID);
    if (frames.length === 0 || frames.some((f) => f.ok)) {
      missingSince = null;
      notice?.remove();
      return;
    }
    missingSince ??= Date.now();
    if (Date.now() - missingSince < delay) return;
    if (!notice) {
      notice = win.document.createElement('div');
      notice.id = NOTICE_ID;
      notice.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:2147483647;max-width:420px;'
        + 'padding:10px;background:#fff3cd;color:#333;border:1px solid #e0c36a;border-radius:8px;font:12px Arial,sans-serif';
      win.document.body.appendChild(notice);
    }
    notice.textContent = `Ark Nova Helper v${version} is running, but its box is missing. ${frames.map((f) => f.text).join(' | ')}`;
  }, 1000);
}
