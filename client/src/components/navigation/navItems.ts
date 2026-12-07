import { CalendarDays, Home, Newspaper, Search, Star, Trophy, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Shown in the mobile bottom bar (search lives in the header on mobile). */
  mobile: boolean;
  end?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home', icon: Home, mobile: true, end: true },
  { to: '/scores', label: 'Scores', icon: CalendarDays, mobile: true },
  { to: '/leagues', label: 'Leagues', icon: Trophy, mobile: true },
  { to: '/news', label: 'News', icon: Newspaper, mobile: true },
  { to: '/favourites', label: 'Favourites', icon: Star, mobile: true },
  { to: '/search', label: 'Search', icon: Search, mobile: false },
];
