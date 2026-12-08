/**
 * Built-in stickers, drawn as SVG (viewBox 0 0 100 100).
 * Each one gets a white die-cut border from the shared `#diecut` filter
 * (see <StickerDefs/>). Ids are prefixed "b:"; uploaded stickers use "c:<id>".
 * To add a sticker: add an entry here. That's it.
 */
import type { ReactNode } from 'react';

export type StickerCategory = 'cute' | 'food' | 'weather' | 'travel' | 'words';
export const STICKER_CATEGORIES: { id: StickerCategory | 'mine'; label: string }[] = [
  { id: 'cute', label: '💖 cute' },
  { id: 'food', label: '🍓 food' },
  { id: 'weather', label: '☀️ weather' },
  { id: 'travel', label: '✈️ travel' },
  { id: 'words', label: '💬 words' },
  { id: 'mine', label: '📎 mine' },
];

export interface BuiltinSticker { id: string; category: StickerCategory; label: string; art: ReactNode }

const INK = '#5B4B5A';
const s = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
/** little kawaii face, centred at (cx, cy) */
const face = (cx: number, cy: number, k = 1) => (
  <g>
    <circle cx={cx - 7 * k} cy={cy} r={2.4 * k} fill={INK} />
    <circle cx={cx + 7 * k} cy={cy} r={2.4 * k} fill={INK} />
    <path d={`M ${cx - 3.5 * k} ${cy + 4 * k} Q ${cx} ${cy + 8 * k} ${cx + 3.5 * k} ${cy + 4 * k}`} fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
    <ellipse cx={cx - 12 * k} cy={cy + 5 * k} rx={3.5 * k} ry={2.2 * k} fill="#F2A7B0" opacity=".8" />
    <ellipse cx={cx + 12 * k} cy={cy + 5 * k} rx={3.5 * k} ry={2.2 * k} fill="#F2A7B0" opacity=".8" />
  </g>
);
const heartPath = 'M50 86 C 22 66, 10 52, 12 35 C 14 20, 32 13, 42 24 C 46 28, 49 32, 50 36 C 52 31, 55 27, 59 23 C 70 13, 88 20, 88 36 C 88 52, 77 66, 50 86 Z';
const starPath = 'M50 8 L61 36 L91 38 L68 57 L76 87 L50 70 L24 87 L32 57 L9 38 L39 36 Z';

/** A word sticker: pastel badge + handwritten text */
const word = (text: string, fill: string, size = 30): ReactNode => (
  <g>
    <rect x="4" y="27" width="92" height="46" rx="20" fill={fill} {...s} />
    <text x="50" y="58" textAnchor="middle" fontFamily="Caveat, cursive" fontWeight="700" fontSize={size} fill={INK}
      {...(text.length > 7 ? { textLength: 80, lengthAdjust: 'spacingAndGlyphs' } : {})}>{text}</text>
  </g>
);

