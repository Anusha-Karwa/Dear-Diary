import { motion } from 'framer-motion';
import { Fragment, useState, type ReactNode } from 'react';
import { PageDecorLayer, pageKeyOf, usePageDecor } from './decor/PageDecor';
import { StickerDrawer } from './stickers/StickerDrawer';
import { NavLink, useLocation } from 'react-router-dom';
import { format } from 'date-fns';
import { NAV } from '@/lib/nav';
import { PASTEL_BG } from '@/lib/random';
import { Heart, Star } from './Doodles';
import { MicButton } from './MicButton';
import { useMediaQuery } from '@/hooks/useMediaQuery';

/** Is this nav item the current page? ("/" only matches exactly) */
const isActive = (to: string, path: string) => (to === '/' ? path === '/' : path.startsWith(to));

/**
 * App frame.
 * - Phone: content + a bottom tab bar.
 * - Desktop (md+): a notebook "spine" sidebar with bookmark tabs on the left.
 * The mic sits in the middle of the tab bar on phones and at the foot of the sidebar on bigger screens,
 * so it never covers the calendar.
 */
export function Layout({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  // stickers + sticky notes for whichever page is open (journal pages and gratitude have their own)
  const pageKey = pageKeyOf(pathname, search);
  const decor = usePageDecor(pageKey);
  const ownStickers = /^\/journal\/.+/.test(pathname) || pageKey === '/journal?tab=gratitude';
  const [drawer, setDrawer] = useState(false);
  // pages that fill exactly one screen (their lists scroll inside): on every device / on laptops and up
  const fitEverywhere = ['/journal', '/cycle', '/bucket', '/lists', '/people', '/settings'].includes(pathname);
  const fitOnBigScreens = pathname === '/today';
  const [newNote, setNewNote] = useState<string>();
  const addNote = () => setNewNote(decor.addNote());
  // one mic at a time: in the sidebar on bigger screens, in the tab bar on phones
  const desktop = useMediaQuery('(min-width: 768px)');

  return (
    <div className="min-h-dvh overflow-x-clip bg-white md:flex md:h-dvh md:overflow-hidden">
      {/* ---------- Desktop sidebar ---------- */}
      <aside className="hidden h-dvh w-44 shrink-0 flex-col border-r-2 border-dashed border-paper-line bg-white px-2.5 py-5 md:flex">
        <div className="relative mb-6 px-2">
          <p className="font-hand text-4xl leading-none">my 2027</p>
          <p className="mt-1 font-gaegu text-[0.95rem] leading-tight text-ink-soft">{format(new Date(), 'EEEE')},<br />{format(new Date(), 'd MMMM yyyy')}</p>
          <Heart size={16} className="absolute right-3 top-0 rotate-12" />
        </div>
        <nav className="flex flex-col gap-1.5" aria-label="Main">
          {NAV.map((n, i) => {
            const active = isActive(n.to, pathname);
            return (
              <NavLink key={n.to} to={n.to} className="relative block">
                <motion.div
                  animate={{ x: active ? 6 : 0 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                  className={`flex items-center gap-2 rounded-r-full rounded-l-lg py-2 pl-2.5 pr-3 font-round text-[0.95rem] ${
                    active ? `${PASTEL_BG[n.color]} shadow-note font-semibold` : 'hover:bg-ink/[0.04]'
                  }`}
                  style={{ rotate: active ? `${(i % 2 ? 1 : -1) * 0.8}deg` : undefined }}
                >
                  <span className="text-lg">{n.emoji}</span>
                  {n.label}
                </motion.div>
              </NavLink>
            );
          })}
        </nav>
        <div className="mt-4 px-0.5">{desktop && <MicButton variant="sidebar" />}</div>
        {!ownStickers && (
          <div className="mt-2 grid grid-cols-2 gap-1.5 px-0.5 font-round text-sm font-semibold">
            <button onClick={() => setDrawer((d) => !d)} aria-pressed={drawer} className={`rounded-xl border-2 px-2 py-1.5 ${drawer ? 'border-[#F2CF4A] bg-[#FFEA8F]' : 'border-[#F7E3A1] bg-[#FFF8D6]'} text-[#7A5B12]`}>✿ Stickers</button>
            <button onClick={addNote} className="rounded-xl border-2 border-[#F7C4D0] bg-[#FFEAF0] px-2 py-1.5 text-[#B5476A]">📝 Note</button>
          </div>
        )}
        <div className="mt-auto flex items-center gap-1.5 px-2 font-gaegu text-sm text-ink-soft">
          <Star size={14} /> one day at a time
        </div>
      </aside>

      {/* ---------- Page content ---------- */}
      {/* on bigger screens this is the only part that can move (and only if a page is taller than the screen) */}
      <div className="min-w-0 flex-1 md:h-dvh md:overflow-y-auto md:overscroll-contain">
        <main className={`relative mx-auto w-full min-w-0 px-3 pt-3 sm:px-6 md:px-6 md:pt-5 ${pathname === '/' ? 'max-w-none' : 'max-w-[1400px] lg:px-8'} ${
          fitEverywhere
            ? 'flex h-[calc(100dvh-4.75rem-env(safe-area-inset-bottom))] flex-col overflow-hidden pb-2 md:h-dvh md:pb-4'
            : fitOnBigScreens ? 'pb-28 md:flex md:h-dvh md:flex-col md:overflow-hidden md:pb-4' : 'pb-28 md:pb-6'
        }`}>
          {children}
          <PageDecorLayer key={pageKey} ref={decor.layerRef} items={decor.items} onChange={decor.save} focusId={newNote} />
        </main>
      </div>

      {/* ---------- Phone tab bar ---------- */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-dashed border-paper-line bg-white/95 backdrop-blur pb-safe md:hidden"
      >
        {/* 4 tabs · mic · 3 tabs (Settings is the ⚙️ button top-right): the mic sits in a middle slot, so it never covers the calendar */}
        <ul className="mx-auto grid max-w-lg grid-cols-8">
          {NAV.filter((n) => !n.phoneTop).map((n, i) => {
            const active = isActive(n.to, pathname);
            return (
              <Fragment key={n.to}>
              {i === 4 && <li>{!desktop && <MicButton variant="tab" />}</li>}
              <li>
                <NavLink to={n.to} className="flex flex-col items-center gap-0.5 py-2" aria-label={n.label}>
                  <motion.span
                    animate={{ y: active ? -3 : 0, scale: active ? 1.12 : 1 }}
                    className={`grid h-9 w-9 place-items-center rounded-full text-lg ${active ? `${PASTEL_BG[n.color]} shadow-note` : ''}`}
                  >
                    {n.emoji}
                  </motion.span>
                  <span className={`text-[9.5px] font-round ${active ? 'font-semibold text-ink' : 'text-ink-soft'}`}>{n.short}</span>
                </NavLink>
              </li>
              </Fragment>
            );
          })}
        </ul>
      </nav>

      {/* phones: sticker + note buttons in the top-right corner */}
      {!desktop && (
        <div className="fixed right-2 top-2 z-40 flex gap-1.5">
          {!ownStickers && <>
            <button onClick={() => setDrawer((d) => !d)} aria-label="Add a sticker" className="grid h-9 w-9 place-items-center rounded-full border-2 border-[#F2CF4A] bg-[#FFF8D6] text-lg shadow-note">✿</button>
            <button onClick={addNote} aria-label="Add a sticky note" className="grid h-9 w-9 place-items-center rounded-full border-2 border-[#F7C4D0] bg-[#FFEAF0] text-lg shadow-note">📝</button>
          </>}
          {NAV.filter((n) => n.phoneTop).map((n) => (
            <NavLink key={n.to} to={n.to} aria-label={n.label}
              className={`grid h-9 w-9 place-items-center rounded-full border-2 border-[#A9CFEA] text-lg shadow-note ${isActive(n.to, pathname) ? 'bg-baby' : 'bg-[#EEF7FD]'}`}>{n.emoji}</NavLink>
          ))}
        </div>
      )}
      <StickerDrawer open={drawer && !ownStickers} onClose={() => setDrawer(false)} onAdd={decor.addSticker} />
    </div>
  );
}
