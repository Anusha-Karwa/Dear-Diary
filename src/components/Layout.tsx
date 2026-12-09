import { motion } from 'framer-motion';
import { Fragment, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { NAV } from '@/lib/nav';
import { PASTEL_BG } from '@/lib/random';
import { Heart, Star } from './Doodles';
import { MicButton } from './MicButton';

/** Is this nav item the current page? ("/" only matches exactly) */
const isActive = (to: string, path: string) => (to === '/' ? path === '/' : path.startsWith(to));

/**
 * App frame.
 * - Phone: content + a bottom tab bar.
 * - Desktop (md+): a notebook "spine" sidebar with bookmark tabs on the left.
 * The mic button floats bottom-right everywhere.
 */
export function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();

  return (
    <div className="min-h-dvh overflow-x-clip md:flex">
      {/* ---------- Desktop sidebar ---------- */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r-2 border-dashed border-paper-line px-4 py-6 md:flex">
        <div className="relative mb-8 px-2">
          <p className="font-hand text-5xl leading-none">my 2027</p>
          <p className="font-gaegu text-lg text-ink-soft">little planner ✿</p>
          <Heart size={20} className="absolute right-6 top-0 rotate-12" />
        </div>
        <nav className="flex flex-col gap-2" aria-label="Main">
          {NAV.map((n, i) => {
            const active = isActive(n.to, pathname);
            return (
              <NavLink key={n.to} to={n.to} className="relative block">
                <motion.div
                  whileHover={{ x: 6, rotate: -1 }}
                  animate={{ x: active ? 10 : 0 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                  className={`flex items-center gap-3 rounded-r-full rounded-l-lg py-2.5 pl-3 pr-4 font-round text-[1.05rem] ${
                    active ? `${PASTEL_BG[n.color]} shadow-note font-semibold` : 'hover:bg-ink/[0.04]'
                  }`}
                  style={{ rotate: active ? `${(i % 2 ? 1 : -1) * 0.8}deg` : undefined }}
                >
                  <span className="text-xl">{n.emoji}</span>
                  {n.label}
                </motion.div>
              </NavLink>
            );
          })}
        </nav>
        <div className="mt-auto flex items-center gap-2 px-2 font-gaegu text-ink-soft">
          <Star size={16} /> one day at a time
        </div>
      </aside>

      {/* ---------- Page content ---------- */}
      <main className="relative mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 pb-36 pt-6 sm:px-6 md:px-10 md:pb-32 md:pt-10">
        {children}
      </main>

      {/* ---------- Phone tab bar ---------- */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-dashed border-paper-line bg-paper/95 backdrop-blur pb-safe md:hidden"
      >
        {/* 3 tabs · mic · 3 tabs: on phones the mic lives in the middle slot, so it never covers the calendar */}
        <ul className="mx-auto grid max-w-lg grid-cols-7">
          {NAV.map((n, i) => {
            const active = isActive(n.to, pathname);
            return (
              <Fragment key={n.to}>
              {i === 3 && <li aria-hidden className="pointer-events-none" />}
              <li>
                <NavLink to={n.to} className="flex flex-col items-center gap-0.5 py-2" aria-label={n.label}>
                  <motion.span
                    animate={{ y: active ? -3 : 0, scale: active ? 1.12 : 1 }}
                    className={`grid h-9 w-9 place-items-center rounded-full text-lg ${active ? `${PASTEL_BG[n.color]} shadow-note` : ''}`}
                  >
                    {n.emoji}
                  </motion.span>
                  <span className={`text-[10px] font-round ${active ? 'font-semibold text-ink' : 'text-ink-soft'}`}>{n.short}</span>
                </NavLink>
              </li>
              </Fragment>
            );
          })}
        </ul>
      </nav>

      <MicButton />
    </div>
  );
}
