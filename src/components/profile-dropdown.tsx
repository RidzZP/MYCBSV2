import { Link } from '@tanstack/react-router'
import { KeyRound, LayoutGrid, LogOut, UserCog } from 'lucide-react'
import useDialogState from '@/hooks/use-dialog-state'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SignOutDialog } from '@/components/sign-out-dialog'
import { isPathAllowed } from '@/features/access/data/catalog'
import { cardMenus, useCurrentAccess } from '@/features/access/data/store'
import { initialsOf } from '@/features/access/use-allowed-nav'

export function ProfileDropdown() {
  const [open, setOpen] = useDialogState()
  const { user, workspace, cards } = useCurrentAccess()
  const can = (url: string) => isPathAllowed(url, cardMenus(workspace))

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant='ghost'
            className='relative h-8 w-8 rounded-full'
            aria-label='Account menu'
          >
            <Avatar className='h-8 w-8'>
              <AvatarFallback>{initialsOf(user?.name)}</AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className='w-56' align='end' forceMount>
          <DropdownMenuLabel className='font-normal'>
            <div className='flex flex-col gap-1.5'>
              <p className='text-sm leading-none font-medium'>{user?.name}</p>
              <p className='text-xs leading-none text-muted-foreground'>
                {user?.email}
              </p>
              {workspace && (
                <p className='text-xs leading-none text-muted-foreground'>
                  Workspace: {workspace.name}
                </p>
              )}
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            {cards.length > 1 && (
              <DropdownMenuItem asChild>
                <Link to='/workspaces'>
                  <LayoutGrid /> Switch Workspace
                </Link>
              </DropdownMenuItem>
            )}
            {can('/settings') && (
              <DropdownMenuItem asChild>
                <Link to='/settings'>
                  <UserCog /> Profile
                </Link>
              </DropdownMenuItem>
            )}
            {can('/admin/change-password') && (
              <DropdownMenuItem asChild>
                <Link to='/admin/change-password'>
                  <KeyRound /> Change Password
                </Link>
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant='destructive' onClick={() => setOpen(true)}>
            <LogOut /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <SignOutDialog open={!!open} onOpenChange={setOpen} />
    </>
  )
}
