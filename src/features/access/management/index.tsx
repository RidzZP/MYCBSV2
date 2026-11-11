import { useMemo, useState } from 'react'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ActiveToggle, RowActions } from '@/components/row-actions'
import { SkedPage } from '@/features/flight-sked/components/sked-page'
import { TableSkeleton } from '@/features/flight-sked/components/sked-skeleton'
import { cardColors, cardIcons } from '../data/appearance'
import { summarizeMenus } from '../data/catalog'
import {
  type AppUser,
  type Workspace,
  cardMenus,
  useAccessStore,
  useCurrentAccess,
} from '../data/store'
import { CardDialog, emptyCard } from './card-dialog'
import { UserDialog, emptyUser } from './user-dialog'
import { WidgetsTab } from './widgets-tab'

export function AccessManagement() {
  const [tab, setTab] = useState('cards')
  return (
    <SkedPage title='Access Management'>
      <Tabs value={tab} onValueChange={setTab} className='gap-4'>
        <TabsList>
          <TabsTrigger value='cards'>Cards</TabsTrigger>
          <TabsTrigger value='users'>Users</TabsTrigger>
          <TabsTrigger value='widgets'>Widgets</TabsTrigger>
        </TabsList>
        <TabsContent value='cards'>
          <CardsTab />
        </TabsContent>
        <TabsContent value='users'>
          <UsersTab />
        </TabsContent>
        <TabsContent value='widgets'>
          <WidgetsTab />
        </TabsContent>
      </Tabs>
    </SkedPage>
  )
}

function CardChip({ card }: { card: Workspace }) {
  const I = cardIcons[card.icon]
  return (
    <span
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-md text-white',
        cardColors[card.color].solid
      )}
    >
      <I className='size-4' />
    </span>
  )
}

function Toolbar({
  query,
  onQuery,
  placeholder,
  addLabel,
  onAdd,
}: {
  query: string
  onQuery: (v: string) => void
  placeholder: string
  addLabel: string
  onAdd: () => void
}) {
  return (
    <div className='flex flex-wrap items-center gap-2'>
      <div className='relative w-full max-w-sm'>
        <Search className='absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
        <Input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={placeholder}
          className='ps-8'
        />
      </div>
      <Button variant='success' className='ms-auto' onClick={onAdd}>
        <Plus /> {addLabel}
      </Button>
    </div>
  )
}

/* ------------------------------------------------------------ cards */

