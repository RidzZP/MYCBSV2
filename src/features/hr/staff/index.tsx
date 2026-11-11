import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  Bell,
  FolderOpen,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react'
import { toast } from 'sonner'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import {
  ActiveToggle,
  RowActions,
  rowActionsGrid,
} from '@/components/row-actions'
import {
  CommercialPage,
  TableSkeleton,
} from '@/features/commercial/components/commercial-page'
import { useDebouncedValue } from '@/features/commercial/partners/lib'
import { Pager } from '@/features/commercial/partners/ui'
import { StatusBadge, SummaryCard } from '../components/shared'
import {
  currentUser,
  HRD_DEPT_ID,
  hrDepartmentName,
  nextId,
} from '../data/mock'
import {
  type DocumentType,
  type EmployeeDocument,
  type Staff,
} from '../data/schema'
import { useHrStore } from '../data/store'
import {
  type Bucket,
  bucketLabel,
  bucketOf,
  countBucket,
  fmtDate,
  hrdStatusText,
} from '../lib'
import { type DocValues, DocumentDialog } from './document-dialog'
import { NotificationDialog } from './notification-dialog'
import { StaffDialog, type StaffValues } from './staff-dialog'
import { TypeDialog, type TypeValues } from './type-dialog'

const PAGE_SIZE = 10

/** HR > Staff List (legacy HrdDocuments.aspx — HRD only). */
export function StaffList() {
  if (currentUser.departmentId !== HRD_DEPT_ID)
    return (
      <CommercialPage title='Human Resources'>
        <p className='text-sm text-muted-foreground'>
          Access denied. This page is only available to HRD.
        </p>
      </CommercialPage>
    )
  return <HrdPage />
}

function HrdPage() {
  const loading = useSimulatedLoading('hrd', 600)
  const [tab, setTab] = useState('docs')
  return (
    <CommercialPage
      title='Human Resources'
      description='Employee documents: ID card (KTP), driving license (SIM), NPWP, etc. for all employees.'
    >
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value='docs'>Employee Documents</TabsTrigger>
          <TabsTrigger value='types'>Document Types</TabsTrigger>
        </TabsList>
        <TabsContent value='docs' className='mt-4'>
          {loading ? <TableSkeleton rows={8} /> : <EmployeeDocuments />}
        </TabsContent>
        <TabsContent value='types' className='mt-4'>
          {loading ? <TableSkeleton rows={6} /> : <DocumentTypes />}
        </TabsContent>
      </Tabs>
    </CommercialPage>
  )
}

