import { type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowUpRight } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { cn } from '@/lib/utils'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { widgetById } from './meta'

/* ------------------------------------------------------------ tones */

export type Tone =
  | 'default'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'muted'

export const toneText: Record<Tone, string> = {
  default: 'text-foreground',
  success: 'text-emerald-600 dark:text-emerald-400',
  warning: 'text-orange-600 dark:text-orange-400',
  danger: 'text-rose-600 dark:text-rose-400',
  info: 'text-sky-600 dark:text-sky-400',
  muted: 'text-muted-foreground',
}
export const toneBg: Record<Tone, string> = {
  default: 'bg-foreground/70',
  success: 'bg-emerald-600 dark:bg-emerald-500',
  warning: 'bg-orange-500',
  danger: 'bg-rose-600 dark:bg-rose-500',
  info: 'bg-sky-600 dark:bg-sky-500',
  muted: 'bg-muted-foreground/50',
}
export const toneSoft: Record<Tone, string> = {
  default: 'bg-muted text-foreground',
  success: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  warning: 'bg-orange-500/10 text-orange-700 dark:text-orange-300',
  danger: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
  info: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
  muted: 'bg-muted text-muted-foreground',
}

/** Theme-aware chart palette (--chart-1..5 follow the color theme). */
export const chartColors = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
]

/* ------------------------------------------------------------ shell */

/**
 * Frame of every widget: title (from the catalog), optional link to the
 * source page, and a skeleton while the (simulated) query loads.
 */
export function WidgetCard({
  id,
  to,
  action,
  children,
  className,
}: {
  id: string
  /** Source page link ("open" arrow in the header). */
  to?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  const meta = widgetById(id)
  const loading = useSimulatedLoading(`widget-${id}`, 450)
  return (
    <Card
      className={cn('h-full gap-0 py-0', className)}
      data-testid={`widget-${id}`}
    >
      <CardHeader className='flex flex-row items-center gap-2 border-b px-4 py-2.5'>
        <CardTitle className='min-w-0 flex-1 truncate text-sm font-semibold'>
          {meta?.title ?? id}
        </CardTitle>
        {action}
        {to && (
          <Link
            to={to}
            className='text-muted-foreground hover:text-foreground'
            aria-label={`Open ${meta?.title ?? id}`}
          >
            <ArrowUpRight className='size-4' />
          </Link>
        )}
      </CardHeader>
      <CardContent className='flex-1 p-4'>
        {loading ? <WidgetSkeleton kind={meta?.kind} /> : children}
      </CardContent>
    </Card>
  )
}

function WidgetSkeleton({ kind }: { kind?: string }) {
  if (kind === 'kpi')
    return (
      <div className='space-y-2'>
        <Skeleton className='h-8 w-24' />
        <Skeleton className='h-3 w-32' />
        <div className='flex gap-3 pt-2'>
          <Skeleton className='h-4 w-14' />
          <Skeleton className='h-4 w-14' />
          <Skeleton className='h-4 w-14' />
        </div>
      </div>
    )
  if (kind === 'chart') return <Skeleton className='h-44 w-full' />
  return (
    <div className='space-y-2'>
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className='h-6 w-full' />
      ))}
    </div>
  )
}

/* ------------------------------------------------------------ KPI */

export function Kpi({
  value,
  label,
  tone = 'default',
  className,
}: {
  value: ReactNode
  label?: ReactNode
  tone?: Tone
  className?: string
}) {
  return (
    <div className={className}>
      <div
        className={cn(
          'text-3xl font-bold tracking-tight tabular-nums',
          toneText[tone]
        )}
      >
        {value}
      </div>
      {label && <div className='text-xs text-muted-foreground'>{label}</div>}
    </div>
  )
}

