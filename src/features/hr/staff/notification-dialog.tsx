import { useState } from 'react'
import { Pencil, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { rowActionsGrid } from '@/components/row-actions'
import { FormRow } from '../components/shared'
import { nextId } from '../data/mock'
import { type HrdRule } from '../data/schema'
import { useHrStore } from '../data/store'
import { parsePicNumbers } from '../lib'

const timingLabel = ['Before expiry', 'After expiry'] as const
const recipientLabel = [
  'Admin and Employee',
  'Admin Only',
  'Employee Only',
] as const

type RuleDraft = {
  id: string | null
  timing: 0 | 1
  days: string
  recipient: 0 | 1 | 2
  isActive: boolean
}
const emptyRule: RuleDraft = {
  id: null,
  timing: 0,
  days: '30',
  recipient: 0,
  isActive: true,
}

/** HRD expiry alert settings: PIC WhatsApp numbers + notification rules. */
export function NotificationDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-3xl'>
        {open && <Settings onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function Settings({ onClose }: { onClose: () => void }) {
  const rules = useHrStore((s) => s.hrdRules)
  const savedPic = useHrStore((s) => s.picNumbers)
  const update = useHrStore((s) => s.update)
  const [pic, setPic] = useState(savedPic)
  const [picError, setPicError] = useState('')
  const [draft, setDraft] = useState<RuleDraft>(emptyRule)
  const [ruleError, setRuleError] = useState('')
  const [deleting, setDeleting] = useState<HrdRule | null>(null)

  const savePic = () => {
    const { numbers, error } = parsePicNumbers(pic)
    setPicError(error ?? '')
    if (error) return
    const cleaned = numbers.join(',')
    setPic(cleaned)
    update(() => ({ picNumbers: cleaned }))
    toast.success(
      numbers.length === 1
        ? 'PIC number updated successfully.'
        : `${numbers.length} PIC numbers updated successfully.`
    )
  }

  const saveRule = () => {
    const days = Number(draft.days)
    if (
      draft.days.trim() === '' ||
      !Number.isInteger(days) ||
      days < 0 ||
      days > 3650
    )
      return setRuleError('Days offset must be between 0 and 3650.')
    if (
      rules.some(
        (r) =>
          r.id !== draft.id &&
          r.timing === draft.timing &&
          r.daysOffset === days
      )
    )
      return setRuleError(
        'A rule with this timing and days offset already exists.'
      )
    setRuleError('')
    const rule: HrdRule = {
      id: draft.id ?? nextId('hrd-rule'),
      timing: draft.timing,
      daysOffset: days,
      recipient: draft.recipient,
      isActive: draft.isActive,
    }
    update((s) => ({
      hrdRules: draft.id
        ? s.hrdRules.map((r) => (r.id === draft.id ? rule : r))
        : [...s.hrdRules, rule],
    }))
    toast.success(
      draft.id ? 'Notification rule updated.' : 'Notification rule added.'
    )
    setDraft(emptyRule)
  }

  const sorted = [...rules].sort(
    (a, b) => a.timing - b.timing || a.daysOffset - b.daysOffset
  )

  return (
    <>
      <DialogHeader>
        <DialogTitle>Notification Settings</DialogTitle>
        <DialogDescription>
          WhatsApp alerts for expiring / expired employee documents.
        </DialogDescription>
      </DialogHeader>

      <div className='grid gap-2'>
        <h4 className='text-sm font-semibold'>PIC Contact Number</h4>
        <p className='text-xs text-muted-foreground'>
          One or more numbers separated by commas; they receive the admin
          alerts.
        </p>
        <div className='flex gap-2'>
          <Input
            aria-label='PIC numbers'
            value={pic}
            maxLength={500}
            placeholder='e.g. 628123456789, 628987654321'
            onChange={(e) => setPic(e.target.value)}
          />
          <Button variant='success' type='button' onClick={savePic}>
            <Save /> Save PIC Number
          </Button>
        </div>
        {picError && <p className='text-xs text-destructive'>{picError}</p>}
      </div>

      <Separator />

      <div className='grid gap-3'>
        <h4 className='text-sm font-semibold'>Notification Rules</h4>
        <div className='grid items-end gap-3 sm:grid-cols-[1fr_7rem_1fr_8rem_auto]'>
          <FormRow label='Notification timing' htmlFor='nr-timing'>
            <Select
              value={String(draft.timing)}
              onValueChange={(x) =>
                setDraft({ ...draft, timing: Number(x) as 0 | 1 })
              }
            >
              <SelectTrigger id='nr-timing' className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {timingLabel.map((l, i) => (
                  <SelectItem key={l} value={String(i)}>
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormRow>
          <FormRow label='Days offset' htmlFor='nr-days'>
            <Input
              id='nr-days'
              type='number'
              min={0}
              max={3650}
              value={draft.days}
              onChange={(e) => setDraft({ ...draft, days: e.target.value })}
            />
          </FormRow>
          <FormRow label='Send to' htmlFor='nr-to'>
            <Select
              value={String(draft.recipient)}
              onValueChange={(x) =>
                setDraft({ ...draft, recipient: Number(x) as 0 | 1 | 2 })
              }
            >
              <SelectTrigger id='nr-to' className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {recipientLabel.map((l, i) => (
                  <SelectItem key={l} value={String(i)}>
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormRow>
          <FormRow label='Status' htmlFor='nr-act'>
            <Select
              value={String(draft.isActive)}
              onValueChange={(x) =>
                setDraft({ ...draft, isActive: x === 'true' })
              }
            >
              <SelectTrigger id='nr-act' className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='true'>Active</SelectItem>
                <SelectItem value='false'>Inactive</SelectItem>
              </SelectContent>
            </Select>
          </FormRow>
          <div className='flex gap-2'>
            <Button variant='warning' type='button' onClick={saveRule}>
              {draft.id ? 'Update Rule' : 'Add Rule'}
            </Button>
            {draft.id && (
              <Button
                type='button'
                variant='outline'
                onClick={() => setDraft(emptyRule)}
              >
                Cancel
              </Button>
            )}
          </div>
        </div>
        {ruleError && <p className='text-xs text-destructive'>{ruleError}</p>}
        <div className='rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-px text-center'>Action</TableHead>
                <TableHead>Notification</TableHead>
                <TableHead>Days Offset</TableHead>
                <TableHead>Send To</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className='text-center text-muted-foreground'
                  >
                    No notification rules yet.
                  </TableCell>
                </TableRow>
              )}
              {sorted.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className='w-px border-e'>
                    <div className={rowActionsGrid}>
                      <Button
                        className='text-orange-500'
                        size='icon'
                        variant='ghost'
                        aria-label='Edit rule'
                        onClick={() =>
                          setDraft({
                            id: r.id,
                            timing: r.timing,
                            days: String(r.daysOffset),
                            recipient: r.recipient,
                            isActive: r.isActive,
                          })
                        }
                      >
                        <Pencil />
                      </Button>
                      <Button
                        size='icon'
                        variant='ghost'
                        className='text-destructive'
                        aria-label='Delete rule'
                        onClick={() => setDeleting(r)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell>{timingLabel[r.timing]}</TableCell>
                  <TableCell>{r.daysOffset} day(s)</TableCell>
                  <TableCell>{recipientLabel[r.recipient]}</TableCell>
                  <TableCell>{r.isActive ? 'Active' : 'Inactive'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <DialogFooter>
        <Button type='button' variant='outline' onClick={onClose}>
          Close
        </Button>
      </DialogFooter>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='Delete notification rule'
        desc={
          deleting
            ? `Delete the "${timingLabel[deleting.timing]} ${deleting.daysOffset} day(s)" rule?`
            : ''
        }
        destructive
        confirmText='Delete'
        handleConfirm={() => {
          if (!deleting) return
          update((s) => ({
            hrdRules: s.hrdRules.filter((r) => r.id !== deleting.id),
          }))
          if (draft.id === deleting.id) setDraft(emptyRule)
          toast.success('Notification rule deleted.')
          setDeleting(null)
        }}
      />
    </>
  )
}
