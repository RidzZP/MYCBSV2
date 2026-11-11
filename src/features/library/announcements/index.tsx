import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { FileDown, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
import { rowActionsGrid } from '@/components/row-actions'
import {
  CommercialPage,
  TableSkeleton,
} from '@/features/commercial/components/commercial-page'
import { currentUser } from '@/features/hr/data/mock'
import { useHrStore } from '@/features/hr/data/store'
import {
  type Announcement,
  announcementStatuses,
  approverIds,
  currentApproval,
  fmtTs,
  isLibrarian,
  newId,
  nowTs,
  type RecipientGroup,
  staffName,
  staffPhone,
  useLibraryStore,
} from '../data'
import { submit } from './actions'
import { BroadcastDialog, type BroadcastValues } from './broadcast-dialog'
import { DetailDialog } from './detail-dialog'
import { GroupDialog } from './group-dialog'
import { AnnStatusBadge } from './status'

/** Library > Announcement (WhatsApp broadcasts with an approval chain). */
export function Announcements() {
  const canSee = isLibrarian || approverIds.includes(currentUser.id)
  const loading = useSimulatedLoading('announcements', 600)
  if (!canSee)
    return (
      <CommercialPage title='Announcement'>
        <p className='text-sm text-muted-foreground'>Access denied.</p>
      </CommercialPage>
    )
  return (
    <CommercialPage
      title='Announcement'
      description='Broadcast documents to staff by WhatsApp after approval.'
    >
      <Tabs defaultValue='broadcast'>
        <TabsList>
          <TabsTrigger value='broadcast'>Broadcast</TabsTrigger>
          {isLibrarian && (
            <TabsTrigger value='groups'>Recipient Groups</TabsTrigger>
          )}
        </TabsList>
        <TabsContent value='broadcast' className='mt-4'>
          {loading ? <TableSkeleton rows={5} /> : <BroadcastTab />}
        </TabsContent>
        {isLibrarian && (
          <TabsContent value='groups' className='mt-4'>
            {loading ? <TableSkeleton rows={4} /> : <GroupsTab />}
          </TabsContent>
        )}
      </Tabs>
    </CommercialPage>
  )
}

const esc = (v: string) =>
  v.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!
  )

/** Broadcast report (legacy "PDF" export) via the browser print dialog. */
function printReport(a: Announcement, group?: RecipientGroup) {
  const w = window.open('', '_blank', 'width=900,height=700')
  if (!w) return toast.error('Allow pop-ups to print the report.')
  const rows = a.recipients
    .map(
      (r) =>
        `<tr><td>${esc(staffName(r.staffId))}</td><td>${esc(r.waStatus)}</td><td>${esc(fmtTs(r.sentAt))}</td><td>${r.downloads || '-'}</td></tr>`
    )
    .join('')
  w.document.write(`<!doctype html><html><head><title>Broadcast report</title>
<style>body{font-family:Arial,sans-serif;font-size:12px;margin:24px}table{border-collapse:collapse;width:100%;margin-top:12px}th,td{border:1px solid #999;padding:4px;text-align:left}th{background:#e5e5e5}</style>
</head><body><h2>Broadcast report — ${esc(group?.name ?? '')}</h2><p>${esc(a.description)}</p>
<p>Files: ${a.files.map((f) => esc(f.name)).join(', ')}</p>
<table><thead><tr><th>Recipient</th><th>WhatsApp</th><th>Sent</th><th>Downloads</th></tr></thead><tbody>${rows}</tbody></table>
<p>Printed ${esc(format(new Date(), 'dd MMM yyyy HH:mm'))}</p></body></html>`)
  w.document.close()
  w.focus()
  w.print()
}

