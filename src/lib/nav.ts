import type { Pastel } from './types';

/** Single source of truth for navigation (add a page = add a line here + a route in App). */
export interface NavItem { to: string; label: string; short: string; emoji: string; color: Pastel }
export const NAV: NavItem[] = [
  { to: '/', label: 'Calendar', short: 'Home', emoji: '📅', color: 'blush' },
  { to: '/today', label: 'Today', short: 'Today', emoji: '☀️', color: 'butter' },
  { to: '/journal', label: 'Journal', short: 'Journal', emoji: '📔', color: 'lavender' },
  { to: '/bucket', label: 'Bucket List', short: 'Dreams', emoji: '🌈', color: 'mint' },
  { to: '/people', label: 'People', short: 'People', emoji: '🎂', color: 'butter' },
  { to: '/cycle', label: 'Cycle', short: 'Cycle', emoji: '🌸', color: 'peach' },
  { to: '/settings', label: 'Settings', short: 'Settings', emoji: '⚙️', color: 'baby' },
];
