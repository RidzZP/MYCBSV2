import { useNavigate } from '@tanstack/react-router'
import { Check, ChevronsUpDown, LayoutGrid } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { cardColors, cardIcons } from '@/features/access/data/appearance'
import { useAccessStore, useCurrentAccess } from '@/features/access/data/store'

/** Sidebar header: the active access card, with quick switching. */
export function WorkspaceSwitcher() {
  const { isMobile } = useSidebar()
  const navigate = useNavigate()
  const { workspace, cards } = useCurrentAccess()
  const selectWorkspace = useAccessStore((s) => s.selectWorkspace)
  const Icon = workspace ? cardIcons[workspace.icon] : LayoutGrid
  const single = cards.length <= 1

  const identity = (
    <>
      <div
        className={cn(
          'flex aspect-square size-8 items-center justify-center rounded-lg text-white',
          workspace ? cardColors[workspace.color].solid : 'bg-sidebar-primary'
        )}
      >
        <Icon className='size-4' />
      </div>
      <div className='grid flex-1 text-start text-sm leading-tight'>
        <span className='truncate font-semibold'>
          {workspace?.name ?? 'MyCBS'}
        </span>
        <span className='truncate text-xs'>MyCBS Workspace</span>
      </div>
    </>
  )

  // Only one card: show it as a static header, nothing to switch to.
  if (single) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size='lg' className='pointer-events-none'>
            {identity}
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    )
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size='lg'
              className='data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground'
            >
              {identity}
              <ChevronsUpDown className='ms-auto' />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className='w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg'
            align='start'
            side={isMobile ? 'bottom' : 'right'}
            sideOffset={4}
          >
            <DropdownMenuLabel className='text-xs text-muted-foreground'>
              Workspaces
            </DropdownMenuLabel>
            {cards.map((w) => {
              const WIcon = cardIcons[w.icon]
              return (
                <DropdownMenuItem
                  key={w.id}
                  className='gap-2 p-2'
                  onClick={() => {
                    selectWorkspace(w.id)
                    navigate({ to: '/' })
                  }}
                >
                  <div
                    className={cn(
                      'flex size-6 items-center justify-center rounded-sm text-white',
                      cardColors[w.color].solid
                    )}
                  >
                    <WIcon className='size-3.5 shrink-0' />
                  </div>
                  {w.name}
                  {w.id === workspace?.id && <Check className='ms-auto' />}
                </DropdownMenuItem>
              )
            })}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className='gap-2 p-2'
              onClick={() => navigate({ to: '/workspaces' })}
            >
              <div className='flex size-6 items-center justify-center rounded-md border bg-background'>
                <LayoutGrid className='size-4' />
              </div>
              <div className='font-medium text-muted-foreground'>
                All workspaces
              </div>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
