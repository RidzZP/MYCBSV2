import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Layout for a table's "Action" cell: at most two buttons per line, extra
 * buttons wrap below; an odd last button is centered. An optional
 * active/inactive toggle sits full-width under the buttons.
 */
export function RowActions({
  children,
  toggle,
  className,
}: {
  children?: ReactNode
  toggle?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-stretch gap-1', className)}>
      {children && <div className={rowActionsGrid}>{children}</div>}
      {toggle}
    </div>
  )
}

export const rowActionsGrid =
  'mx-auto grid grid-cols-[repeat(2,auto)] items-center justify-center justify-items-center gap-0.5 [&>:last-child:nth-child(odd)]:col-span-2'

/** Wide on/off pill used for active ⇄ inactive toggles in table rows. */
export function ActiveToggle({
  active,
  onToggle,
  disabled,
  activeLabel = 'Active',
  inactiveLabel = 'Inactive',
}: {
  active: boolean
  onToggle: () => void
  disabled?: boolean
  activeLabel?: string
  inactiveLabel?: string
}) {
  return (
    <button
      type='button'
      role='switch'
      aria-checked={active}
      aria-label={active ? 'Set inactive' : 'Set active'}
      title={active ? 'Click to set inactive' : 'Click to set active'}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        'relative flex h-6 w-full min-w-[4.75rem] items-center rounded-full text-[11px] font-semibold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50',
        active
          ? 'bg-emerald-600 ps-2 pe-6 text-white dark:bg-emerald-700'
          : 'bg-zinc-300 ps-6 pe-2 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200'
      )}
    >
      <span className='flex-1 text-center'>
        {active ? activeLabel : inactiveLabel}
      </span>
      <span
        className={cn(
          'absolute top-1 size-4 rounded-full bg-white shadow-sm transition-all',
          active ? 'end-1' : 'start-1'
        )}
      />
    </button>
  )
}
