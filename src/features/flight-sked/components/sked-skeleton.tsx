import { Skeleton } from '@/components/ui/skeleton'
import { BLOCKS_PER_ROW } from '../data/constants'

/**
 * Loading placeholder for the schedule grid: search toolbar, then per
 * aircraft a yellow-header bar, the label column and BLOCKS_PER_ROW blocks.
 */
export function SkedGridSkeleton({
  tails = 3,
  wide,
  withToolbar = true,
}: {
  tails?: number
  /** full-width tail header (week views) */
  wide?: boolean
  withToolbar?: boolean
}) {
  return (
    <div className='flex flex-col gap-4'>
      {withToolbar && (
        <div className='flex flex-wrap items-center gap-4'>
          <Skeleton className='h-9 w-full max-w-sm' />
          <Skeleton className='h-9 w-40' />
          <Skeleton className='h-9 w-40' />
          <Skeleton className='h-5 w-24' />
        </div>
      )}
      {Array.from({ length: tails }, (_, t) => (
        <div key={t} className='flex flex-col gap-1'>
          <Skeleton
            className={
              wide ? 'h-10 w-full rounded-t-sm' : 'h-8 w-48 rounded-t-sm'
            }
          />
          <Skeleton className='h-5 w-40' />
          <div className='flex items-stretch gap-1 overflow-hidden'>
            <Skeleton className='h-32 w-48 shrink-0' />
            {Array.from({ length: BLOCKS_PER_ROW }, (_, b) => (
              <Skeleton key={b} className='h-32 w-28 shrink-0' />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/** Loading placeholder for list pages (Draft Sked, Request for Flight). */
export function TableSkeleton({
  rows = 8,
  withToolbar = true,
}: {
  rows?: number
  withToolbar?: boolean
}) {
  return (
    <div className='flex flex-col gap-4'>
      {withToolbar && (
        <div className='flex flex-wrap items-end gap-2'>
          <Skeleton className='h-9 w-56' />
          <Skeleton className='h-9 w-24' />
          <Skeleton className='h-9 w-20' />
        </div>
      )}
      <div className='flex flex-col gap-2 rounded-md border p-2'>
        <Skeleton className='h-9 w-full' />
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className='h-12 w-full' />
        ))}
      </div>
    </div>
  )
}

/** Loading placeholder for the Flight Following station chains. */
export function ChainSkeleton({ tails = 3 }: { tails?: number }) {
  return (
    <div className='flex flex-col gap-6'>
      {Array.from({ length: tails }, (_, t) => (
        <div key={t} className='flex flex-col gap-2'>
          <Skeleton className='h-6 w-24' />
          <Skeleton className='h-28 w-full' />
        </div>
      ))}
    </div>
  )
}
