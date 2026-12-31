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
