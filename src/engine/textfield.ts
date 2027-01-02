export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Typing, for a game that is all one canvas. An invisible text box sits exactly over the painted one,
 * so phones bring up their keyboard and screen readers have something to read. The game does the drawing.
 */
export class TextField {
  onType: (text: string) => string = (t) => t;
  onEnter: () => void = () => {};
  onEscape: () => void = () => {};
  /** Which gap between letters a point on the page is nearest to, as they are painted. */
  letterAt: (pageX: number) => number = () => this.el.value.length;
  private el = document.createElement('input');
  private shown = false;

  constructor(label: string) {
    const { el } = this;
    el.type = 'text';
    el.setAttribute('aria-label', label);
    el.autocomplete = 'off';
    el.spellcheck = false;
    el.setAttribute('autocapitalize', 'words');
    el.enterKeyHint = 'done';
    // Below 16px, iPhones zoom the page in when the box is tapped.
    el.style.cssText = 'position:fixed;display:none;opacity:0;margin:0;padding:0;border:0;font-size:16px;';
    document.body.append(el);
    el.addEventListener('input', (e) => {
      if ((e as InputEvent).isComposing) return;
      this.read();
    });
    el.addEventListener('compositionend', () => this.read());
    el.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Enter') this.onEnter();
      else if (e.key === 'Escape') this.onEscape();
      else return;
      e.preventDefault();
    });
    this.listenToMouse();
  }

  /**
   * The hidden letters are not the size of the painted ones, so the browser would select the wrong ones.
   * Fingers are left to the phone, which has its own handles and menus for this.
   */
  private listenToMouse(): void {
    const { el } = this;
    let mouse = false;
    let from: number | null = null;
    const select = (a: number, b: number): void => el.setSelectionRange(Math.min(a, b), Math.max(a, b), b < a ? 'backward' : 'forward');
    el.addEventListener('pointerdown', (e) => (mouse = e.pointerType === 'mouse'));
    el.addEventListener('mousedown', (e) => {
      if (!mouse || e.button !== 0) return;
      e.preventDefault();
      el.focus({ preventScroll: true });
      const at = this.letterAt(e.clientX);
      from = null;
      if (e.detail > 1) return el.select();
      from = !e.shiftKey ? at : (el.selectionDirection === 'backward' ? el.selectionEnd : el.selectionStart) ?? at;
      select(from, at);
    });
    window.addEventListener('mousemove', (e) => {
      if (!(e.buttons & 1)) from = null;
      if (from !== null) select(from, this.letterAt(e.clientX));
    });
  }

  private read(): void {
    const { el } = this;
    const text = this.onType(el.value);
    if (text !== el.value) el.value = text;
  }

  /** How far along the text the typing point is. */
  get caret(): number {
    return this.el.selectionStart ?? this.el.value.length;
  }

  /** The letters that are selected, from the first to just after the last. */
  get selected(): [from: number, to: number] {
    return [this.el.selectionStart ?? 0, this.el.selectionEnd ?? 0];
  }

  /** Put the box over `box` (in page pixels) and start typing, or put it away. Call as often as you like. */
  sync(box: Box | null, text: string): void {
    const { el } = this;
    if (!box) {
      if (!this.shown) return;
      this.shown = false;
      el.blur();
      el.style.display = 'none';
      return;
    }
    el.style.left = `${box.x}px`;
    el.style.top = `${box.y}px`;
    el.style.width = `${box.w}px`;
    el.style.height = `${box.h}px`;
    if (this.shown) return;
    this.shown = true;
    el.value = text;
    el.style.display = 'block';
    el.focus({ preventScroll: true });
    el.setSelectionRange(text.length, text.length);
  }
}