export const BUILTIN_STICKERS: BuiltinSticker[] = [
  // ---------- cute ----------
  { id: 'b:heart', category: 'cute', label: 'heart', art: <path d={heartPath} fill="#F7B7C1" {...s} /> },
  { id: 'b:heart-face', category: 'cute', label: 'happy heart', art: <g><path d={heartPath} fill="#FADADD" {...s} />{face(50, 46)}</g> },
  { id: 'b:star', category: 'cute', label: 'star', art: <g><path d={starPath} fill="#FFE57A" {...s} />{face(50, 52, 0.8)}</g> },
  {
    id: 'b:daisy', category: 'cute', label: 'daisy', art: (
      <g>{[0, 45, 90, 135, 180, 225, 270, 315].map((r) => <ellipse key={r} cx="50" cy="24" rx="11" ry="17" fill="#fff" transform={`rotate(${r} 50 50)`} {...s} />)}
        <circle cx="50" cy="50" r="15" fill="#FFE57A" {...s} />{face(50, 49, 0.6)}</g>
    ),
  },
  {
    id: 'b:tulip', category: 'cute', label: 'tulip', art: (
      <g><path d="M50 58 L50 92" {...s} fill="none" /><path d="M50 80 C 38 72, 30 74, 28 66 C 40 64, 46 70, 50 78" fill="#8FD9B0" {...s} />
        <path d="M30 22 L40 34 L50 18 L60 34 L70 22 C 74 44, 66 60, 50 60 C 34 60, 26 44, 30 22 Z" fill="#F2A7B0" {...s} /></g>
    ),
  },
  {
    id: 'b:sparkles', category: 'cute', label: 'sparkles', art: (
      <g><path d="M40 12 C 42 32, 48 38, 68 40 C 48 42, 42 48, 40 68 C 38 48, 32 42, 12 40 C 32 38, 38 32, 40 12 Z" fill="#D6EAF8" {...s} />
        <path d="M74 56 C 75 66, 78 69, 88 70 C 78 71, 75 74, 74 84 C 73 74, 70 71, 60 70 C 70 69, 73 66, 74 56 Z" fill="#FFF5BA" {...s} /></g>
    ),
  },
  {
    id: 'b:bow', category: 'cute', label: 'bow', art: (
      <g><path d="M50 50 C 34 30, 12 30, 12 46 C 12 62, 34 64, 50 50 Z" fill="#F7B7C1" {...s} /><path d="M50 50 C 66 30, 88 30, 88 46 C 88 62, 66 64, 50 50 Z" fill="#F7B7C1" {...s} />
        <path d="M44 54 L34 84 M56 54 L66 84" {...s} /><circle cx="50" cy="50" r="8" fill="#F2A7B0" {...s} /></g>
    ),
  },
  {
    id: 'b:bunny', category: 'cute', label: 'bunny', art: (
      <g><ellipse cx="37" cy="26" rx="9" ry="20" fill="#fff" {...s} /><ellipse cx="63" cy="26" rx="9" ry="20" fill="#fff" {...s} />
        <ellipse cx="37" cy="28" rx="4" ry="12" fill="#FADADD" /><ellipse cx="63" cy="28" rx="4" ry="12" fill="#FADADD" />
        <ellipse cx="50" cy="62" rx="30" ry="26" fill="#fff" {...s} />{face(50, 62)}</g>
    ),
  },
  // ---------- food ----------
  {
    id: 'b:strawberry', category: 'food', label: 'strawberry', art: (
      <g><path d="M50 90 C 22 76, 16 50, 24 38 C 32 28, 68 28, 76 38 C 84 50, 78 76, 50 90 Z" fill="#F48A97" {...s} />
        <path d="M30 34 L40 22 L50 30 L60 22 L70 34 C 60 40, 40 40, 30 34 Z" fill="#8FD9B0" {...s} />
        {[[38, 52], [56, 50], [46, 66], [62, 66], [34, 66]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="1.6" ry="2.6" fill="#FFF5BA" />)}</g>
    ),
  },
  {
    id: 'b:donut', category: 'food', label: 'donut', art: (
      <g><circle cx="50" cy="52" r="36" fill="#F9D8A8" {...s} /><path d="M18 46 C 22 26, 78 20, 84 46 C 86 56, 76 52, 72 60 C 64 66, 58 56, 50 62 C 40 68, 36 56, 28 60 C 18 62, 16 54, 18 46 Z" fill="#F7B7C1" {...s} />
        <circle cx="50" cy="48" r="10" fill="#FFFDF7" {...s} />
        {[[32, 38, 20], [66, 36, -30], [70, 50, 60], [36, 54, -50], [54, 30, 10]].map(([x, y, r], i) => <rect key={i} x={x} y={y} width="8" height="3" rx="1.5" fill={['#94C4EA', '#FFF5BA', '#8FD9B0', '#B9B3EA', '#fff'][i]} transform={`rotate(${r} ${x} ${y})`} />)}</g>
    ),
  },
  {
    id: 'b:coffee', category: 'food', label: 'coffee', art: (
      <g><path d="M38 22 C 34 16, 42 12, 38 6 M54 22 C 50 16, 58 12, 54 6" fill="none" {...s} strokeWidth={2.5} />
        <path d="M74 44 C 90 42, 90 66, 72 64" fill="none" {...s} /><path d="M20 30 L80 30 L74 84 C 72 90, 28 90, 26 84 Z" fill="#fff" {...s} />
        <path d="M23 48 L77 48 L75 66 L25 66 Z" fill="#E6C3A5" />{face(50, 56, 0.8)}</g>
    ),
  },
  {
    id: 'b:boba', category: 'food', label: 'boba', art: (
      <g><path d="M58 4 L52 30" {...s} strokeWidth={6} stroke="#F2A7B0" /><path d="M58 4 L52 30" fill="none" {...s} strokeWidth={1} />
        <path d="M22 30 L78 30 L70 90 L30 90 Z" fill="#F5E1C8" {...s} /><ellipse cx="50" cy="30" rx="30" ry="7" fill="#fff" {...s} />
        {[[38, 80], [50, 82], [62, 80], [44, 72], [56, 72]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill={INK} />)}{face(50, 50, 0.8)}</g>
    ),
  },
  {
    id: 'b:cherries', category: 'food', label: 'cherries', art: (
      <g><path d="M36 62 C 40 40, 52 22, 66 14 M64 62 C 62 42, 62 28, 66 14" fill="none" {...s} /><path d="M66 14 C 74 8, 86 12, 86 20 C 78 24, 70 20, 66 14 Z" fill="#8FD9B0" {...s} />
        <circle cx="34" cy="70" r="16" fill="#F48A97" {...s} /><circle cx="66" cy="70" r="16" fill="#F48A97" {...s} />
        <ellipse cx="28" cy="64" rx="4" ry="2.5" fill="#fff" opacity=".8" /><ellipse cx="60" cy="64" rx="4" ry="2.5" fill="#fff" opacity=".8" /></g>
    ),
  },
  {
    id: 'b:cake', category: 'food', label: 'cake', art: (
      <g><path d="M14 52 L86 52 L86 86 L14 86 Z" fill="#FFF5BA" {...s} /><path d="M14 52 C 20 64, 28 52, 34 62 C 42 70, 48 54, 56 62 C 62 70, 70 54, 76 62 C 82 68, 86 58, 86 52 Z" fill="#F7B7C1" {...s} />
        <path d="M14 70 L86 70" stroke="#F2A7B0" strokeWidth="5" /><path d="M50 52 L50 30" {...s} strokeWidth={5} stroke="#B9B3EA" />
        <path d="M50 26 C 44 18, 50 10, 50 10 C 52 16, 58 18, 50 26 Z" fill="#F9B98A" {...s} strokeWidth={2} /></g>
    ),
  },
  {
    id: 'b:avocado', category: 'food', label: 'avocado', art: (
      <g><path d="M50 8 C 30 8, 26 40, 20 58 C 14 80, 32 92, 50 92 C 68 92, 86 80, 80 58 C 74 40, 70 8, 50 8 Z" fill="#B8E2A4" {...s} />
        <circle cx="50" cy="66" r="14" fill="#C69C6D" {...s} />{face(50, 40, 0.7)}</g>
    ),
  },
  // ---------- weather ----------
  {
    id: 'b:sun', category: 'weather', label: 'sun', art: (
      <g>{Array.from({ length: 10 }, (_, i) => <path key={i} d="M50 6 L50 18" {...s} stroke="#F5C94C" strokeWidth={5} transform={`rotate(${i * 36} 50 50)`} />)}
        <circle cx="50" cy="50" r="26" fill="#FFE57A" {...s} />{face(50, 50)}</g>
    ),
  },
  {
    id: 'b:cloud', category: 'weather', label: 'cloud', art: (
      <g><path d="M24 76 C 8 76, 6 54, 22 50 C 20 32, 42 24, 52 36 C 58 22, 84 26, 80 46 C 96 48, 96 76, 78 76 Z" fill="#fff" {...s} />{face(50, 58)}</g>
    ),
  },
  {
    id: 'b:rain', category: 'weather', label: 'rain', art: (
      <g><path d="M24 58 C 8 58, 6 36, 22 32 C 20 14, 42 6, 52 18 C 58 4, 84 8, 80 28 C 96 30, 96 58, 78 58 Z" fill="#D6EAF8" {...s} />
        {[[30, 70], [50, 76], [70, 70], [40, 88], [60, 90]].map(([x, y], i) => <path key={i} d={`M${x} ${y} C ${x - 4} ${y + 6}, ${x + 4} ${y + 6}, ${x} ${y}`} fill="#94C4EA" {...s} strokeWidth={2} />)}</g>
    ),
  },
  {
    id: 'b:rainbow', category: 'weather', label: 'rainbow', art: (
      <g>{['#F7B7C1', '#F9D8A8', '#FFF5BA', '#B8E2A4', '#94C4EA'].map((c, i) => <path key={c} d={`M${10 + i * 6} 74 A ${40 - i * 6} ${40 - i * 6} 0 0 1 ${90 - i * 6} 74`} fill="none" stroke={c} strokeWidth="7" />)}
        <path d="M6 78 C -2 78, 0 64, 10 66 C 12 56, 26 58, 26 68 C 34 66, 34 80, 26 80 Z M74 80 C 66 80, 66 66, 74 68 C 74 58, 88 56, 90 66 C 100 64, 102 78, 94 78 Z" fill="#fff" {...s} /></g>
    ),
  },
  {
    id: 'b:moon', category: 'weather', label: 'moon', art: (
      <g><path d="M62 10 C 30 12, 16 48, 30 72 C 44 92, 76 92, 90 70 C 62 74, 44 44, 62 10 Z" fill="#FFF5BA" {...s} />
        <path d="M78 22 L80 28 L86 30 L80 32 L78 38 L76 32 L70 30 L76 28 Z" fill="#FFE57A" {...s} strokeWidth={2} /></g>
    ),
  },
  {
    id: 'b:snow', category: 'weather', label: 'snowflake', art: (
      <g>{[0, 60, 120].map((r) => <g key={r} transform={`rotate(${r} 50 50)`}><path d="M50 10 L50 90 M42 18 L50 26 L58 18 M42 82 L50 74 L58 82" fill="none" {...s} stroke="#94C4EA" strokeWidth={5} /></g>)}
        <circle cx="50" cy="50" r="8" fill="#D6EAF8" {...s} /></g>
    ),
  },
  // ---------- travel ----------
  {
    id: 'b:plane', category: 'travel', label: 'plane', art: (
      <g transform="rotate(-25 50 50)"><path d="M10 50 C 10 44, 80 40, 88 46 C 92 50, 88 54, 80 54 C 60 56, 10 56, 10 50 Z" fill="#fff" {...s} />
        <path d="M44 46 L30 20 L40 20 L60 46 Z M44 54 L30 80 L40 80 L60 54 Z M14 48 L8 36 L16 36 L24 47 Z" fill="#D6EAF8" {...s} />
        {[54, 64, 74].map((x) => <circle key={x} cx={x} cy="49" r="2.2" fill="#94C4EA" />)}</g>
    ),
  },
  {
    id: 'b:suitcase', category: 'travel', label: 'suitcase', art: (
      <g><path d="M38 26 L38 16 L62 16 L62 26" fill="none" {...s} /><rect x="16" y="26" width="68" height="56" rx="10" fill="#F9B98A" {...s} />
        <path d="M34 26 L34 82 M66 26 L66 82" {...s} /><circle cx="28" cy="86" r="4" fill={INK} /><circle cx="72" cy="86" r="4" fill={INK} />
        <circle cx="50" cy="48" r="7" fill="#FFF5BA" {...s} strokeWidth={2} /><rect x="42" y="60" width="16" height="10" rx="3" fill="#D6EAF8" {...s} strokeWidth={2} /></g>
    ),
  },
  {
    id: 'b:camera', category: 'travel', label: 'camera', art: (
      <g><rect x="10" y="30" width="80" height="54" rx="10" fill="#E6E6FA" {...s} /><path d="M34 30 L40 18 L60 18 L66 30" fill="#fff" {...s} />
        <circle cx="50" cy="57" r="18" fill="#fff" {...s} /><circle cx="50" cy="57" r="9" fill="#94C4EA" {...s} /><circle cx="76" cy="40" r="4" fill="#F2A7B0" /></g>
    ),
  },
  {
    id: 'b:pin', category: 'travel', label: 'map pin', art: (
      <g><path d="M50 92 C 30 66, 20 52, 20 38 C 20 20, 34 8, 50 8 C 66 8, 80 20, 80 38 C 80 52, 70 66, 50 92 Z" fill="#F48A97" {...s} />
        <circle cx="50" cy="38" r="12" fill="#fff" {...s} /><path d="M50 32 L52 36 L57 37 L53 40 L54 45 L50 42 L46 45 L47 40 L43 37 L48 36 Z" fill="#FFE57A" /></g>
    ),
  },
  {
    id: 'b:palm', category: 'travel', label: 'palm tree', art: (
      <g><path d="M52 34 C 54 54, 50 72, 44 90" fill="none" {...s} strokeWidth={7} stroke="#C69C6D" /><path d="M52 34 C 54 54, 50 72, 44 90" fill="none" {...s} strokeWidth={1.5} />
        <path d="M52 34 C 40 20, 20 22, 12 34 C 26 30, 40 32, 52 34 Z M52 34 C 64 18, 84 20, 90 34 C 78 30, 64 32, 52 34 Z M52 34 C 46 20, 50 8, 60 6 C 58 16, 56 26, 52 34 Z M52 34 C 36 38, 26 50, 24 60 C 34 50, 44 42, 52 34 Z M52 34 C 68 40, 76 50, 78 60 C 70 50, 60 42, 52 34 Z" fill="#8FD9B0" {...s} />
        <path d="M20 92 C 36 84, 64 84, 82 92" fill="#FFF5BA" {...s} /></g>
    ),
  },
  {
    id: 'b:ticket', category: 'travel', label: 'ticket', art: (
      <g transform="rotate(-10 50 50)"><path d="M8 30 L92 30 L92 44 C 86 44, 86 56, 92 56 L92 70 L8 70 L8 56 C 14 56, 14 44, 8 44 Z" fill="#FFF5BA" {...s} />
        <path d="M66 32 L66 68" stroke={INK} strokeWidth="2" strokeDasharray="4 4" />
        <text x="36" y="56" textAnchor="middle" fontFamily="Caveat, cursive" fontWeight="700" fontSize="18" fill={INK}>ADMIT</text>
        <text x="79" y="56" textAnchor="middle" fontFamily="Caveat, cursive" fontWeight="700" fontSize="16" fill={INK}>1</text></g>
    ),
  },
  // ---------- words ----------
  { id: 'b:yay', category: 'words', label: 'yay!', art: word('yay!', '#FFF5BA', 34) },
  { id: 'b:slay', category: 'words', label: 'slay', art: word('slay ✦', '#F7B7C1', 32) },
  { id: 'b:cozy', category: 'words', label: 'cozy day', art: word('cozy day', '#FFE5D0') },
  { id: 'b:omg', category: 'words', label: 'omg', art: word('omg!!', '#E6E6FA', 34) },
  { id: 'b:love', category: 'words', label: 'love it', art: word('love it ♡', '#FADADD') },
  { id: 'b:selfcare', category: 'words', label: 'self care', art: word('self care', '#D5F5E3') },
  { id: 'b:vibes', category: 'words', label: 'good vibes', art: word('good vibes', '#D6EAF8') },
  { id: 'b:yougotthis', category: 'words', label: 'you got this', art: word('you got this', '#FFF5BA') },
];

export const BUILTIN_BY_ID = new Map(BUILTIN_STICKERS.map((b) => [b.id, b]));