function CardsTab() {
  const { workspaces, users, saveWorkspace, deleteWorkspace } = useAccessStore()
  const { workspace: current } = useCurrentAccess()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Workspace | null>(null)
  const [deleting, setDeleting] = useState<Workspace | null>(null)
  const loading = useSimulatedLoading(`access-cards-${query}`, 300)

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return workspaces.filter(
      (w) =>
        !q ||
        w.name.toLowerCase().includes(q) ||
        w.description.toLowerCase().includes(q)
    )
  }, [workspaces, query])

  const usersOf = (w: Workspace) =>
    users.filter((u) => u.isMaster || u.workspaceIds.includes(w.id)).length

  const toggle = (w: Workspace) => {
    if (w.id === current?.id && w.isActive) {
      toast.error('You cannot deactivate the card you are currently using.')
      return
    }
    saveWorkspace({ ...w, isActive: !w.isActive })
    toast.success(`${w.name} is now ${w.isActive ? 'inactive' : 'active'}.`)
  }

  return (
    <div className='space-y-3'>
      <Toolbar
        query={query}
        onQuery={setQuery}
        placeholder='Search card…'
        addLabel='Add Card'
        onAdd={() => setEditing(emptyCard())}
      />
      {loading ? (
        <TableSkeleton rows={6} withToolbar={false} />
      ) : (
        <div className='rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-px border-e text-center'>
                  Action
                </TableHead>
                <TableHead>Card</TableHead>
                <TableHead>Menus</TableHead>
                <TableHead className='text-end'>Submenus</TableHead>
                <TableHead className='text-end'>Users</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className='h-20 text-center text-muted-foreground'
                  >
                    No card found.
                  </TableCell>
                </TableRow>
              )}
              {rows.map((w) => {
                const menus = summarizeMenus(cardMenus(w))
                const leaves = menus.reduce((s, m) => s + m.leaves.length, 0)
                return (
                  <TableRow key={w.id} data-testid='card-row'>
                    <TableCell className='w-px border-e'>
                      <RowActions
                        toggle={
                          <ActiveToggle
                            active={w.isActive}
                            onToggle={() => toggle(w)}
                          />
                        }
                      >
                        <Button
                          size='icon'
                          variant='ghost'
                          className='text-orange-500'
                          aria-label={`Edit ${w.name}`}
                          onClick={() => setEditing(w)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          size='icon'
                          variant='ghost'
                          className='text-destructive'
                          aria-label={`Delete ${w.name}`}
                          onClick={() => {
                            if (w.id === current?.id) {
                              toast.error(
                                'You cannot delete the card you are currently using.'
                              )
                              return
                            }
                            setDeleting(w)
                          }}
                        >
                          <Trash2 />
                        </Button>
                      </RowActions>
                    </TableCell>
                    <TableCell>
                      <div className='flex items-center gap-2'>
                        <CardChip card={w} />
                        <div className='min-w-0'>
                          <div className='font-medium'>
                            {w.name}
                            {w.allMenus && (
                              <Badge variant='outline' className='ms-2'>
                                All menus
                              </Badge>
                            )}
                          </div>
                          <div className='max-w-72 truncate text-xs text-muted-foreground'>
                            {w.description || '-'}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className='max-w-md whitespace-normal'>
                      <div className='flex flex-wrap gap-1'>
                        {menus.slice(0, 6).map((m) => (
                          <Badge
                            key={`${m.group}-${m.title}`}
                            variant='secondary'
                            className='font-normal'
                          >
                            {m.title}
                          </Badge>
                        ))}
                        {menus.length > 6 && (
                          <Badge variant='outline' className='font-normal'>
                            +{menus.length - 6}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className='text-end tabular-nums'>
                      {leaves}
                    </TableCell>
                    <TableCell className='text-end tabular-nums'>
                      {usersOf(w)}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {editing && (
        <CardDialog
          card={editing}
          existingNames={workspaces
            .filter((w) => w.id !== editing.id)
            .map((w) => w.name)}
          onClose={() => setEditing(null)}
          onSave={(w) => {
            saveWorkspace(w)
            toast.success(
              editing.id ? `Card ${w.name} updated.` : `Card ${w.name} added.`
            )
            setEditing(null)
          }}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='Delete card'
        desc={`Delete card "${deleting?.name}"? Users assigned to it will lose this access.`}
        confirmText='Delete'
        destructive
        handleConfirm={() => {
          if (deleting) {
            deleteWorkspace(deleting.id)
            toast.success(`Card ${deleting.name} deleted.`)
          }
          setDeleting(null)
        }}
      />
    </div>
  )
}

/* ------------------------------------------------------------ users */

function UsersTab() {
  const { users, workspaces, saveUser, deleteUser } = useAccessStore()
  const { user: me } = useCurrentAccess()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<AppUser | null>(null)
  const [deleting, setDeleting] = useState<AppUser | null>(null)
  const loading = useSimulatedLoading(`access-users-${query}`, 300)

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return users.filter(
      (u) =>
        !q ||
        u.username.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    )
  }, [users, query])

  const toggle = (u: AppUser) => {
    if (u.id === me?.id) {
      toast.error('You cannot deactivate your own account.')
      return
    }
    saveUser({ ...u, isActive: !u.isActive })
    toast.success(`${u.username} is now ${u.isActive ? 'inactive' : 'active'}.`)
  }

  return (
    <div className='space-y-3'>
      <Toolbar
        query={query}
        onQuery={setQuery}
        placeholder='Search username, name or email…'
        addLabel='Add User'
        onAdd={() => setEditing(emptyUser())}
      />
      {loading ? (
        <TableSkeleton rows={4} withToolbar={false} />
      ) : (
        <div className='rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-px border-e text-center'>
                  Action
                </TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Card Access</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className='h-20 text-center text-muted-foreground'
                  >
                    No user found.
                  </TableCell>
                </TableRow>
              )}
              {rows.map((u) => {
                const cards = u.isMaster
                  ? []
                  : workspaces.filter((w) => u.workspaceIds.includes(w.id))
                return (
                  <TableRow key={u.id} data-testid='user-row'>
                    <TableCell className='w-px border-e'>
                      <RowActions
                        toggle={
                          <ActiveToggle
                            active={u.isActive}
                            onToggle={() => toggle(u)}
                          />
                        }
                      >
                        <Button
                          size='icon'
                          variant='ghost'
                          className='text-orange-500'
                          aria-label={`Edit ${u.username}`}
                          onClick={() => setEditing(u)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          size='icon'
                          variant='ghost'
                          className='text-destructive'
                          aria-label={`Delete ${u.username}`}
                          onClick={() => {
                            if (u.id === me?.id) {
                              toast.error('You cannot delete your own account.')
                              return
                            }
                            setDeleting(u)
                          }}
                        >
                          <Trash2 />
                        </Button>
                      </RowActions>
                    </TableCell>
                    <TableCell className='font-mono'>{u.username}</TableCell>
                    <TableCell className='font-medium'>
                      {u.name}
                      {u.id === me?.id && (
                        <Badge variant='outline' className='ms-2'>
                          You
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>{u.email || '-'}</TableCell>
                    <TableCell className='max-w-md whitespace-normal'>
                      {u.isMaster ? (
                        <Badge className='bg-slate-700 text-white dark:bg-slate-600'>
                          Master — all cards
                        </Badge>
                      ) : (
                        <div className='flex flex-wrap gap-1'>
                          {cards.map((w) => (
                            <Badge
                              key={w.id}
                              variant='secondary'
                              className={cn(
                                'font-normal',
                                cardColors[w.color].soft
                              )}
                            >
                              {w.name}
                            </Badge>
                          ))}
                          {cards.length === 0 && (
                            <span className='text-xs text-muted-foreground'>
                              No card
                            </span>
                          )}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {editing && (
        <UserDialog
          user={editing}
          cards={workspaces}
          existingUsernames={users
            .filter((u) => u.id !== editing.id)
            .map((u) => u.username)}
          onClose={() => setEditing(null)}
          onSave={(u) => {
            if (u.id === me?.id && !u.isMaster && me.isMaster) {
              toast.warning(
                'You removed your own master access — it applies after you switch cards.'
              )
            }
            saveUser(u)
            toast.success(
              editing.id
                ? `User ${u.username} updated.`
                : `User ${u.username} added.`
            )
            setEditing(null)
          }}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='Delete user'
        desc={`Delete user "${deleting?.username}"? This account will no longer be able to sign in.`}
        confirmText='Delete'
        destructive
        handleConfirm={() => {
          if (deleting) {
            deleteUser(deleting.id)
            toast.success(`User ${deleting.username} deleted.`)
          }
          setDeleting(null)
        }}
      />
    </div>
  )
}
