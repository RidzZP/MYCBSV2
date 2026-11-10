import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { useNavigate } from '@tanstack/react-router'
import {
  Check,
  FilePlus2,
  FilePenLine,
  Pencil,
  Send,
  Trash2,
  Undo2,
} from 'lucide-react'
import { toast } from 'sonner'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { SkedPage } from '../components/sked-page'
import { TableSkeleton } from '../components/sked-skeleton'
import { type DraftHeader, initialDrafts } from './data'
import {
  DraftFormDialog,
  type DraftFormMode,
  type DraftFormValues,
} from './draft-form-dialog'

const PAGE_SIZE = 10
const CURRENT_USER = 'Current User'

export function DraftSked() {
  const navigate = useNavigate()
  const initialLoading = useSimulatedLoading('drafts', 600)
  const [drafts, setDrafts] = useState(initialDrafts)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)

  const [form, setForm] = useState<{
    mode: DraftFormMode
    editing?: DraftHeader | null
  } | null>(null)
  const [approving, setApproving] = useState<DraftHeader | null>(null)
  const [publishing, setPublishing] = useState<DraftHeader | null>(null)
  const [publishMessage, setPublishMessage] = useState('')
  const [deleting, setDeleting] = useState<DraftHeader | null>(null)

  const filtered = useMemo(
    () =>
      drafts.filter((d) =>
        d.version.toLowerCase().includes(search.trim().toLowerCase())
      ),
    [drafts, search]
  )
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const rows = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  const update = (id: string, patch: Partial<DraftHeader>) =>
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)))

  const handleSave = (values: DraftFormValues): string | null => {
    if (values.mode === 'new') {
      setDrafts((prev) => [
        {
          id: crypto.randomUUID(),
          scheduleText: values.scheduleText,
          periodeDate: values.periodStart,
          periodeEndDate: values.periodEnd,
          version: values.version,
          isDraft: true,
          isNew: true,
          uploadDate: new Date(),
          approvalStatus: null,
        },
        ...prev,
      ])
      toast.success(`Draft version ${values.version} saved.`)
      return null
    }
    const target = drafts.find((d) => d.id === values.targetId)
    if (!target) return 'Error: Draft not found.'
    if (!target.isDraft) return 'Error: Draft has already been published.'
    if (target.approvalStatus === 'Approved')
      return 'Error: Draft has been approved. Unapprove it before updating.'
    update(target.id, {
      scheduleText: values.scheduleText,
      isNew: false,
      modifiedReason: values.reason,
      modifiedBy: CURRENT_USER,
      modifiedOn: new Date(),
    })
    toast.success(`Draft version ${target.version} updated.`)
    return null
  }

  const publish = (draft: DraftHeader) => {
    update(draft.id, {
      isDraft: false,
      publisher: CURRENT_USER,
      publishedOn: new Date(),
    })
    const periodeDate = format(draft.periodeDate, 'dd-MMM-yy')
    toast.success(`Version ${draft.version} published to CBS.`, {
      description: publishMessage
        ? `WA message: "${publishMessage}"`
        : undefined,
      action: {
        label: 'View Week Sked',
        onClick: () =>
          navigate({
            to: '/flight-sked',
            search: { view: 'week', periodeDate, version: draft.version },
          }),
      },
    })
    setPublishing(null)
    setPublishMessage('')
  }

  return (
    <SkedPage
      title='Draft Schedule Management'
      description='Create, revise, approve and publish weekly flight schedules.'
      actions={
        <div className='flex gap-2'>
          <Button
            className='bg-emerald-600 text-white hover:bg-emerald-700'
            onClick={() => setForm({ mode: 'new' })}
          >
            <FilePlus2 /> NEW VERSION
          </Button>
          <Button
            variant='secondary'
            onClick={() => setForm({ mode: 'update' })}
          >
            <FilePenLine /> UPDATE / REVISION
          </Button>
        </div>
      }
    >
      <Card className='py-4'>
        <CardContent className='flex flex-col gap-4 px-4'>
          <form
            className='flex flex-wrap items-end gap-2'
            onSubmit={(e) => {
              e.preventDefault()
              setSearch(searchInput)
              setPage(0)
            }}
          >
            <div className='grid gap-1.5'>
              <Label htmlFor='draft-search'>Search :</Label>
              <Input
                id='draft-search'
                placeholder='Version'
                className='w-56'
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <Button type='submit'>SEARCH</Button>
            <Button
              type='button'
              variant='outline'
              onClick={() => {
                setSearchInput('')
                setSearch('')
                setPage(0)
              }}
            >
              CLEAR
            </Button>
          </form>

          {initialLoading ? (
            <TableSkeleton rows={8} withToolbar={false} />
          ) : (
            <>
              <div className='overflow-x-auto rounded-md border'>
                <Table>
                  <TableHeader className='bg-muted'>
                    <TableRow>
                      <TableHead>Actions</TableHead>
                      <TableHead>Version</TableHead>
                      <TableHead>Period Date</TableHead>
                      <TableHead>Uploaded On</TableHead>
                      <TableHead>Approval Status</TableHead>
                      <TableHead>Schedule Status</TableHead>
                      <TableHead>Type</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className='h-24 text-center text-muted-foreground'
                        >
                          No drafts found.
                        </TableCell>
                      </TableRow>
                    )}
                    {rows.map((d) => {
                      const approved = d.approvalStatus === 'Approved'
                      return (
                        <TableRow key={d.id}>
                          <TableCell>
                            <div className='flex gap-1'>
                              {d.isDraft && (
                                <ActionButton
                                  label={approved ? 'Unapprove' : 'Approve'}
                                  className='text-emerald-600'
                                  onClick={() => setApproving(d)}
                                >
                                  {approved ? <Undo2 /> : <Check />}
                                </ActionButton>
                              )}
                              {d.isDraft && approved && (
                                <ActionButton
                                  label='Publish'
                                  className='text-blue-600'
                                  onClick={() => setPublishing(d)}
                                >
                                  <Send />
                                </ActionButton>
                              )}
                              {d.isDraft && !approved && (
                                <>
                                  <ActionButton
                                    label='Edit'
                                    className='text-amber-600'
                                    onClick={() =>
                                      setForm({ mode: 'update', editing: d })
                                    }
                                  >
                                    <Pencil />
                                  </ActionButton>
                                  <ActionButton
                                    label='Delete'
                                    className='text-destructive'
                                    onClick={() => setDeleting(d)}
                                  >
                                    <Trash2 />
                                  </ActionButton>
                                </>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className='font-medium'>
                            {d.version}
                          </TableCell>
                          <TableCell>
                            {format(d.periodeDate, 'dd-MMM-yyyy')}
                          </TableCell>
                          <TableCell>
                            {format(d.uploadDate, 'dd-MMM-yyyy HH:mm')}
                          </TableCell>
                          <TableCell>
                            <Badge variant={approved ? 'default' : 'outline'}>
                              {d.approvalStatus ?? 'Pending'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {d.isDraft ? (
                              <Badge variant='secondary'>Draft</Badge>
                            ) : (
                              <span className='text-sm'>
                                Published By {d.publisher}
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            {d.isNew ? 'New Schedule' : 'Revision'}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>

              {pageCount > 1 && (
                <div className='flex flex-wrap items-center justify-center gap-1'>
                  <Button
                    size='sm'
                    variant='outline'
                    disabled={page === 0}
                    onClick={() => setPage(0)}
                  >
                    «
                  </Button>
                  {Array.from({ length: pageCount }, (_, i) => (
                    <Button
                      key={i}
                      size='sm'
                      variant={i === page ? 'default' : 'outline'}
                      onClick={() => setPage(i)}
                    >
                      {i + 1}
                    </Button>
                  ))}
                  <Button
                    size='sm'
                    variant='outline'
                    disabled={page === pageCount - 1}
                    onClick={() => setPage(pageCount - 1)}
                  >
                    »
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <DraftFormDialog
        open={!!form}
        mode={form?.mode ?? 'new'}
        editing={form?.editing}
        drafts={drafts}
        onOpenChange={(o) => !o && setForm(null)}
        onSave={handleSave}
      />

      <ConfirmDialog
        open={!!approving}
        onOpenChange={(o) => !o && setApproving(null)}
        title={
          approving?.approvalStatus === 'Approved'
            ? 'Unapprove draft'
            : 'Approve draft'
        }
        desc={`Version ${approving?.version ?? ''} will be marked as ${
          approving?.approvalStatus === 'Approved' ? 'Pending' : 'Approved'
        }.`}
        confirmText='Yes'
        handleConfirm={() => {
          if (!approving) return
          const next =
            approving.approvalStatus === 'Approved' ? 'Pending' : 'Approved'
          update(approving.id, { approvalStatus: next })
          toast.success(`Version ${approving.version} ${next.toLowerCase()}.`)
          setApproving(null)
        }}
      />

      <ConfirmDialog
        open={!!publishing}
        onOpenChange={(o) => {
          if (!o) {
            setPublishing(null)
            setPublishMessage('')
          }
        }}
        title={`Publish version ${publishing?.version ?? ''}`}
        desc='The current schedule for this period will be replaced and a WhatsApp notification sent.'
        confirmText='Publish'
        handleConfirm={() => publishing && publish(publishing)}
      >
        <div className='grid gap-1.5'>
          <Label htmlFor='wa-message'>Enter text for WA Message</Label>
          <Textarea
            id='wa-message'
            value={publishMessage}
            onChange={(e) => setPublishMessage(e.target.value)}
          />
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        destructive
        title='Delete draft'
        desc={`Delete draft version ${deleting?.version ?? ''}?`}
        confirmText='Delete'
        handleConfirm={() => {
          setDrafts((prev) => prev.filter((d) => d.id !== deleting?.id))
          toast.success('Draft deleted.')
          setDeleting(null)
        }}
      />
    </SkedPage>
  )
}

function ActionButton({
  label,
  className,
  onClick,
  children,
}: {
  label: string
  className?: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          size='icon'
          variant='ghost'
          className={`size-7 ${className ?? ''}`}
          onClick={onClick}
          aria-label={label}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
