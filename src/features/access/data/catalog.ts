import { sidebarData } from '@/components/layout/data/sidebar-data'
import { type NavGroup, type NavItem } from '@/components/layout/types'

/** Dashboard is the landing page of every card, so it is always allowed. */
export const ALWAYS_ALLOWED = ['/'] as const

export type CatalogLeaf = { title: string; url: string }
export type CatalogMenu = {
  /** "Commercial", "Flight Sked", … (or the link title for single links) */
  title: string
  icon?: React.ElementType
  leaves: CatalogLeaf[]
}
export type CatalogGroup = { title: string; menus: CatalogMenu[] }

/** Every assignable menu / submenu, derived from the sidebar definition. */
export const menuCatalog: CatalogGroup[] = sidebarData.navGroups
  .map((g) => ({
    title: g.title,
    menus: g.items
      .map<CatalogMenu>((item) =>
        item.items
          ? {
              title: item.title,
              icon: item.icon,
              leaves: item.items.map((s) => ({
                title: s.title,
                url: String(s.url),
              })),
            }
          : {
              title: item.title,
              icon: item.icon,
              leaves: [{ title: item.title, url: String(item.url) }],
            }
      )
      .map((m) => ({
        ...m,
        leaves: m.leaves.filter(
          (l) => !(ALWAYS_ALLOWED as readonly string[]).includes(l.url)
        ),
      }))
      .filter((m) => m.leaves.length > 0),
  }))
  .filter((g) => g.menus.length > 0)

export const allMenuUrls = menuCatalog.flatMap((g) =>
  g.menus.flatMap((m) => m.leaves.map((l) => l.url))
)

/** URLs of whole sidebar menus, by menu title (e.g. "Commercial"). */
export const urlsOfMenus = (...titles: string[]) =>
  menuCatalog.flatMap((g) =>
    g.menus
      .filter((m) => titles.includes(m.title))
      .flatMap((m) => m.leaves.map((l) => l.url))
  )

export const urlsOfGroups = (...titles: string[]) =>
  menuCatalog
    .filter((g) => titles.includes(g.title))
    .flatMap((g) => g.menus.flatMap((m) => m.leaves.map((l) => l.url)))

const normalize = (path: string) =>
  path.length > 1 ? path.replace(/\/+$/, '') : path

export function isPathAllowed(path: string, menus: Iterable<string>) {
  const p = normalize(path)
  if ((ALWAYS_ALLOWED as readonly string[]).includes(p)) return true
  for (const u of menus) if (normalize(u) === p) return true
  return false
}

/** Sidebar groups trimmed to the allowed URLs (Dashboard always kept). */
export function filterNavGroups(
  groups: NavGroup[],
  allowed: Set<string>
): NavGroup[] {
  const ok = (url: unknown) =>
    (ALWAYS_ALLOWED as readonly string[]).includes(String(url)) ||
    allowed.has(String(url))
  return groups
    .map((g) => ({
      ...g,
      items: g.items.flatMap<NavItem>((item) => {
        if (item.items) {
          const items = item.items.filter((s) => ok(s.url))
          return items.length ? [{ ...item, items }] : []
        }
        return ok(item.url) ? [item] : []
      }),
    }))
    .filter((g) => g.items.length > 0)
}

export type MenuSummary = CatalogMenu & { group: string; total: number }

/** Catalog menus that have at least one allowed leaf, in sidebar order. */
export function summarizeMenus(urls: Iterable<string>): MenuSummary[] {
  const set = new Set(urls)
  return menuCatalog.flatMap((g) =>
    g.menus
      .map((m) => ({
        ...m,
        group: g.title,
        total: m.leaves.length,
        leaves: m.leaves.filter((l) => set.has(l.url)),
      }))
      .filter((m) => m.leaves.length > 0)
  )
}
