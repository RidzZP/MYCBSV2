import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { type CardColorKey, type CardIconKey } from './appearance'
import { allMenuUrls, urlsOfMenus } from './catalog'

/** A "card": a named bundle of menus / submenus a user can enter. */
export type Workspace = {
  id: string
  name: string
  description: string
  icon: CardIconKey
  color: CardColorKey
  /** Allowed submenu URLs (Dashboard is always allowed). */
  menus: string[]
  /** Grants every menu, including ones added to the app later. */
  allMenus: boolean
  isActive: boolean
  /** Widgets shown on a fresh dashboard of this card (undefined = system defaults). */
  defaultWidgets?: string[]
}

/** Who may pick a dashboard widget. */
export type WidgetPolicy = {
  visibility: 'public' | 'private'
  /** Cards allowed to pick the widget when private. */
  cardIds: string[]
}

export type AppUser = {
  id: string
  username: string
  /** Mock only — plain text so the demo can be managed from the UI. */
  password: string
  name: string
  email: string
  /** Master users can enter every active card. */
  isMaster: boolean
  workspaceIds: string[]
  isActive: boolean
}

type Session = {
  userId: string | null
  workspaceId: string | null
  /** "Tetap masuk di perangkat ini" — keep the session after the browser closes. */
  remember?: boolean
}

/** Marks a live browser session (cleared when the browser is closed). */
const LIVE_KEY = 'mycbs-session-live'

type LoginResult = { ok: true } | { ok: false; error: string }

type AccessState = {
  workspaces: Workspace[]
  users: AppUser[]
  session: Session
  login: (username: string, password: string, remember?: boolean) => LoginResult
  logout: () => void
  selectWorkspace: (id: string | null) => void
  saveWorkspace: (w: Workspace) => void
  deleteWorkspace: (id: string) => void
  saveUser: (u: AppUser) => void
  deleteUser: (id: string) => void
  /** Admin overrides; widgets without an entry use their default policy. */
  widgetPolicies: Record<string, WidgetPolicy>
  setWidgetPolicy: (widgetId: string, policy: WidgetPolicy | null) => void
  /** Per user + card chosen widget ids (key: `${userId}:${cardId}`). */
  dashboardPrefs: Record<string, string[]>
  setDashboardPrefs: (key: string, widgetIds: string[] | null) => void
}

export const prefsKey = (userId: string, cardId: string) =>
  `${userId}:${cardId}`

const common = urlsOfMenus('Settings', 'Help Center')

const seedWorkspaces: Workspace[] = [
  {
    id: 'master',
    name: 'Master',
    description: 'Every menu and submenu in MyCBS.',
    icon: 'crown',
    color: 'slate',
    menus: allMenuUrls,
    allMenus: true,
    isActive: true,
  },
  {
    id: 'operations',
    name: 'Operations Control',
    description: 'Flight schedule, flight & ground operations, dispatcher.',
    icon: 'plane',
    color: 'sky',
    menus: [
      ...urlsOfMenus('Flight Sked', 'Flight Ops', 'Ground Ops', 'Dispatcher'),
      ...common,
    ],
    allMenus: false,
    isActive: true,
  },
  {
    id: 'commercial',
    name: 'Commercial',
    description: 'Bookings, allotments, revenue, AWB and partners.',
    icon: 'briefcase',
    color: 'emerald',
    menus: [
      ...urlsOfMenus('Commercial'),
      '/references/check-awb',
      '/references/partners',
      ...common,
    ],
    allMenus: false,
    isActive: true,
  },
  {
    id: 'technics',
    name: 'Technics',
    description: 'Inventory, parts, stations and vendors.',
    icon: 'wrench',
    color: 'orange',
    menus: [...urlsOfMenus('Technics'), ...common],
    allMenus: false,
    isActive: true,
  },
  {
    id: 'company',
    name: 'Company',
    description: 'HR, library announcements and references.',
    icon: 'building',
    color: 'violet',
    menus: [...urlsOfMenus('HR', 'Library', 'References'), ...common],
    allMenus: false,
    isActive: true,
  },
  {
    id: 'administration',
    name: 'Administration',
    description: 'Access management, users and application settings.',
    icon: 'shield',
    color: 'rose',
    menus: [...urlsOfMenus('Admin', 'Users'), ...common],
    allMenus: false,
    isActive: true,
  },
]

const seedUsers: AppUser[] = [
  {
    id: 'u-master',
    username: 'master',
    password: 'master123',
    name: 'Master Admin',
    email: 'master@mycbs.local',
    isMaster: true,
    workspaceIds: seedWorkspaces.map((w) => w.id),
    isActive: true,
  },
]

export const DEMO_ACCOUNT = { username: 'master', password: 'master123' }

