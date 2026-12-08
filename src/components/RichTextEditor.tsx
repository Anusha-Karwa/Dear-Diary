import { useEffect, useRef, useState } from 'react';
import { sanitizeHtml } from '@/lib/sanitize';

interface Props {
  /** Initial HTML. The editor is uncontrolled afterwards; change `docKey` to load another document. */
  html: string;
  docKey: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

const TOOLS = [
  { cmd: 'bold', label: 'B', title: 'Bold (Ctrl+B)', cls: 'font-extrabold' },
  { cmd: 'italic', label: 'I', title: 'Italic (Ctrl+I)', cls: 'italic font-serif' },
  { cmd: 'underline', label: 'U', title: 'Underline (Ctrl+U)', cls: 'underline' },
  { cmd: 'insertUnorderedList', label: '•', title: 'Bullet list', cls: 'text-xl leading-none' },
] as const;

/**
 * Small rich-text editor: bold, italic, underline and bullet lists.
 * Uses contentEditable + execCommand (simple, works on every phone);
 * output is sanitised so only those few tags are ever stored.
 */
export function RichTextEditor({ html, docKey, onChange, placeholder = 'Dear diary…' }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Record<string, boolean>>({});
  const [empty, setEmpty] = useState(!html);

  // load content when a different document is opened
  useEffect(() => {
    if (ref.current) {
      ref.current.innerHTML = sanitizeHtml(html);
      setEmpty(!ref.current.textContent?.trim() && !ref.current.querySelector('li'));
    }
  }, [docKey]); // only reload on a new document, not on every keystroke

  const emit = () => {
    const el = ref.current!;
    setEmpty(!el.textContent?.trim() && !el.querySelector('li'));
    onChange(sanitizeHtml(el.innerHTML));
  };

  const refreshActive = () =>
    setActive(Object.fromEntries(TOOLS.map((t) => [t.cmd, document.queryCommandState?.(t.cmd) ?? false])));

  useEffect(() => {
    document.addEventListener('selectionchange', refreshActive);
    return () => document.removeEventListener('selectionchange', refreshActive);
  }, []);

  const run = (cmd: string) => {
    ref.current?.focus();
    document.execCommand(cmd);
    refreshActive();
    emit();
  };

  return (
    <div>
      <div className="mb-2 flex gap-1" role="toolbar" aria-label="Formatting">
        {TOOLS.map((t) => (
          <button
            key={t.cmd} type="button" title={t.title} aria-label={t.title} aria-pressed={!!active[t.cmd]}
            onMouseDown={(e) => e.preventDefault() /* keep the selection */}
            onClick={() => run(t.cmd)}
            className={`grid h-9 w-9 place-items-center rounded-xl font-round ${t.cls} ${active[t.cmd] ? 'bg-lavender shadow-note' : 'bg-white/70 hover:bg-lavender/60'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="relative">
        {empty && <p className="pointer-events-none absolute left-0 top-0 font-sticky text-xl text-ink-faint">{placeholder}</p>}
        <div
          ref={ref}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Journal entry"
          onInput={emit}
          onPaste={(e) => {
            // paste as plain text so outside styling doesn't sneak in
            e.preventDefault();
            document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
          }}
          className="journal-text min-h-[220px] font-sticky text-xl leading-8 outline-none"
        />
      </div>
    </div>
  );
}
