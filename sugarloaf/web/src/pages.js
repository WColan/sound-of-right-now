// The menu's pages. One shows at a time. `data-page` names one, `data-to` on a button opens one, `data-back` goes up, and `data-up` on a page says to where, if not the first.
// The same file in SNOW and Sugarloaf: change both.
export class Pages {
  /** `seen` says whether to draw a ring round what is chosen, which a finger has no use for */
  constructor(box, seen = () => true) {
    this.box = box; this.seen = seen; this.all = new Map([...box.querySelectorAll('[data-page]')].map(p => [p.dataset.page, p])); this.first = [...this.all.keys()][0]; this.at = this.first;
    for (const b of box.querySelectorAll('[data-to]')) b.onclick = () => this.open(b.dataset.to); for (const b of box.querySelectorAll('[data-back]')) b.onclick = () => this.up(); this.home();
  }
  show(name) { this.at = name; for (const [k, p] of this.all) p.hidden = k !== name; this.box.scrollTop = 0; }
  /** The first page, for a menu just opened */
  home() { this.show(this.first); }
  open(name) { this.show(name); this.focus(); }
  /** One page up, to the button that led here. False from the first page: the menu itself is next to go. */
  up() { if (this.at === this.first) return false; const from = this.at; this.show(this.all.get(from).dataset.up ?? this.first); this.focus(this.box.querySelector(`[data-to="${from}"]`)); return true; }
  /** Something on the page that shows: what was asked for, or its first button. That is Back on every page but the first, so nothing is changed by pressing too soon. */
  focus(b) { const p = this.all.get(this.at); (b && !b.hidden && p.contains(b) ? b : p.querySelector('button:not([hidden])'))?.focus({ focusVisible: this.seen() }); }
}
