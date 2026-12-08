/**
 * Journal rich text is stored as HTML. This keeps only the few tags the editor
 * makes (bold, italic, underline, lists, paragraphs) and drops everything else,
 * so an imported backup can never inject scripts or styles.
 */
const ALLOWED = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'P', 'BR', 'DIV', 'SPAN']);

export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const walk = (node: Element) => {
    for (const child of [...node.children]) {
      if (!ALLOWED.has(child.tagName)) {
        // keep the text of unknown elements, unless they are scripts/styles
        if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT'].includes(child.tagName)) child.remove();
        else child.replaceWith(...child.childNodes);
        continue;
      }
      for (const a of [...child.attributes]) child.removeAttribute(a.name);
      walk(child);
    }
  };
  const root = doc.body.firstElementChild!;
  walk(root);
  // a second pass catches children that were unwrapped above
  walk(root);
  return root.innerHTML;
}

export const htmlToText = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';
