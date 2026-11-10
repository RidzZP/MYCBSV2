import { Skeleton } from '@/components/ui/skeleton'

/**
 * Generic full-page skeleton, used as the router's pending component while
 * a lazy route chunk (or its loader) is still on its way.
 */
export function PageSkeleton() {
  return (
    <div className='flex flex-1 flex-col gap-4 px-4 py-6 sm:gap-6'>
      <div className='flex items-center justify-between'>
        <div className='space-y-2'>
          <Skeleton className='h-7 w-56' />
          <Skeleton className='h-4 w-80' />
        </div>
        <Skeleton className='h-9 w-28' />
      </div>
      <div className='flex flex-wrap gap-4'>
        <Skeleton className='h-72 flex-1' />
        <Skeleton className='h-72 w-72' />
      </div>
      <Skeleton className='h-64 w-full' />
    </div>
  )
}