function BroadcastTab() {
  const announcements = useLibraryStore((s) => s.announcements)
  const groups = useLibraryStore((s) => s.groups)
  const update = useLibraryStore((s) => s.update)
  const [status, setStatus] = useState('all')
  const [editing, setEditing] = useState<{ a: Announcement | null } | null>(
    null
  )
  const [detailId, setDetailId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Announcement | null>(null)

  // librarians see everything; approvers only the broadcasts they were asked to approve
  const list = useMemo(
    () =>
      announcements
        .filter(
          (a) =>
            isLibrarian || a.approvals.some((x) => x.staffId === currentUser.id)
        )
        .filter((a) => status === 'all' || a.status === status)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [announcements, status]
  )

  const save = (v: BroadcastValues, doSubmit: boolean) => {
    const base: Announcement = editing?.a
      ? { ...editing.a, ...v }
      : {
          id: newId('ann'),
          ...v,
          status: 'Draft',
          revisionNo: 0,
          createdAt: nowTs(),
          createdBy: currentUser.id,
          approvals: [],
          recipients: [],
        }
    let next = base
    if (doSubmit) {
      const res = submit(
        base,
        groups.find((g) => g.id === base.groupId)
      )
      if (typeof res === 'string') return res
      next = res
    }
    update((s) => ({
      announcements: s.announcements.some((x) => x.id === next.id)
        ? s.announcements.map((x) => (x.id === next.id ? next : x))
        : [next, ...s.announcements],
    }))
    toast.success(
      doSubmit ? 'Broadcast submitted for approval.' : 'Draft saved.'
    )
    setEditing(null)
    return null
  }

  return (
    <Card className='gap-3 py-4'>
      <CardContent className='flex flex-col gap-3 px-4'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className='w-44' aria-label='Status filter'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>All statuses</SelectItem>
              {announcementStatuses.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isLibrarian && (
            <Button variant='success' onClick={() => setEditing({ a: null })}>
              <Plus /> New Broadcast
            </Button>
          )}
        </div>
        <div className='rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-px text-center'>Action</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Group</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className='text-center'>Files</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Recipients</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className='h-16 text-center text-muted-foreground'
                  >
                    No broadcasts yet.
                  </TableCell>
                </TableRow>
              )}
              {list.map((a) => {
                const group = groups.find((g) => g.id === a.groupId)
                const turn = currentApproval(a)
                const myTurn = turn?.staffId === currentUser.id
                const sent = a.recipients.filter(
                  (r) => r.waStatus === 'Sent'
                ).length
                const failed = a.recipients.filter(
                  (r) => r.waStatus === 'Failed'
                ).length
                const noPhone = a.recipients.filter(
                  (r) => r.waStatus === 'No number'
                ).length
                const downloaded = a.recipients.filter(
                  (r) => r.downloads > 0
                ).length
                return (
                  <TableRow
                    key={a.id}
                    data-testid='ann-row'
                    data-status={a.status}
                  >
                    <TableCell className='w-px border-e whitespace-nowrap'>
                      <div className={rowActionsGrid}>
                        <Button
                          size='sm'
                          variant={myTurn ? 'default' : 'outline'}
                          onClick={() => setDetailId(a.id)}
                        >
                          {myTurn ? 'Review' : 'Detail'}
                        </Button>
                        {a.status === 'Sent' && (
                          <Button
                            size='sm'
                            variant='outline'
                            className='ms-1'
                            onClick={() => printReport(a, group)}
                          >
                            <FileDown /> PDF
                          </Button>
                        )}
                        {isLibrarian &&
                          (a.status === 'Draft' || a.status === 'Rejected') && (
                            <Button
                              size='sm'
                              variant='outline'
                              className='ms-1'
                              onClick={() => setEditing({ a })}
                            >
                              <Pencil />{' '}
                              {a.status === 'Rejected' ? 'Revise' : 'Edit'}
                            </Button>
                          )}
                        {isLibrarian && a.status === 'Draft' && (
                          <Button
                            size='icon'
                            variant='ghost'
                            className='ms-1 text-destructive'
                            aria-label='Delete draft'
                            onClick={() => setDeleting(a)}
                          >
                            <Trash2 />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className='whitespace-nowrap'>
                      {fmtTs(a.createdAt)}
                      <div className='text-xs text-muted-foreground'>
                        {staffName(a.createdBy)}
                      </div>
                    </TableCell>
                    <TableCell>{group?.name ?? '(deleted)'}</TableCell>
                    <TableCell
                      className='max-w-72 truncate'
                      title={a.description}
                    >
                      {a.description}
                    </TableCell>
                    <TableCell className='text-center'>
                      {a.files.length}
                    </TableCell>
                    <TableCell>
                      <AnnStatusBadge status={a.status} />
                      {a.revisionNo > 1 && (
                        <span className='ms-1 text-xs text-muted-foreground'>
                          rev {a.revisionNo - 1}
                        </span>
                      )}
                      {turn && (
                        <div className='text-xs text-muted-foreground'>
                          Waiting for: {staffName(turn.staffId)}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className='text-xs'>
                      {a.recipients.length ? (
                        <>
                          <div className='text-sm'>
                            {sent}/{a.recipients.length} sent
                          </div>
                          {failed > 0 && (
                            <div className='text-destructive'>
                              {failed} failed
                            </div>
                          )}
                          {noPhone > 0 && (
                            <div className='text-muted-foreground'>
                              {noPhone} without WhatsApp no.
                            </div>
                          )}
                          <div className='text-muted-foreground'>
                            {downloaded} downloaded
                          </div>
                        </>
                      ) : (
                        <span className='text-muted-foreground'>-</span>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      <BroadcastDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        announcement={editing?.a ?? null}
        groups={groups}
        onSave={save}
      />
      <DetailDialog
        announcementId={detailId}
        onOpenChange={(o) => !o && setDetailId(null)}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='Delete draft'
        desc='Delete this draft broadcast and its files?'
        destructive
        confirmText='Delete'
        handleConfirm={() => {
          if (!deleting) return
          update((s) => ({
            announcements: s.announcements.filter((x) => x.id !== deleting.id),
          }))
          toast.success('Draft deleted.')
          setDeleting(null)
        }}
      />
    </Card>
  )
}

function GroupsTab() {
  const groups = useLibraryStore((s) => s.groups)
  const announcements = useLibraryStore((s) => s.announcements)
  const update = useLibraryStore((s) => s.update)
  const staff = useHrStore((s) => s.staff)
  const [editing, setEditing] = useState<{ g: RecipientGroup | null } | null>(
    null
  )
  const [deleting, setDeleting] = useState<RecipientGroup | null>(null)

  const save = (name: string, memberIds: number[]) => {
    const g = editing?.g
    if (
      groups.some(
        (x) => x.id !== g?.id && x.name.toLowerCase() === name.toLowerCase()
      )
    )
      return 'This group name is already in use.'
    const row: RecipientGroup = {
      id: g?.id ?? newId('grp'),
      name,
      memberIds,
      updatedAt: nowTs(),
    }
    update((s) => ({
      groups: g
        ? s.groups.map((x) => (x.id === g.id ? row : x))
        : [...s.groups, row],
    }))
    toast.success('Group saved.')
    setEditing(null)
    return null
  }

  return (
    <Card className='gap-3 py-4'>
      <CardContent className='flex flex-col gap-3 px-4'>
        <div className='flex justify-end'>
          <Button variant='success' onClick={() => setEditing({ g: null })}>
            <Plus /> New Group
          </Button>
        </div>
        <div className='rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-px text-center'>Action</TableHead>
                <TableHead>Group Name</TableHead>
                <TableHead className='text-center'>Members</TableHead>
                <TableHead className='text-center'>No WhatsApp No.</TableHead>
                <TableHead>Last Changed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...groups]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((g) => (
                  <TableRow key={g.id} data-testid='group-row'>
                    <TableCell className='w-px border-e'>
                      <div className={rowActionsGrid}>
                        <Button
                          className='text-orange-500'
                          size='icon'
                          variant='ghost'
                          aria-label='Edit group'
                          onClick={() => setEditing({ g })}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          size='icon'
                          variant='ghost'
                          className='text-destructive'
                          aria-label='Delete group'
                          onClick={() => setDeleting(g)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className='font-medium'>{g.name}</TableCell>
                    <TableCell className='text-center'>
                      {g.memberIds.length}
                    </TableCell>
                    <TableCell className='text-center'>
                      {g.memberIds.filter((id) => !staffPhone(id)).length ||
                        '-'}
                    </TableCell>
                    <TableCell>{fmtTs(g.updatedAt)}</TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      <GroupDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        group={editing?.g ?? null}
        staff={staff}
        onSave={save}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='Delete group'
        desc={deleting ? `Delete recipient group "${deleting.name}"?` : ''}
        destructive
        confirmText='Delete'
        handleConfirm={() => {
          if (!deleting) return
          if (
            announcements.some(
              (a) => a.groupId === deleting.id && a.status !== 'Sent'
            )
          ) {
            toast.error(
              'This group is still used by a broadcast that has not been sent.'
            )
          } else {
            update((s) => ({
              groups: s.groups.filter((g) => g.id !== deleting.id),
            }))
            toast.success('Group deleted.')
          }
          setDeleting(null)
        }}
      />
    </Card>
  )
}