export const newId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export const useAccessStore = create<AccessState>()(
  persist(
    (set, get) => ({
      workspaces: seedWorkspaces,
      users: seedUsers,
      session: { userId: null, workspaceId: null },

      login: (username, password, remember = true) => {
        const user = get().users.find(
          (u) => u.username.toLowerCase() === username.trim().toLowerCase()
        )
        if (!user || user.password !== password)
          return { ok: false, error: 'Invalid username or password.' }
        if (!user.isActive)
          return { ok: false, error: 'This account is inactive.' }
        sessionStorage.setItem(LIVE_KEY, '1')
        set({ session: { userId: user.id, workspaceId: null, remember } })
        return { ok: true }
      },
      logout: () => set({ session: { userId: null, workspaceId: null } }),
      selectWorkspace: (id) =>
        set((s) => ({ session: { ...s.session, workspaceId: id } })),

      saveWorkspace: (w) =>
        set((s) => ({
          workspaces: s.workspaces.some((x) => x.id === w.id)
            ? s.workspaces.map((x) => (x.id === w.id ? w : x))
            : [...s.workspaces, w],
        })),
      deleteWorkspace: (id) =>
        set((s) => ({
          workspaces: s.workspaces.filter((w) => w.id !== id),
          users: s.users.map((u) => ({
            ...u,
            workspaceIds: u.workspaceIds.filter((x) => x !== id),
          })),
          widgetPolicies: Object.fromEntries(
            Object.entries(s.widgetPolicies).map(([k, p]) => [
              k,
              { ...p, cardIds: p.cardIds.filter((x) => x !== id) },
            ])
          ),
          session:
            s.session.workspaceId === id
              ? { ...s.session, workspaceId: null }
              : s.session,
        })),

      saveUser: (u) =>
        set((s) => ({
          users: s.users.some((x) => x.id === u.id)
            ? s.users.map((x) => (x.id === u.id ? u : x))
            : [...s.users, u],
        })),
      deleteUser: (id) =>
        set((s) => ({ users: s.users.filter((u) => u.id !== id) })),

      widgetPolicies: {},
      setWidgetPolicy: (widgetId, policy) =>
        set((s) => {
          const next = { ...s.widgetPolicies }
          if (policy) next[widgetId] = policy
          else delete next[widgetId]
          return { widgetPolicies: next }
        }),
      dashboardPrefs: {},
      setDashboardPrefs: (key, widgetIds) =>
        set((s) => {
          const next = { ...s.dashboardPrefs }
          if (widgetIds) next[key] = widgetIds
          else delete next[key]
          return { dashboardPrefs: next }
        }),
    }),
    {
      name: 'mycbs-access',
      version: 2,
      // v2: References > Partners — grant it to cards that already had Commercial > Partners.
      migrate: (persisted, version) => {
        const state = persisted as AccessState
        if (version < 2 && Array.isArray(state?.workspaces)) {
          state.workspaces = state.workspaces.map((w) =>
            w.menus.includes('/commercial/partners') &&
            !w.menus.includes('/references/partners')
              ? { ...w, menus: [...w.menus, '/references/partners'] }
              : w
          )
        }
        return state
      },
    }
  )
)

// Not remembered and the browser was closed since sign-in: end the session.
{
  const { session, logout } = useAccessStore.getState()
  if (
    session.userId &&
    session.remember === false &&
    typeof sessionStorage !== 'undefined' &&
    !sessionStorage.getItem(LIVE_KEY)
  ) {
    logout()
  }
}

/* ---------------- selectors ---------------- */

export const cardMenus = (w: Workspace | undefined) =>
  !w ? [] : w.allMenus ? allMenuUrls : w.menus

export function cardsOfUser(user: AppUser | undefined, all: Workspace[]) {
  if (!user) return []
  const active = all.filter((w) => w.isActive)
  return user.isMaster
    ? active
    : active.filter((w) => user.workspaceIds.includes(w.id))
}

/** Snapshot used by route guards (outside React). */
export function getAccessSnapshot() {
  const { users, workspaces, session } = useAccessStore.getState()
  const user = users.find((u) => u.id === session.userId && u.isActive)
  const cards = cardsOfUser(user, workspaces)
  const workspace = cards.find((w) => w.id === session.workspaceId)
  return { user, cards, workspace }
}

export function useCurrentAccess() {
  const users = useAccessStore((s) => s.users)
  const workspaces = useAccessStore((s) => s.workspaces)
  const session = useAccessStore((s) => s.session)
  const user = users.find((u) => u.id === session.userId && u.isActive)
  const cards = cardsOfUser(user, workspaces)
  const workspace = cards.find((w) => w.id === session.workspaceId)
  return { user, cards, workspace }
}
