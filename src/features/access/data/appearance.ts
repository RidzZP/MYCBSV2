import {
  Activity,
  BookMarked,
  Boxes,
  Briefcase,
  Building2,
  CalendarDays,
  Crown,
  LayoutGrid,
  Navigation,
  Plane,
  Shield,
  Truck,
  Users,
  Wrench,
} from 'lucide-react'

export const cardIcons = {
  crown: Crown,
  plane: Plane,
  calendar: CalendarDays,
  activity: Activity,
  briefcase: Briefcase,
  truck: Truck,
  navigation: Navigation,
  boxes: Boxes,
  wrench: Wrench,
  building: Building2,
  users: Users,
  book: BookMarked,
  shield: Shield,
  grid: LayoutGrid,
} as const
export type CardIconKey = keyof typeof cardIcons

/** Standard colors, kept at the same (not too bright) level as buttons. */
export const cardColors = {
  slate: {
    label: 'Slate',
    solid: 'bg-slate-700 dark:bg-slate-600',
    soft: 'bg-slate-500/10 text-slate-700 dark:text-slate-300',
    ring: 'hover:border-slate-500/60',
  },
  sky: {
    label: 'Blue',
    solid: 'bg-sky-600 dark:bg-sky-700',
    soft: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
    ring: 'hover:border-sky-500/60',
  },
  emerald: {
    label: 'Green',
    solid: 'bg-emerald-600 dark:bg-emerald-700',
    soft: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    ring: 'hover:border-emerald-500/60',
  },
  orange: {
    label: 'Orange',
    solid: 'bg-orange-500 dark:bg-orange-600',
    soft: 'bg-orange-500/10 text-orange-700 dark:text-orange-300',
    ring: 'hover:border-orange-500/60',
  },
  rose: {
    label: 'Red',
    solid: 'bg-rose-600 dark:bg-rose-700',
    soft: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
    ring: 'hover:border-rose-500/60',
  },
  violet: {
    label: 'Purple',
    solid: 'bg-violet-600 dark:bg-violet-700',
    soft: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
    ring: 'hover:border-violet-500/60',
  },
  amber: {
    label: 'Yellow',
    solid: 'bg-amber-500 dark:bg-amber-600',
    soft: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
    ring: 'hover:border-amber-500/60',
  },
  teal: {
    label: 'Teal',
    solid: 'bg-teal-600 dark:bg-teal-700',
    soft: 'bg-teal-500/10 text-teal-700 dark:text-teal-300',
    ring: 'hover:border-teal-500/60',
  },
} as const
export type CardColorKey = keyof typeof cardColors
