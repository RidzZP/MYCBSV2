import { useNavigate } from '@tanstack/react-router'
import { ArrowRight, LayoutGrid, LogOut } from 'lucide-react'
import { Logo } from '@/assets/logo'
import { cn } from '@/lib/utils'
import useDialogState from '@/hooks/use-dialog-state'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { SignOutDialog } from '@/components/sign-out-dialog'
import { ThemeSwitch } from '@/components/theme-switch'
import { cardColors, cardIcons } from './data/appearance'
import { summarizeMenus } from './data/catalog'
import {
  type Workspace,
  cardMenus,
  useAccessStore,
  useCurrentAccess,
} from './data/store'

/** Landing page after sign-in: the cards this user may enter. */
export function Workspaces() {
  const navigate = useNavigate()
  const { user, cards } = useCurrentAccess()
  const selectWorkspace = useAccessStore((s) => s.selectWorkspace)
  const loading = useSimulatedLoading('workspaces', 400)
  const [signOut, setSignOut] = useDialogState()

  const enter = (w: Workspace) => {
    selectWorkspace(w.id)
    navigate({ to: '/' })
  }

  return (
    <div className='min-h-svh bg-muted/30'>
      <header className='sticky top-0 z-10 border-b bg-background/95 backdrop-blur'>
        <div className='mx-auto flex h-14 max-w-7xl items-center gap-3 px-4'>
          <Logo className='size-6' />
          <span className='font-semibold'>MyCBS</span>
          <div className='ms-auto flex items-center gap-2'>
            <div className='hidden text-end text-xs leading-tight sm:block'>
              <div className='font-medium'>{user?.name}</div>
              <div className='text-muted-foreground'>{user?.email}</div>
            </div>
            <ThemeSwitch />
            <Button
              variant='outline'
              size='sm'
              onClick={() => setSignOut(true)}
            >
              <LogOut /> Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className='mx-auto max-w-7xl px-4 py-8'>
        <div className='mb-6'>
          <h1 className='text-2xl font-bold tracking-tight'>
            Welcome, {user?.name}
          </h1>
          <p className='text-sm text-muted-foreground'>
            Choose a workspace to continue.
          </p>
        </div>

        {loading ? (
          <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className='space-y-4 rounded-xl border bg-card p-5'>
                <div className='flex items-center gap-3'>
                  <Skeleton className='size-11 rounded-lg' />
                  <div className='flex-1 space-y-2'>
                    <Skeleton className='h-4 w-1/2' />
                    <Skeleton className='h-3 w-3/4' />
                  </div>
                </div>
                <div className='flex flex-wrap gap-2'>
                  {Array.from({ length: 4 }).map((__, j) => (
                    <Skeleton key={j} className='h-5 w-20' />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : cards.length === 0 ? (
          <div className='flex flex-col items-center gap-2 rounded-xl border border-dashed bg-card p-12 text-center'>
            <LayoutGrid className='size-8 text-muted-foreground' />
            <p className='font-medium'>No workspace assigned</p>
            <p className='text-sm text-muted-foreground'>
              Your account has no access card yet. Please contact the
              administrator.
            </p>
          </div>
        ) : (
          <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
            {cards.map((w) => (
              <WorkspaceCard key={w.id} workspace={w} onEnter={enter} />
            ))}
          </div>
        )}
      </main>

      <SignOutDialog open={!!signOut} onOpenChange={setSignOut} />
    </div>
  )
}

function WorkspaceCard({
  workspace: w,
  onEnter,
}: {
  workspace: Workspace
  onEnter: (w: Workspace) => void
}) {
  const Icon = cardIcons[w.icon]
  const color = cardColors[w.color]
  const menus = summarizeMenus(cardMenus(w))

  return (
    <button
      type='button'
      onClick={() => onEnter(w)}
      data-testid={`workspace-${w.id}`}
      className={cn(
        'group flex flex-col gap-4 rounded-xl border bg-card p-5 text-start shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        color.ring
      )}
    >
      <div className='flex items-center gap-3'>
        <div
          className={cn(
            'flex size-11 shrink-0 items-center justify-center rounded-lg text-white',
            color.solid
          )}
        >
          <Icon className='size-5' />
        </div>
        <div className='min-w-0 flex-1 font-semibold'>{w.name}</div>
        <ArrowRight className='size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5' />
      </div>

      <div className='flex flex-wrap gap-1.5'>
        {menus.map((m) => (
          <Badge
            key={`${m.group}-${m.title}`}
            variant='secondary'
            className={cn('font-normal', color.soft)}
          >
            {m.title}
          </Badge>
        ))}
      </div>
    </button>
  )
}