// ------------------------------------------------------------ employees tab
function EmployeeDocuments() {
  const staff = useHrStore((s) => s.staff)
  const docs = useHrStore((s) => s.employeeDocs)
  const types = useHrStore((s) => s.hrdTypes)
  const update = useHrStore((s) => s.update)

  const [query, setQuery] = useState('')
  const search = useDebouncedValue(query.trim().toLowerCase(), 350)
  const [page, setPage] = useState(0)
  const [detailId, setDetailId] = useState<number | null>(null)
  const [staffDialog, setStaffDialog] = useState<{
    staff: Staff | null
  } | null>(null)
  const [docDialog, setDocDialog] = useState<{
    doc: EmployeeDocument | null
    staffId: number | null
  } | null>(null)
  const [deletingDoc, setDeletingDoc] = useState<EmployeeDocument | null>(null)
  const [summary, setSummary] = useState<Bucket | null>(null)
  const [settings, setSettings] = useState(false)

  const counts = useMemo(() => {
    const c = { A: 0, E: 0, X: 0 }
    for (const d of docs) {
      const b = countBucket(d, docs)
      if (b && b !== 'I') c[b]++
    }
    return c
  }, [docs])

  const rows = useMemo(() => {
    const list = staff
      .filter((s) => {
        if (!search) return true
        const hay = [
          s.name,
          s.staffNbr,
          s.loginId,
          s.email,
          s.designation,
          s.phone,
          hrDepartmentName(s.departmentId),
        ]
          .join(' ')
          .toLowerCase()
        return (
          hay.includes(search) ||
          docs.some(
            (d) => d.staffId === s.id && d.number.toLowerCase().includes(search)
          )
        )
      })
      .sort((a, b) => a.name.localeCompare(b.name))
    return list.map((s) => {
      const own = docs.filter((d) => d.staffId === s.id)
      const c = { total: own.length, A: 0, E: 0, X: 0 }
      for (const d of own) {
        const b = countBucket(d, docs)
        if (b && b !== 'I') c[b]++
      }
      return { s, c }
    })
  }, [staff, docs, search])

  const pageRows = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const detail = staff.find((s) => s.id === detailId) ?? null

  const saveStaff = (v: StaffValues) => {
    const editing = staffDialog?.staff
    if (
      staff.some(
        (s) =>
          s.id !== editing?.id &&
          s.loginId.toLowerCase() === v.loginId.toLowerCase()
      )
    )
      return 'Login ID already exists. Please use a different one.'
    const { pwd, ...rest } = v
    update((st) => ({
      staff: editing
        ? st.staff.map((s) =>
            s.id === editing.id
              ? { ...s, ...rest, hasPassword: s.hasPassword || !!pwd }
              : s
          )
        : [
            ...st.staff,
            {
              ...rest,
              id: Math.max(...st.staff.map((s) => s.id)) + 1,
              hasPassword: true,
            },
          ],
    }))
    toast.success(
      editing ? 'Staff updated successfully.' : 'Staff created successfully.'
    )
    setStaffDialog(null)
    return null
  }

  const saveDoc = (v: DocValues) => {
    const editing = docDialog?.doc
    update((st) => ({
      employeeDocs: editing
        ? st.employeeDocs.map((d) => (d.id === editing.id ? { ...d, ...v } : d))
        : [...st.employeeDocs, { ...v, id: nextId('hrd-doc'), isActive: true }],
    }))
    toast.success(
      editing
        ? 'Employee document updated successfully.'
        : 'Employee document created successfully.'
    )
    setDocDialog(null)
  }

  const toggleDoc = (d: EmployeeDocument) => {
    update((st) => ({
      employeeDocs: st.employeeDocs.map((x) =>
        x.id === d.id ? { ...x, isActive: !x.isActive } : x
      ),
    }))
    toast.success(
      d.isActive ? 'Document set to inactive.' : 'Document set to active.'
    )
  }

  return (
    <div className='flex flex-col gap-4'>
      <div className='grid gap-3 sm:grid-cols-3'>
        <SummaryCard
          bucket='A'
          label='Active Documents'
          count={counts.A}
          onClick={() => setSummary('A')}
        />
        <SummaryCard
          bucket='E'
          label='Expiring Soon (30 days)'
          count={counts.E}
          onClick={() => setSummary('E')}
        />
        <SummaryCard
          bucket='X'
          label='Expired Documents'
          count={counts.X}
          onClick={() => setSummary('X')}
        />
      </div>

      {detail ? (
        <EmployeeDetail
          staff={detail}
          docs={docs.filter((d) => d.staffId === detail.id)}
          types={types}
          onBack={() => setDetailId(null)}
          onAdd={() => setDocDialog({ doc: null, staffId: detail.id })}
          onEdit={(d) => setDocDialog({ doc: d, staffId: d.staffId })}
          onToggle={toggleDoc}
          onDelete={setDeletingDoc}
        />
      ) : (
        <Card className='gap-3 py-4'>
          <CardContent className='flex flex-col gap-3 px-4'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <Input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setPage(0)
                }}
                placeholder='Search name, NIK, phone, department, document number...'
                className='h-9 sm:w-96'
                aria-label='Search employees'
              />
              <div className='flex flex-wrap gap-2'>
                <Button
                  variant='success'
                  onClick={() => setStaffDialog({ staff: null })}
                >
                  <UserPlus /> Add Staff
                </Button>
                <Button variant='outline' onClick={() => setSettings(true)}>
                  <Bell /> Notification Settings
                </Button>
                <Button
                  variant='success'
                  onClick={() => setDocDialog({ doc: null, staffId: null })}
                >
                  <Plus /> Add Document
                </Button>
              </div>
            </div>
            <div className='rounded-md border'>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className='w-px text-center'>Action</TableHead>
                    <TableHead>Employee</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Staff No. (NIK)</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead className='text-center'>Total Docs</TableHead>
                    <TableHead className='text-center'>Active</TableHead>
                    <TableHead className='text-center'>Expiring Soon</TableHead>
                    <TableHead className='text-center'>Expired</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pageRows.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={9}
                        className='h-20 text-center text-muted-foreground'
                      >
                        No employees found.
                      </TableCell>
                    </TableRow>
                  )}
                  {pageRows.map(({ s, c }) => (
                    <TableRow key={s.id} data-testid='employee-row'>
                      <TableCell className='w-px border-e'>
                        <div className={rowActionsGrid}>
                          <Button
                            className='text-orange-500'
                            size='icon'
                            variant='ghost'
                            aria-label='Edit employee details'
                            onClick={() => setStaffDialog({ staff: s })}
                          >
                            <Pencil />
                          </Button>
                          <Button
                            size='icon'
                            variant='ghost'
                            aria-label='View documents'
                            onClick={() => setDetailId(s.id)}
                          >
                            <FolderOpen />
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className='font-medium'>{s.name}</div>
                        <div className='text-xs text-muted-foreground'>
                          {s.designation || s.loginId}
                        </div>
                      </TableCell>
                      <TableCell>{hrDepartmentName(s.departmentId)}</TableCell>
                      <TableCell>{s.staffNbr || '-'}</TableCell>
                      <TableCell>{s.phone || '-'}</TableCell>
                      <TableCell className='text-center'>{c.total}</TableCell>
                      <TableCell className='text-center'>
                        {c.A ? (
                          <StatusBadge bucket='A' label={String(c.A)} />
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell className='text-center'>
                        {c.E ? (
                          <StatusBadge bucket='E' label={String(c.E)} />
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell className='text-center'>
                        {c.X ? (
                          <StatusBadge bucket='X' label={String(c.X)} />
                        ) : (
                          '-'
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pager
              page={page}
              pageSize={PAGE_SIZE}
              total={rows.length}
              noun='employees'
              onPageChange={setPage}
            />
          </CardContent>
        </Card>
      )}

      <StaffDialog
        open={staffDialog !== null}
        onOpenChange={(o) => !o && setStaffDialog(null)}
        staff={staffDialog?.staff ?? null}
        allStaff={staff}
        onSave={saveStaff}
      />
      <DocumentDialog
        open={docDialog !== null}
        onOpenChange={(o) => !o && setDocDialog(null)}
        doc={docDialog?.doc ?? null}
        presetStaffId={docDialog?.staffId ?? null}
        staff={[...staff].sort((a, b) => a.name.localeCompare(b.name))}
        types={types}
        onSave={saveDoc}
      />
      <NotificationDialog open={settings} onOpenChange={setSettings} />
      <SummaryDialog
        bucket={summary}
        onOpenChange={(o) => !o && setSummary(null)}
        onOpenEmployee={(id) => {
          setSummary(null)
          setDetailId(id)
        }}
      />
      <ConfirmDialog
        open={deletingDoc !== null}
        onOpenChange={(o) => !o && setDeletingDoc(null)}
        title='Delete document'
        desc={
          deletingDoc
            ? `Delete document ${deletingDoc.number}? This cannot be undone.`
            : ''
        }
        destructive
        confirmText='Delete'
        handleConfirm={() => {
          if (!deletingDoc) return
          update((st) => ({
            employeeDocs: st.employeeDocs.filter(
              (d) => d.id !== deletingDoc.id
            ),
          }))
          toast.success('Employee document deleted.')
          setDeletingDoc(null)
        }}
      />
    </div>
  )
}

function EmployeeDetail({
  staff,
  docs,
  types,
  onBack,
  onAdd,
  onEdit,
  onToggle,
  onDelete,
}: {
  staff: Staff
  docs: EmployeeDocument[]
  types: DocumentType[]
  onBack: () => void
  onAdd: () => void
  onEdit: (d: EmployeeDocument) => void
  onToggle: (d: EmployeeDocument) => void
  onDelete: (d: EmployeeDocument) => void
}) {
  const typeName = (id: string) => types.find((t) => t.id === id)?.name ?? '-'
  const sorted = [...docs].sort((a, b) =>
    typeName(a.typeId).localeCompare(typeName(b.typeId))
  )
  return (
    <Card className='gap-3 py-4' data-testid='employee-detail'>
      <CardHeader className='flex flex-wrap items-start justify-between gap-2 px-4'>
        <div>
          <CardTitle>{staff.name}</CardTitle>
          <p className='text-sm text-muted-foreground'>
            {[
              hrDepartmentName(staff.departmentId),
              staff.designation,
              staff.staffNbr && `NIK ${staff.staffNbr}`,
              staff.phone,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <div className='flex gap-2'>
          <Button size='sm' variant='outline' onClick={onBack}>
            <ArrowLeft /> Back to Employee List
          </Button>
          <Button variant='success' size='sm' onClick={onAdd}>
            <Plus /> Add Document
          </Button>
        </div>
      </CardHeader>
      <CardContent className='px-4'>
        <div className='rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-px text-center'>Action</TableHead>
                <TableHead>Document Type</TableHead>
                <TableHead>Document No.</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Issue Date</TableHead>
                <TableHead>Expiry Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className='h-20 text-center text-muted-foreground'
                  >
                    No documents for this employee yet.
                  </TableCell>
                </TableRow>
              )}
              {sorted.map((d) => (
                <TableRow key={d.id} data-testid='doc-row'>
                  <TableCell className='w-px border-e'>
                    <RowActions
                      toggle={
                        <ActiveToggle
                          active={d.isActive}
                          onToggle={() => onToggle(d)}
                        />
                      }
                    >
                      <Button
                        className='text-orange-500'
                        size='icon'
                        variant='ghost'
                        aria-label='Edit document'
                        onClick={() => onEdit(d)}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        size='icon'
                        variant='ghost'
                        className='text-destructive'
                        aria-label='Delete document'
                        onClick={() => onDelete(d)}
                      >
                        <Trash2 />
                      </Button>
                    </RowActions>
                  </TableCell>
                  <TableCell>{typeName(d.typeId)}</TableCell>
                  <TableCell className='font-mono text-xs'>
                    {d.number}
                  </TableCell>
                  <TableCell>{d.name || '-'}</TableCell>
                  <TableCell>{fmtDate(d.issueDate)}</TableCell>
                  <TableCell>
                    {d.openEnded ? 'Open ended' : fmtDate(d.expiryDate)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      bucket={bucketOf(d)}
                      label={hrdStatusText(d)}
                    />
                  </TableCell>
                  <TableCell className='max-w-48 truncate'>
                    {d.remarks || '-'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}

const summaryTitles: Record<string, string> = {
  A: 'Active Documents',
  E: 'Expiring Soon (30 days)',
  X: 'Expired Documents',
}

/** Documents behind a summary card (superseded renewals excluded). */
function SummaryDialog({
  bucket,
  onOpenChange,
  onOpenEmployee,
}: {
  bucket: Bucket | null
  onOpenChange: (open: boolean) => void
  onOpenEmployee: (staffId: number) => void
}) {
  const docs = useHrStore((s) => s.employeeDocs)
  const staff = useHrStore((s) => s.staff)
  const types = useHrStore((s) => s.hrdTypes)
  const [page, setPage] = useState(0)
  const rows = useMemo(
    () =>
      bucket
        ? docs
            .filter((d) => countBucket(d, docs) === bucket)
            .map((d) => ({ d, s: staff.find((x) => x.id === d.staffId) }))
            .sort(
              (a, b) =>
                (a.s?.name ?? '').localeCompare(b.s?.name ?? '') ||
                a.d.expiryDate.localeCompare(b.d.expiryDate)
            )
        : [],
    [bucket, docs, staff]
  )
  return (
    <Dialog
      open={bucket !== null}
      onOpenChange={(o) => {
        setPage(0)
        onOpenChange(o)
      }}
    >
      <DialogContent className='sm:max-w-4xl'>
        <DialogHeader>
          <DialogTitle>
            {bucket ? summaryTitles[bucket] : ''} ({rows.length})
          </DialogTitle>
        </DialogHeader>
        <div className='max-h-[60vh] overflow-auto rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-px text-center'>Action</TableHead>
                <TableHead>Employee</TableHead>
                <TableHead>Document Type</TableHead>
                <TableHead>Document No.</TableHead>
                <TableHead>Issue Date</TableHead>
                <TableHead>Expiry Date</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className='h-16 text-center text-muted-foreground'
                  >
                    No documents found.
                  </TableCell>
                </TableRow>
              )}
              {rows
                .slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
                .map(({ d, s }) => (
                  <TableRow key={d.id}>
                    <TableCell className='w-px border-e'>
                      <div className={rowActionsGrid}>
                        <Button
                          size='icon'
                          variant='ghost'
                          aria-label='View employee documents'
                          onClick={() => onOpenEmployee(d.staffId)}
                        >
                          <FolderOpen />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>{s?.name ?? '-'}</TableCell>
                    <TableCell>
                      {types.find((t) => t.id === d.typeId)?.name ?? '-'}
                    </TableCell>
                    <TableCell className='font-mono text-xs'>
                      {d.number}
                    </TableCell>
                    <TableCell>{fmtDate(d.issueDate)}</TableCell>
                    <TableCell>
                      {d.openEnded ? 'Open ended' : fmtDate(d.expiryDate)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        bucket={bucketOf(d)}
                        label={bucketLabel[bucketOf(d)]}
                      />
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
        <Pager
          page={page}
          pageSize={PAGE_SIZE}
          total={rows.length}
          noun='documents'
          onPageChange={setPage}
        />
      </DialogContent>
    </Dialog>
  )
}

// ------------------------------------------------------------ types tab
function DocumentTypes() {
  const types = useHrStore((s) => s.hrdTypes)
  const docs = useHrStore((s) => s.employeeDocs)
  const update = useHrStore((s) => s.update)
  const [query, setQuery] = useState('')
  const search = useDebouncedValue(query.trim().toLowerCase(), 250)
  const [dialog, setDialog] = useState<{ type: DocumentType | null } | null>(
    null
  )
  const [deleting, setDeleting] = useState<DocumentType | null>(null)

  const rows = types
    .filter((t) =>
      [
        t.code,
        t.name,
        t.description,
        t.isRequired ? 'required' : 'optional',
        t.isActive ? 'active' : 'inactive',
        t.validityMonths ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(search)
    )
    .sort((a, b) => a.name.localeCompare(b.name))

  const save = (v: TypeValues) => {
    const editing = dialog?.type
    if (
      types.some(
        (t) =>
          t.id !== editing?.id && t.code.toUpperCase() === v.code.toUpperCase()
      )
    )
      return 'Document Code already exists.'
    update((st) => ({
      hrdTypes: editing
        ? st.hrdTypes.map((t) => (t.id === editing.id ? { ...t, ...v } : t))
        : [...st.hrdTypes, { ...v, id: nextId('hrd-type') }],
    }))
    toast.success(
      editing
        ? 'Document type updated successfully.'
        : 'Document type created successfully.'
    )
    setDialog(null)
    return null
  }

  return (
    <Card className='gap-3 py-4'>
      <CardContent className='flex flex-col gap-3 px-4'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Search code, name, description...'
            className='h-9 sm:w-80'
            aria-label='Search document types'
          />
          <Button variant='success' onClick={() => setDialog({ type: null })}>
            <Plus /> Add Document Type
          </Button>
        </div>
        <div className='rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-px text-center'>Action</TableHead>
                <TableHead>Document Code</TableHead>
                <TableHead>Document Name</TableHead>
                <TableHead>Required</TableHead>
                <TableHead>Validity (Months)</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Description</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className='h-16 text-center text-muted-foreground'
                  >
                    No document types found.
                  </TableCell>
                </TableRow>
              )}
              {rows.map((t) => (
                <TableRow key={t.id} data-testid='type-row'>
                  <TableCell className='w-px border-e'>
                    <div className={rowActionsGrid}>
                      <Button
                        className='text-orange-500'
                        size='icon'
                        variant='ghost'
                        aria-label='Edit document type'
                        onClick={() => setDialog({ type: t })}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        size='icon'
                        variant='ghost'
                        className='text-destructive'
                        aria-label='Delete document type'
                        onClick={() => setDeleting(t)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell className='font-medium'>{t.code}</TableCell>
                  <TableCell>{t.name}</TableCell>
                  <TableCell>
                    {t.isRequired ? 'Required' : 'Optional'}
                  </TableCell>
                  <TableCell>{t.validityMonths ?? '-'}</TableCell>
                  <TableCell>
                    <StatusBadge
                      bucket={t.isActive ? 'A' : 'I'}
                      label={t.isActive ? 'Active' : 'Inactive'}
                    />
                  </TableCell>
                  <TableCell className='max-w-64 truncate'>
                    {t.description || '-'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      <TypeDialog
        open={dialog !== null}
        onOpenChange={(o) => !o && setDialog(null)}
        type={dialog?.type ?? null}
        onSave={save}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='Delete document type'
        desc={deleting ? `Delete document type "${deleting.name}"?` : ''}
        destructive
        confirmText='Delete'
        handleConfirm={() => {
          if (!deleting) return
          if (docs.some((d) => d.typeId === deleting.id)) {
            toast.error(
              'This document type is already used by employee documents. Set it to Inactive instead of deleting it.'
            )
            setDeleting(null)
            return
          }
          update((st) => ({
            hrdTypes: st.hrdTypes.filter((t) => t.id !== deleting.id),
          }))
          toast.success('Document type deleted successfully.')
          setDeleting(null)
        }}
      />
    </Card>
  )
}
