import { JSDOM } from 'jsdom';

// Markup copied from a real Ark Nova log, with player names replaced.
export const P = (name) => `<!--PNS--><span class="playername"><!--PNS--><span class="playername"><!--PNS--><span class="playername" style="color:#b91b1b;">${name}</span><!--PNE--></span><!--PNE--></span><!--PNE-->`;
export const C = (name) => `<span class="ark-log-card-name tooltipable" id="arknova-tooltipable-101">${name}<div class="help-marker">
          <svg><use href="#help-marker-svg"></use></svg>
        </div></span>`;
const MONEY = '<div class="icon-container icon-container-money"><div class="arknova-icon icon-money"><span>14</span></div></div>';

// Wording from BGA's lang_arknova.js.
export const L = {
  snap: (p, c) => `${P(p)} snaps ${C(c)} from the display`,
  take: (p, c) => `${P(p)} takes ${C(c)} in reputation range from the display`,
  playAnimal: (p, c) => `${P(p)} plays ${C(c)} for ${MONEY} and places it in a size-3 enclosure`,
  playSponsor: (p, c) => `${P(p)} plays ${C(c)}`,
  playProject: (p, c) => `${P(p)} plays a new conservation project: ${C(c)}`,
  buy: (p, c) => `${P(p)} buys ${C(c)} from display`,
  university: (p, c) => `${P(p)} draws 1 <i></i> card for gaining a new university: ${C(c)}`,
  search: (p, c, source) => `${P(p)} draws 1 <i></i> card: ${C(c)} (${C(source)})`,
  hunter: (p, c) => `${P(p)} keeps ${C(c)} card and discard 2 card(s) for hunter effect`,
  bonus: (p, c) => `${P(p)} gains ${MONEY} (${C(c)})`,
  fill: (...cs) => `The display is replenished with ${cs.map(C).join(', ')}`,
  mark: (p, c) => `${P(p)} marks ${C(c)} from display`,
  markGive: (p, ...cs) => `${cs.map(C).join(', ')} ${cs.length > 1 ? 'are' : 'is'} not discarded and given to ${P(p)} (Mark effect)`,
  wave: (c) => `Removing 1 cards of the display due to Wave icons reveal: ${C(c)}`,
  shark: (p, c) => `${P(p)} discards ${C(c)} for the Shark Attack effect`,
  dig: (p, c) => `${P(p)} digs ${C(c)} from the display`,
  finish: (p) => `${P(p)} places action card <i></i> at position 1 (finishing action)`,
  pilferYouGet: (c) => `You get ${C(c)} from the Pilfering effect`,
  pilferYouGive: (c) => `You give ${C(c)} from the Pilfering effect`,
};

const X = Symbol('undone');
export const undone = (html) => ({ [X]: true, html });

// lines: oldest first, each [move, html]. BGA shows the newest first.
export function makeLog(lines) {
  const { document } = new JSDOM('<div id="logs"></div>').window;
  const logs = document.querySelector('#logs');
  lines.forEach(([move, entry], i) => {
    const isUndone = Boolean(entry[X]);
    const html = isUndone ? entry.html : entry;
    logs.insertAdjacentHTML('afterbegin', `<div class="log notif_x log_replayable${isUndone ? ' cancel' : ''}" id="log_${i}" data-move-id="${move}">
      <div class="roundedbox">${html}<span class="timestamp">02:16 PM</span></div></div>`);
  });
  return logs;
}