/** Small labelled numbers under a KPI. */
export function StatRow({
  items,
}: {
  items: { label: string; value: ReactNode; tone?: Tone }[]
}) {
  return (
    <div className='mt-3 grid grid-cols-[repeat(auto-fit,minmax(4.5rem,1fr))] gap-2 border-t pt-3'>
      {items.map((it) => (
        <div key={it.label} className='min-w-0'>
          <div
            className={cn(
              'text-base font-semibold tabular-nums',
              toneText[it.tone ?? 'default']
            )}
          >
            {it.value}
          </div>
          <div className='truncate text-[11px] text-muted-foreground'>
            {it.label}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------ progress */

export function ProgressBar({
  value,
  max,
  tone = 'info',
  className,
}: {
  value: number
  max: number
  tone?: Tone
  className?: string
}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div
      className={cn(
        'h-2 w-full overflow-hidden rounded-full bg-muted',
        className
      )}
    >
      <div
        className={cn('h-full rounded-full transition-all', toneBg[tone])}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

/** Horizontal stacked bar for parts of a whole (e.g. statuses). */
export function SegmentBar({
  items,
}: {
  items: { label: string; value: number; tone: Tone }[]
}) {
  const total = items.reduce((s, i) => s + i.value, 0)
  return (
    <div className='space-y-2'>
      <div className='flex h-2.5 w-full overflow-hidden rounded-full bg-muted'>
        {items.map(
          (i) =>
            i.value > 0 && (
              <div
                key={i.label}
                className={toneBg[i.tone]}
                style={{ width: `${(i.value / Math.max(total, 1)) * 100}%` }}
                title={`${i.label}: ${i.value}`}
              />
            )
        )}
      </div>
      <div className='flex flex-wrap gap-x-3 gap-y-1 text-xs'>
        {items.map((i) => (
          <span key={i.label} className='flex items-center gap-1.5'>
            <span className={cn('size-2 rounded-full', toneBg[i.tone])} />
            <span className='text-muted-foreground'>{i.label}</span>
            <span className='font-semibold tabular-nums'>{i.value}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ list */

export type ListItem = {
  key: string
  primary: ReactNode
  secondary?: ReactNode
  right?: ReactNode
  tone?: Tone
}

export function WidgetList({
  items,
  empty = 'Nothing to show.',
  max = 6,
}: {
  items: ListItem[]
  empty?: string
  max?: number
}) {
  if (items.length === 0)
    return (
      <p className='py-6 text-center text-sm text-muted-foreground'>{empty}</p>
    )
  return (
    <div>
      <ul className='divide-y'>
        {items.slice(0, max).map((it) => (
          <li key={it.key} className='flex items-center gap-3 py-2 text-sm'>
            <div className='min-w-0 flex-1'>
              <div className='truncate font-medium'>{it.primary}</div>
              {it.secondary && (
                <div className='truncate text-xs text-muted-foreground'>
                  {it.secondary}
                </div>
              )}
            </div>
            {it.right && (
              <span
                className={cn(
                  'shrink-0 rounded-md px-2 py-0.5 text-xs font-medium',
                  toneSoft[it.tone ?? 'default']
                )}
              >
                {it.right}
              </span>
            )}
          </li>
        ))}
      </ul>
      {items.length > max && (
        <p className='pt-2 text-xs text-muted-foreground'>
          +{items.length - max} more
        </p>
      )}
    </div>
  )
}

/* ------------------------------------------------------------ charts */

const axisTick = { fontSize: 11, fill: 'var(--muted-foreground)' }

function ChartTooltip() {
  return (
    <Tooltip
      cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
      contentStyle={{
        background: 'var(--popover)',
        border: '1px solid var(--border)',
        borderRadius: 8,
        fontSize: 12,
        color: 'var(--popover-foreground)',
      }}
    />
  )
}

/** Simple vertical bar chart. Multiple series stack when `stacked`. */
export function BarChartMini({
  data,
  series = [{ key: 'value', label: 'Value' }],
  stacked,
  height = 180,
}: {
  data: Record<string, string | number>[]
  series?: { key: string; label: string; color?: string }[]
  stacked?: boolean
  height?: number
}) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width='100%' height='100%'>
        <BarChart
          data={data}
          margin={{ top: 4, right: 4, left: -18, bottom: 0 }}
        >
          <CartesianGrid vertical={false} stroke='var(--border)' />
          <XAxis
            dataKey='name'
            tick={axisTick}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          {ChartTooltip()}
          {series.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stackId={stacked ? 'a' : undefined}
              fill={s.color ?? chartColors[i % chartColors.length]}
              radius={stacked && i < series.length - 1 ? 0 : [4, 4, 0, 0]}
              maxBarSize={36}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Donut with a legend on the side. */
export function DonutMini({
  data,
  height = 180,
  centerLabel,
}: {
  data: { name: string; value: number; color?: string }[]
  height?: number
  centerLabel?: ReactNode
}) {
  const total = data.reduce((s, d) => s + d.value, 0)
  return (
    <div className='flex items-center gap-4'>
      <div className='relative shrink-0' style={{ height, width: height }}>
        <ResponsiveContainer width='100%' height='100%'>
          <PieChart>
            <Pie
              data={data}
              dataKey='value'
              nameKey='name'
              innerRadius='62%'
              outerRadius='95%'
              paddingAngle={2}
              strokeWidth={0}
            >
              {data.map((d, i) => (
                <Cell
                  key={d.name}
                  fill={d.color ?? chartColors[i % chartColors.length]}
                />
              ))}
            </Pie>
            {ChartTooltip()}
          </PieChart>
        </ResponsiveContainer>
        <div className='pointer-events-none absolute inset-0 grid place-items-center text-center'>
          <div>
            <div className='text-xl font-bold tabular-nums'>{total}</div>
            {centerLabel && (
              <div className='text-[11px] text-muted-foreground'>
                {centerLabel}
              </div>
            )}
          </div>
        </div>
      </div>
      <ul className='min-w-0 flex-1 space-y-1.5 text-xs'>
        {data.map((d, i) => (
          <li key={d.name} className='flex items-center gap-2'>
            <span
              className='size-2.5 shrink-0 rounded-sm'
              style={{
                background: d.color ?? chartColors[i % chartColors.length],
              }}
            />
            <span className='min-w-0 flex-1 truncate text-muted-foreground'>
              {d.name}
            </span>
            <span className='font-semibold tabular-nums'>{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export const fmtNum = (n: number, digits = 0) =>
  n.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
