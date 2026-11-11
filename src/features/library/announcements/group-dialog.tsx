import { useMemo, useState } from 'react'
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
import { ScrollArea } from '@/components/ui/scroll-area'
import { FormRow } from '@/features/hr/components/shared'
import { hrDepartmentName } from '@/features/hr/data/mock'
import { type Staff } from '@/features/hr/data/schema'
import { type RecipientGroup } from '../data'

/** Recipient group: a name plus members picked from the Staff List. */
export function GroupDialog({
  open,
  onOpenChange,
  group,
  staff,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  group: RecipientGroup | null
  staff: Staff[]
  onSave: (name: string, memberIds: number[]) => string | null
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-2xl'>
        {open && (
          <Form
            group={group}
            staff={staff}
            onSave={onSave}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function Form({
  group,
  staff,
  onSave,
  onCancel,
}: {
  group: RecipientGroup | null
  staff: Staff[]
  onSave: (name: string, memberIds: number[]) => string | null
  onCancel: () => void
}) {
  const [name, setName] = useState(group?.name ?? '')
  const [selected, setSelected] = useState<Set<number>>(
    () => new Set(group?.memberIds ?? [])
  )
  const [query, setQuery] = useState('')
  const [selectedOnly, setSelectedOnly] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return staff
      .filter((s) => !selectedOnly || selected.has(s.id))
      .filter(
        (s) =>
          !q ||
          [s.name, s.loginId, hrDepartmentName(s.departmentId)]
            .join(' ')
            .toLowerCase()
            .includes(q)
      )
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [staff, query, selectedOnly, selected])

  const toggle = (id: number, on: boolean) =>
    setSelected((s) => {
      const n = new Set(s)
      if (on) n.add(id)
      else n.delete(id)
      return n
    })
  const setVisible = (on: boolean) =>
    setSelected((s) => {
      const n = new Set(s)
      for (const v of visible) {
        if (on) n.add(v.id)
        else n.delete(v.id)
      }
      return n
    })

  const save = () => {
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Group name is required.'
    else if (name.trim().length > 150)
      errs.name = 'Group name must be 150 characters or fewer.'
    if (selected.size === 0) errs.members = 'Select at least one group member.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    const err = onSave(name.trim(), [...selected])
    if (err) setErrors({ name: err })
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Recipient Group</DialogTitle>
      </DialogHeader>
      <div className='grid gap-4 py-2'>
        <FormRow
          label='Group name'
          htmlFor='grp-name'
          required
          error={errors.name}
        >
          <Input
            id='grp-name'
            value={name}
            maxLength={150}
            onChange={(e) => setName(e.target.value)}
          />
        </FormRow>
        <FormRow
          label={`Members (Staff List) — ${selected.size} selected`}
          error={errors.members}
        >
          <div className='flex flex-wrap items-center gap-2'>
            <Input
              aria-label='Search staff'
              value={query}
              placeholder='Search name / login / department'
              className='h-8 flex-1'
              onChange={(e) => setQuery(e.target.value)}
            />
            <Button
              type='button'
              size='sm'
              variant='outline'
              onClick={() => setVisible(true)}
            >
              Select all
            </Button>
            <Button
              type='button'
              size='sm'
              variant='outline'
              onClick={() => setVisible(false)}
            >
              Deselect all
            </Button>
            <label
              className='flex items-center gap-2 text-sm'
              htmlFor='grp-selected-only'
            >
              <Checkbox
                id='grp-selected-only'
                checked={selectedOnly}
                onCheckedChange={(c) => setSelectedOnly(c === true)}
              />
              Selected only
            </label>
          </div>
          <ScrollArea className='h-64 rounded-md border'>
            <div className='grid gap-1 p-2 sm:grid-cols-2'>
              {visible.map((s) => (
                <label
                  key={s.id}
                  className='flex items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-muted/50'
                  htmlFor={`grp-m-${s.id}`}
                >
                  <Checkbox
                    id={`grp-m-${s.id}`}
                    checked={selected.has(s.id)}
                    onCheckedChange={(c) => toggle(s.id, c === true)}
                  />
                  <span className='truncate'>
                    {s.name}
                    <span className='text-xs text-muted-foreground'>
                      {' '}
                      · {hrDepartmentName(s.departmentId)}
                      {!s.phone && ' · no WhatsApp no.'}
                    </span>
                  </span>
                </label>
              ))}
              {visible.length === 0 && (
                <p className='p-2 text-sm text-muted-foreground'>
                  No staff found.
                </p>
              )}
            </div>
          </ScrollArea>
        </FormRow>
      </div>
      <DialogFooter>
        <Button type='button' variant='outline' onClick={onCancel}>
          Cancel
        </Button>
        <Button variant='success' type='button' onClick={save}>
          Save Group
        </Button>
      </DialogFooter>
    </>
  )
}
