const made = new Map<string, CSSStyleSheet>();

function sheetOf(text: string): CSSStyleSheet {
  const known = made.get(text);
  if (known) return known;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(text);
  made.set(text, sheet);
  return sheet;
}

const canAdopt = () => typeof CSSStyleSheet === 'function' && 'replaceSync' in CSSStyleSheet.prototype && 'adoptedStyleSheets' in Document.prototype;

/** Gives a shadow tree its styles. They are not written into the page, so a strict Content-Security-Policy allows them; only old browsers need the nonce. */
export function dress(root: ShadowRoot, texts: readonly string[], nonce = ''): void {
  const styles = texts.filter(Boolean);
  if (canAdopt()) {
    root.adoptedStyleSheets = styles.map(sheetOf);
    return;
  }
  const elements = [...root.querySelectorAll('style')];
  styles.forEach((text, index) => {
    const element = elements[index] ?? root.appendChild(document.createElement('style'));
    if (nonce) element.nonce = nonce;
    if (element.textContent !== text) element.textContent = text;
  });
  elements.slice(styles.length).forEach((element) => element.remove());
}
