import { useMemo, useRef, useState } from 'react'
import { format, isSameDay, parseISO } from 'date-fns'
import { FileUp, Maximize2, Wand2 } from 'lucide-react'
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
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { CbsLayout } from './cbs-layout'
import { type DraftHeader } from './data'
import { getDutyDateRange, parseScheduleText } from './parser'

export type DraftFormMode = 'new' | 'update'

export type DraftFormValues =
  | {
      mode: 'new'
      periodStart: Date
      periodEnd: Date
      version: string
      scheduleText: string
    }
  | {
      mode: 'update'
      targetId: string
      reason: string
      scheduleText: string
    }

type Props = {
  open: boolean
  mode: DraftFormMode
  drafts: DraftHeader[]
  /** Pre-selected draft when opened from the Edit action */
  editing?: DraftHeader | null
  onOpenChange: (open: boolean) => void
  /** Return an error message to keep the dialog open */
  onSave: (values: DraftFormValues) => string | null
}

const dfmt = (d: Date) => format(d, 'dd-MMM-yyyy')

export function DraftFormDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className='max-h-[95vh] overflow-y-auto sm:max-w-4xl'>
        {props.open && (
          <DraftForm
            key={`${props.mode}-${props.editing?.id ?? ''}`}
            {...props}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function DraftForm({ mode, drafts, editing, onOpenChange, onSave }: Props) {
  const periods = useMemo(() => {
    const map = new Map<string, DraftHeader>()
    drafts.forEach((d) => map.set(dfmt(d.periodeDate), d))
    return [...map.values()].sort((a, b) => +b.periodeDate - +a.periodeDate)
  }, [drafts])

  // reference (new) / target (update) selection
  const [refPeriod, setRefPeriod] = useState(
    editing ? dfmt(editing.periodeDate) : ''
  )
  const [refVersion, setRefVersion] = useState(editing?.version ?? '')
  const versionsForPeriod = drafts
    .filter((d) => dfmt(d.periodeDate) === refPeriod)
    .sort((a, b) => b.version.localeCompare(a.version))
  const refDraft = versionsForPeriod.find((d) => d.version === refVersion)

  // new-mode fields
  const [periodStart, setPeriodStart] = useState('')
  const [periodEnd, setPeriodEnd] = useState('')
  const [newVersion, setNewVersion] = useState('')
  // update-mode field
  const [reason, setReason] = useState(editing?.modifiedReason ?? '')

  const [text, setText] = useState(editing?.scheduleText ?? '')
  const [view, setView] = useState<'text' | 'table'>('text')
  const [fullScreen, setFullScreen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const parsed = useMemo(
    () => (view === 'table' || fullScreen ? parseScheduleText(text) : null),
    [text, view, fullScreen]
  )

  const generateText = () => {
    if (!refDraft) {
      toast.error('Select period and version first.')
      return
    }
    setText(refDraft.scheduleText)
  }

  const loadFile = (file?: File) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setText(String(reader.result ?? ''))
    reader.readAsText(file)
  }

  const save = () => {
    let error: string | null
    if (mode === 'new') {
      if (!periodStart || !periodEnd || !newVersion.trim()) {
        toast.error('Period Start, Period End and New Version are required.')
        return
      }
      const range = getDutyDateRange(text)
      if (!range) {
        error =
          'Error: No valid duty dates (e.g. "D1 / AUGUST 17, 2026") found in schedule text.'
      } else if (
        !isSameDay(range.start, parseISO(periodStart)) ||
        !isSameDay(range.end, parseISO(periodEnd))
      ) {
        error = `Error: Period must match schedule text duty dates (${dfmt(range.start)} - ${dfmt(range.end)}).`
      } else {
        error = onSave({
          mode: 'new',
          periodStart: parseISO(periodStart),
          periodEnd: parseISO(periodEnd),
          version: newVersion.trim(),
          scheduleText: text,
        })
      }
    } else {
      if (!refDraft || !text.trim()) {
        toast.error(
          'Select a period date, a version and fill the schedule text.'
        )
        return
      }
      if (!getDutyDateRange(text)) {
        error =
          'Error: No valid duty dates (e.g. "D1 / AUGUST 17, 2026") found in schedule text.'
      } else {
        error = onSave({
          mode: 'update',
          targetId: refDraft.id,
          reason,
          scheduleText: text,
        })
      }
    }
    if (error) toast.error(error)
    else onOpenChange(false)
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {mode === 'new'
            ? 'Create New Draft Schedule'
            : 'Update Draft Schedule'}
        </DialogTitle>
        <DialogDescription>
          {mode === 'new'
            ? 'Start from a reference version, adjust the schedule text and save it as a new version.'
            : 'Revise an existing draft version. Approved or published drafts cannot be updated.'}
        </DialogDescription>
      </DialogHeader>

      <div className='grid gap-4 sm:grid-cols-2'>
        <div className='grid gap-1.5'>
          <Label>
            {mode === 'new'
              ? 'Reference Period Start Date'
              : 'Select Period Start Date'}
          </Label>
          <Select
            value={refPeriod}
            onValueChange={(v) => {
              setRefPeriod(v)
              setRefVersion('')
            }}
          >
            <SelectTrigger className='w-full'>
              <SelectValue
                placeholder={
                  mode === 'new' ? 'Select Period' : 'Select Period Date'
                }
              />
            </SelectTrigger>
            <SelectContent>
              {periods.map((p) => (
                <SelectItem
                  key={dfmt(p.periodeDate)}
                  value={dfmt(p.periodeDate)}
                >
                  {dfmt(p.periodeDate)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className='grid gap-1.5'>
          <Label>
            {mode === 'new'
              ? 'Reference Period End Date'
              : 'Select Period End Date'}
          </Label>
          <Input
            readOnly
            value={
              versionsForPeriod[0]
                ? dfmt(versionsForPeriod[0].periodeEndDate)
                : ''
            }
          />
        </div>
        <div className='grid gap-1.5'>
          <Label>
            {mode === 'new' ? 'Reference Version' : 'Select Version to Update'}
          </Label>
          <Select value={refVersion} onValueChange={setRefVersion}>
            <SelectTrigger className='w-full'>
              <SelectValue placeholder='Select Version' />
            </SelectTrigger>
            <SelectContent>
              {versionsForPeriod.map((d) => (
                <SelectItem key={d.id} value={d.version}>
                  {d.version}
                  {mode === 'update' &&
                  (!d.isDraft || d.approvalStatus === 'Approved')
                    ? ' (locked)'
                    : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className='flex items-end'>
          <Button variant='success' onClick={generateText}>
            <Wand2 /> Generate Text
          </Button>
        </div>

        {mode === 'new' ? (
          <>
            <div className='grid gap-1.5'>
              <Label htmlFor='period-start'>Period Start</Label>
              <Input
                id='period-start'
                type='date'
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
              />
            </div>
            <div className='grid gap-1.5'>
              <Label htmlFor='period-end'>Period End</Label>
              <Input
                id='period-end'
                type='date'
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
              />
            </div>
            <div className='grid gap-1.5'>
              <Label htmlFor='new-version'>New Version</Label>
              <Input
                id='new-version'
                value={newVersion}
                onChange={(e) => setNewVersion(e.target.value)}
                placeholder='e.g. 04'
              />
            </div>
          </>
        ) : (
          <div className='grid gap-1.5 sm:col-span-2'>
            <Label htmlFor='reason'>Reason for Update</Label>
            <Textarea
              id='reason'
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        )}
      </div>

      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex gap-2'>
          <input
            ref={fileRef}
            type='file'
            accept='.txt'
            className='hidden'
            onChange={(e) => {
              loadFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <Button
            variant='outline'
            className='border-indigo-500 text-indigo-600'
            onClick={() => fileRef.current?.click()}
          >
            <FileUp /> Load Text File
          </Button>
        </div>
        <div className='flex gap-2'>
          <Tabs
            value={view}
            onValueChange={(v) => setView(v as 'text' | 'table')}
          >
            <TabsList>
              <TabsTrigger value='text'>Text View</TabsTrigger>
              <TabsTrigger value='table'>Table View</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button variant='outline' onClick={() => setFullScreen(true)}>
            <Maximize2 /> Full Screen
          </Button>
        </div>
      </div>

      {view === 'text' ? (
        <div className='grid gap-1.5'>
          <Label htmlFor='schedule-text'>Schedule Text</Label>
          <Textarea
            id='schedule-text'
            rows={10}
            className='font-mono text-xs'
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              'PK-MYB\nD1 / NOVEMBER 9, 2026\n1 2Y 100 CGK SUB 0715/0845 JAS/GAPURA RE: MYIndo LG:[3]'
            }
          />
        </div>
      ) : (
        <div className='max-h-[450px] overflow-auto rounded-md border'>
          <CbsLayout segments={parsed?.segments ?? []} />
        </div>
      )}

      <DialogFooter>
        <Button variant='outline' onClick={() => onOpenChange(false)}>
          Close
        </Button>
        <Button variant='success' onClick={save}>
          Save Draft
        </Button>
      </DialogFooter>

      <Dialog open={fullScreen} onOpenChange={setFullScreen}>
        <DialogContent className='flex h-[95vh] w-[98vw] max-w-none flex-col sm:max-w-none'>
          <DialogHeader>
            <DialogTitle>Schedule Preview</DialogTitle>
            <DialogDescription>Full screen table view</DialogDescription>
          </DialogHeader>
          <div className='flex-1 overflow-auto rounded-md border'>
            <CbsLayout segments={parsed?.segments ?? []} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
