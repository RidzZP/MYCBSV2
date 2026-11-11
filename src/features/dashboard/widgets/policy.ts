import {
  type WidgetPolicy,
  type Workspace,
  cardMenus,
} from '@/features/access/data/store'
import { type WidgetMeta, widgetCatalog } from './meta'

/** Cards whose menus include one of the widget's source menus. */
export function cardsWithSource(meta: WidgetMeta, cards: Workspace[]) {
  return cards
    .filter((c) => {
      const menus = new Set(cardMenus(c))
      return meta.sourceMenus.some((u) => menus.has(u))
    })
    .map((c) => c.id)
}

/** Default: public when flagged, otherwise private to cards owning the data. */
export function defaultPolicy(
  meta: WidgetMeta,
  cards: Workspace[]
): WidgetPolicy {
  return {
    visibility: meta.defaultPublic ? 'public' : 'private',
    cardIds: cardsWithSource(meta, cards),
  }
}

export function effectivePolicy(
  meta: WidgetMeta,
  overrides: Record<string, WidgetPolicy>,
  cards: Workspace[]
): WidgetPolicy {
  return overrides[meta.id] ?? defaultPolicy(meta, cards)
}

/** Can this card pick the widget? Cards granting all menus see everything. */
export function isWidgetAvailable(
  meta: WidgetMeta,
  card: Workspace,
  overrides: Record<string, WidgetPolicy>
) {
  if (card.allMenus) return true
  const override = overrides[meta.id]
  if (override) {
    return (
      override.visibility === 'public' || override.cardIds.includes(card.id)
    )
  }
  // No override: evaluate the default against this (possibly draft) card.
  if (meta.defaultPublic) return true
  const menus = new Set(cardMenus(card))
  return meta.sourceMenus.some((u) => menus.has(u))
}

export function availableWidgets(
  card: Workspace | undefined,
  overrides: Record<string, WidgetPolicy>
) {
  if (!card) return []
  return widgetCatalog.filter((m) => isWidgetAvailable(m, card, overrides))
}

/** Card default selection: the card's own list, else system defaults. */
export function cardDefaultWidgetIds(card: Workspace, available: WidgetMeta[]) {
  const ids = new Set(available.map((m) => m.id))
  const base =
    card.defaultWidgets ??
    widgetCatalog.filter((m) => m.defaultOn).map((m) => m.id)
  return base.filter((id) => ids.has(id))
}

/** What the user sees: their saved choice (if any) limited to what's allowed. */
export function selectedWidgetIds(
  card: Workspace,
  available: WidgetMeta[],
  saved: string[] | undefined
) {
  const ids = new Set(available.map((m) => m.id))
  const chosen = saved ?? cardDefaultWidgetIds(card, available)
  // keep catalog order
  return widgetCatalog
    .map((m) => m.id)
    .filter((id) => ids.has(id) && chosen.includes(id))
}
