import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { menuCatalog } from '../data/catalog'

type CheckState = boolean | 'indeterminate'

const stateOf = (urls: string[], selected: Set<string>): CheckState => {
  const n = urls.filter((u) => selected.has(u)).length
  return n === 0 ? false : n === urls.length ? true : 'indeterminate'
}

/** Menu → submenu checkbox tree used to define what a card grants. */
export function MenuTreePicker({
  value,
  onChange,
  disabled,
}: {
  value: string[]
  onChange: (urls: string[]) => void
  disabled?: boolean
}) {
  const [query, setQuery] = useState('')
  const selected = useMemo(() => new Set(value), [value])

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return menuCatalog
    return menuCatalog
      .map((g) => ({
        ...g,
        menus: g.menus
          .map((m) =>
            m.title.toLowerCase().includes(q)
              ? m
              : {
                  ...m,
                  leaves: m.leaves.filter((l) =>
                    l.title.toLowerCase().includes(q)
                  ),
                }
          )
          .filter((m) => m.leaves.length > 0),
      }))
      .filter((g) => g.menus.length > 0)
  }, [query])

  const setMany = (urls: string[], on: boolean) => {
    const next = new Set(selected)
    urls.forEach((u) => (on ? next.add(u) : next.delete(u)))
    // keep catalog order for stable storage
    onChange(
      menuCatalog
        .flatMap((g) => g.menus.flatMap((m) => m.leaves.map((l) => l.url)))
        .filter((u) => next.has(u))
    )
  }

  return (
    <div className='rounded-md border'>
      <div className='flex items-center gap-2 border-b bg-table-header px-3 py-2'>
        <div className='relative flex-1'>
          <Search className='absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground' />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Filter menus…'
            className='h-8 ps-7 text-sm'
          />
        </div>
        <span className='text-xs whitespace-nowrap text-muted-foreground'>
          {value.length} selected
        </span>
      </div>
      <div
        className={
          disabled
            ? 'pointer-events-none max-h-[46vh] overflow-y-auto opacity-50'
            : 'max-h-[46vh] overflow-y-auto'
        }
      >
        {groups.map((g) => {
          const gUrls = g.menus.flatMap((m) => m.leaves.map((l) => l.url))
          return (
            <section key={g.title} className='border-b last:border-b-0'>
              <label className='flex items-center gap-2 bg-muted/40 px-3 py-2 text-xs font-semibold tracking-wide uppercase'>
                <Checkbox
                  checked={stateOf(gUrls, selected)}
                  onCheckedChange={(v) => setMany(gUrls, v === true)}
                  aria-label={`Select all ${g.title}`}
                />
                {g.title}
              </label>
              <div className='divide-y'>
                {g.menus.map((m) => {
                  const mUrls = m.leaves.map((l) => l.url)
                  const single =
                    m.leaves.length === 1 && m.leaves[0].title === m.title
                  return (
                    <div key={m.title} className='px-3 py-2'>
                      <label className='flex items-center gap-2 text-sm font-medium'>
                        <Checkbox
                          checked={stateOf(mUrls, selected)}
                          onCheckedChange={(v) => setMany(mUrls, v === true)}
                          aria-label={m.title}
                        />
                        {m.icon && (
                          <m.icon className='size-4 text-muted-foreground' />
                        )}
                        {m.title}
                        {!single && (
                          <span className='text-xs font-normal text-muted-foreground'>
                            {mUrls.filter((u) => selected.has(u)).length}/
                            {mUrls.length}
                          </span>
                        )}
                      </label>
                      {!single && (
                        <div className='mt-1.5 grid gap-x-4 gap-y-1 ps-6 sm:grid-cols-2'>
                          {m.leaves.map((l) => (
                            <label
                              key={l.url}
                              className='flex items-center gap-2 text-sm'
                            >
                              <Checkbox
                                checked={selected.has(l.url)}
                                onCheckedChange={(v) =>
                                  setMany([l.url], v === true)
                                }
                                aria-label={`${m.title} ${l.title}`}
                              />
                              {l.title}
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )
        })}
        {groups.length === 0 && (
          <p className='p-6 text-center text-sm text-muted-foreground'>
            No menu matches “{query}”.
          </p>
        )}
      </div>
    </div>
  )
}
