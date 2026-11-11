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
import { Textarea } from '@/components/ui/textarea'
import {
  type CardColorKey,
  type CardIconKey,
  cardColors,
  cardIcons,
} from '../data/appearance'
import { type Workspace, newId } from '../data/store'
import { DefaultWidgetsPicker } from './default-widgets-picker'
import { MenuTreePicker } from './menu-tree-picker'

export const emptyCard = (): Workspace => ({
  id: '',
  name: '',
  description: '',
  icon: 'grid',
  color: 'sky',
  menus: [],
  allMenus: false,
  isActive: true,
})

export function CardDialog({
  card,
  existingNames,
  onClose,
  onSave,
}: {
  card: Workspace
  existingNames: string[]
  onClose: () => void
  onSave: (w: Workspace) => void
}) {
  const [draft, setDraft] = useState<Workspace>(card)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const isNew = !card.id

  const submit = () => {
    const e: Record<string, string> = {}
    const name = draft.name.trim()
    if (!name) e.name = 'Card name is required.'
    else if (existingNames.some((n) => n.toLowerCase() === name.toLowerCase()))
      e.name = 'A card with this name already exists.'
    if (!draft.allMenus && draft.menus.length === 0)
      e.menus = 'Select at least one menu / submenu.'
    setErrors(e)
    if (Object.keys(e).length) return
    onSave({
      ...draft,
      name,
      description: draft.description.trim(),
      id: draft.id || newId('card'),
    })
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='flex max-h-[92vh] flex-col sm:max-w-3xl'>
        <DialogHeader>
          <DialogTitle>{isNew ? 'Add Card' : 'Edit Card'}</DialogTitle>
        </DialogHeader>
        <div className='-mx-6 flex-1 space-y-4 overflow-y-auto px-6 py-1'>
          <div className='grid gap-4 sm:grid-cols-2'>
            <div className='space-y-1.5'>
              <Label htmlFor='card-name'>Card Name</Label>
              <Input
                id='card-name'
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder='e.g. Commercial'
                aria-invalid={!!errors.name}
              />
              {errors.name && (
                <p className='text-xs text-destructive'>{errors.name}</p>
              )}
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='card-desc'>Description</Label>
              <Textarea
                id='card-desc'
                rows={1}
                value={draft.description}
                onChange={(e) =>
                  setDraft({ ...draft, description: e.target.value })
                }
                placeholder='Short explanation shown on the card'
                className='min-h-9'
              />
            </div>
          </div>

          <div className='grid gap-4 sm:grid-cols-2'>
            <div className='space-y-1.5'>
              <Label>Icon</Label>
              <div className='flex flex-wrap gap-1.5'>
                {(Object.keys(cardIcons) as CardIconKey[]).map((k) => {
                  const I = cardIcons[k]
                  return (
                    <button
                      key={k}
                      type='button'
                      aria-label={`Icon ${k}`}
                      aria-pressed={draft.icon === k}
                      onClick={() => setDraft({ ...draft, icon: k })}
                      className={cn(
                        'flex size-8 items-center justify-center rounded-md border transition-colors hover:bg-table-hover',
                        draft.icon === k &&
                          'border-primary bg-primary/10 text-primary'
                      )}
                    >
                      <I className='size-4' />
                    </button>
                  )
                })}
              </div>
            </div>
            <div className='space-y-1.5'>
              <Label>Color</Label>
              <div className='flex flex-wrap gap-1.5'>
                {(Object.keys(cardColors) as CardColorKey[]).map((k) => (
                  <button
                    key={k}
                    type='button'
                    title={cardColors[k].label}
                    aria-label={`Color ${cardColors[k].label}`}
                    aria-pressed={draft.color === k}
                    onClick={() => setDraft({ ...draft, color: k })}
                    className={cn(
                      'size-8 rounded-md ring-offset-2 ring-offset-background transition-shadow',
                      cardColors[k].solid,
                      draft.color === k && 'ring-2 ring-foreground'
                    )}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className='space-y-2'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <Label>Menus &amp; Submenus</Label>
              <label className='flex items-center gap-2 text-sm'>
                <Checkbox
                  checked={draft.allMenus}
                  onCheckedChange={(v) =>
                    setDraft({ ...draft, allMenus: v === true })
                  }
                />
                Grant all menus (including future menus)
              </label>
            </div>
            <MenuTreePicker
              value={draft.menus}
              onChange={(menus) => setDraft({ ...draft, menus })}
              disabled={draft.allMenus}
            />
            {errors.menus && (
              <p className='text-xs text-destructive'>{errors.menus}</p>
            )}
          </div>

          <DefaultWidgetsPicker
            card={draft}
            onChange={(defaultWidgets) =>
              setDraft({ ...draft, defaultWidgets })
            }
          />
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button variant={isNew ? 'success' : 'warning'} onClick={submit}>
            {isNew ? 'Save Card' : 'Update Card'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
