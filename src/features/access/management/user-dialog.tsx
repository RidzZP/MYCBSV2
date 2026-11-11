import { useState } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/password-input'
import { cardColors, cardIcons } from '../data/appearance'
import { type AppUser, type Workspace, newId } from '../data/store'

export const emptyUser = (): AppUser => ({
  id: '',
  username: '',
  password: '',
  name: '',
  email: '',
  isMaster: false,
  workspaceIds: [],
  isActive: true,
})

export function UserDialog({
  user,
  cards,
  existingUsernames,
  onClose,
  onSave,
}: {
  user: AppUser
  cards: Workspace[]
  existingUsernames: string[]
  onClose: () => void
  onSave: (u: AppUser) => void
}) {
  const isNew = !user.id
  const [draft, setDraft] = useState<AppUser>({ ...user, password: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const field = (k: 'username' | 'name' | 'email', label: string) => (
    <div className='space-y-1.5'>
      <Label htmlFor={`user-${k}`}>{label}</Label>
      <Input
        id={`user-${k}`}
        value={draft[k]}
        onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
        aria-invalid={!!errors[k]}
      />
      {errors[k] && <p className='text-xs text-destructive'>{errors[k]}</p>}
    </div>
  )

  const toggleCard = (id: string, on: boolean) =>
    setDraft({
      ...draft,
      workspaceIds: on
        ? [...draft.workspaceIds, id]
        : draft.workspaceIds.filter((x) => x !== id),
    })

  const submit = () => {
    const e: Record<string, string> = {}
    const username = draft.username.trim()
    if (!username) e.username = 'Username is required.'
    else if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username))
      e.username = '3–30 characters: letters, numbers, dot, dash, underscore.'
    else if (
      existingUsernames.some((n) => n.toLowerCase() === username.toLowerCase())
    )
      e.username = 'Username is already used.'
    if (!draft.name.trim()) e.name = 'Name is required.'
    if (draft.email && !/^\S+@\S+\.\S+$/.test(draft.email))
      e.email = 'Invalid email address.'
    if (isNew && draft.password.length < 6)
      e.password = 'Password must be at least 6 characters.'
    if (!isNew && draft.password && draft.password.length < 6)
      e.password = 'Password must be at least 6 characters.'
    if (!draft.isMaster && draft.workspaceIds.length === 0)
      e.cards = 'Assign at least one card.'
    setErrors(e)
    if (Object.keys(e).length) return
    onSave({
      ...draft,
      id: draft.id || newId('u'),
      username,
      name: draft.name.trim(),
      email: draft.email.trim(),
      password: draft.password || user.password,
    })
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='flex max-h-[92vh] flex-col sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>{isNew ? 'Add User' : 'Edit User'}</DialogTitle>
        </DialogHeader>
        <div className='-mx-6 flex-1 space-y-4 overflow-y-auto px-6 py-1'>
          <div className='grid gap-4 sm:grid-cols-2'>
            {field('username', 'Username')}
            {field('name', 'Full Name')}
            {field('email', 'Email')}
            <div className='space-y-1.5'>
              <Label htmlFor='user-password'>
                Password
                {!isNew && (
                  <span className='font-normal text-muted-foreground'>
                    {' '}
                    (leave blank to keep)
                  </span>
                )}
              </Label>
              <PasswordInput
                id='user-password'
                value={draft.password}
                onChange={(e) =>
                  setDraft({ ...draft, password: e.target.value })
                }
                placeholder='********'
              />
              {errors.password && (
                <p className='text-xs text-destructive'>{errors.password}</p>
              )}
            </div>
          </div>

          <label className='flex items-start gap-2 rounded-md border p-3 text-sm'>
            <Checkbox
              className='mt-0.5'
              checked={draft.isMaster}
              onCheckedChange={(v) =>
                setDraft({ ...draft, isMaster: v === true })
              }
            />
            <span>
              <span className='font-medium'>Master access</span>
              <span className='block text-xs text-muted-foreground'>
                Can enter every active card, including cards created later.
              </span>
            </span>
          </label>

          <div className='space-y-2'>
            <Label>Card Access</Label>
            <div
              className={cn(
                'grid gap-2 sm:grid-cols-2',
                draft.isMaster && 'pointer-events-none opacity-50'
              )}
            >
              {cards.map((c) => {
                const I = cardIcons[c.icon]
                const checked =
                  draft.isMaster || draft.workspaceIds.includes(c.id)
                return (
                  <label
                    key={c.id}
                    className={cn(
                      'flex items-center gap-2 rounded-md border p-2 text-sm transition-colors',
                      checked && 'border-primary/50 bg-primary/5'
                    )}
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(v) => toggleCard(c.id, v === true)}
                      aria-label={c.name}
                    />
                    <span
                      className={cn(
                        'flex size-6 items-center justify-center rounded text-white',
                        cardColors[c.color].solid
                      )}
                    >
                      <I className='size-3.5' />
                    </span>
                    <span className='min-w-0 flex-1 truncate'>{c.name}</span>
                    {!c.isActive && (
                      <span className='text-xs text-muted-foreground'>
                        inactive
                      </span>
                    )}
                  </label>
                )
              })}
            </div>
            {errors.cards && (
              <p className='text-xs text-destructive'>{errors.cards}</p>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button variant={isNew ? 'success' : 'warning'} onClick={submit}>
            {isNew ? 'Save User' : 'Update User'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
