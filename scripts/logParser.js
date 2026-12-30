// Reads BGA's log. Wording comes from BGA's Ark Nova language file
// (lang_arknova.js), e.g. "${player_name} snaps ${card_names} from the display".
//
// "plays" means from hand; cards bought from the display say "buys" instead.

export const GAIN = 'gain'; // a named card enters a player's hand
export const PLAY = 'play'; // a named card leaves a player's hand
export const COMMIT = 'commit'; // an action was finished for good

// @P = player name, @C = one or more card names.
const patterns = [
  [/^@P snaps @C from the display/, GAIN],
  [/^@P takes @C in reputation range from the display/, GAIN],
  [/^@P takes @C from the display \(/, GAIN], // sponsor / animal / sea animal magnet
  [/^@P draws @C sponsor card\(s\) from the deck/, GAIN], // map 8
  [/^@P draws @C animal card from the deck/, GAIN], // Waza Special Assignment
  [/^@P draws 1 .*card.*: @C/, GAIN], // university, monkey gang, icon search
  [/^@P keeps @C card/, GAIN], // hunter, scuba dive
  [/^@P adds @C conservation project to their hand/, GAIN], // dominance
  [/^@C (?:is|are) not discarded and given to @P \(Mark effect\)/, GAIN],
  [/^@P plays a new conservation project: @C/, PLAY],
  [/^@P plays @C/, PLAY],
  [/^@P places action card .*\(finishing action\)/, COMMIT],
];

// Private lines only you can see. They change the other player's hand.
const privatePatterns = [
  [/^You give @C from the Pilfering effect/, GAIN],
  [/^You get @C from the Pilfering effect/, PLAY],
];

const clean = (text) => text.replace(/\s+/g, ' ').trim();

// Turns @C into a group that captures a list of numbered cards: @C0;, @C1;
const compile = ([regex, type]) => [
  new RegExp(regex.source.replace('@C', '((?:@C\\d+;(?: ?, ?)?)+)')),
  type,
];
const publicRules = patterns.map(compile);
const privateRules = privatePatterns.map(compile);

// Replaces player and card elements with placeholders, so that names containing
// commas or words like "plays" cannot confuse the patterns.
function toTemplate(logEl) {
  const copy = logEl.cloneNode(true);
  copy.querySelectorAll('.timestamp, .help-marker').forEach((el) => el.remove());

  const players = [];
  copy.querySelectorAll('.playername').forEach((el) => {
    if (!copy.contains(el)) return; // nested inside a name already replaced
    players.push(clean(el.textContent));
    el.textContent = '@P';
  });

  const cards = [];
  copy.querySelectorAll('.ark-log-card-name').forEach((el) => {
    cards.push(clean(el.textContent));
    el.textContent = `@C${cards.length - 1};`;
  });

  return { text: clean(copy.textContent), players, cards };
}

// Returns { type, player, cards } or null. player is null for private lines.
export function parseLogElement(logEl) {
  const { text, players, cards } = toTemplate(logEl);
  const find = (rules, player) => {
    for (const [regex, type] of rules) {
      const match = text.match(regex);
      if (match) {
        const indexes = [...(match[1] || '').matchAll(/@C(\d+);/g)].map((m) => Number(m[1]));
        return { type, player, cards: indexes.map((i) => cards[i]) };
      }
    }
    return null;
  };
  return find(publicRules, players[0]) || find(privateRules, null);
}

// Reads every numbered log line, oldest first. BGA adds the class "cancel" to
// undone lines, and adds it again after a refresh.
export function readLog(logsEl) {
  const lines = [...logsEl.children].filter((el) => el.dataset.moveId).reverse();
  const events = [];
  let lastMove = 0;
  for (const el of lines) {
    const move = Number(el.dataset.moveId);
    lastMove = Math.max(lastMove, move);
    const parsed = parseLogElement(el);
    if (parsed) events.push({ move, undone: el.classList.contains('cancel'), ...parsed });
  }
  return { events, lineCount: lines.length, lastMove };
}

export function observeLog(logsEl, onChange) {
  let timer = null;
  const observer = new MutationObserver(() => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      onChange();
    }, 150);
  });
  observer.observe(logsEl, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'data-move-id'],
  });
}
