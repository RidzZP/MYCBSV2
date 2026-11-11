import { useMemo, useState } from 'react'
import { Bell, Eye, FileStack, HandCoins, Pencil, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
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
import { ActiveToggle, RowActions } from '@/components/row-actions'
import {
  CommercialPage,
  TableSkeleton,
} from '@/features/commercial/components/commercial-page'
import { departments } from '@/features/commercial/data/constants'
import { useDebouncedValue } from '@/features/commercial/partners/lib'
import { Pager } from '@/features/commercial/partners/ui'
import { StatusBadge, SummaryCard } from '../components/shared'
import { currentUser, legalParties, nextId } from '../data/mock'
import { type LegalDocument } from '../data/schema'
import { useHrStore } from '../data/store'
import { type Bucket, bucketLabel, bucketOf, fmtDate } from '../lib'
import { type LegalDocValues, LegalDocumentDialog } from './document-dialog'
import {
  SettingsDialog,
  SettlementsDialog,
  TypesDialog,
} from './manage-dialogs'

const PAGE_SIZE = 10
const statusFilters: { value: string; label: string; bucket?: Bucket }[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'A', label: 'Active', bucket: 'A' },
  { value: 'E', label: 'Expiring Soon', bucket: 'E' },
  { value: 'X', label: 'Expired', bucket: 'X' },
  { value: 'I', label: 'Inactive', bucket: 'I' },
]
const partyFilters = [
  { value: '0', label: 'All parties' },
  { value: '1', label: 'Agents' },
  { value: '2', label: 'Third parties' },
  { value: '3', label: 'Interlines' },
]

const deptName = (id: number) =>
  departments.find((d) => d.id === id)?.name ?? '-'
const partyOf = (id: number) => legalParties.find((p) => p.id === id)

/** HR > Legal Documents: agreements Legal records for each department. */
export function LegalDocuments() {
  const loading = useSimulatedLoading('legal', 600)
  const canManage = currentUser.canManageLegal
  const docs = useHrStore((s) => s.legalDocs)
  const types = useHrStore((s) => s.legalTypes)
  const settlements = useHrStore((s) => s.settlements)
  const update = useHrStore((s) => s.update)

  const [query, setQuery] = useState('')
  const search = useDebouncedValue(query.trim().toLowerCase(), 350)
  const [party, setParty] = useState('0')
  const [dept, setDept] = useState('0')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(0)
  const [docDialog, setDocDialog] = useState<{
    doc: LegalDocument | null
  } | null>(null)
  const [manage, setManage] = useState<
    'types' | 'settlements' | 'settings' | null
  >(null)

  const counts = useMemo(() => {
    const c: Record<Bucket, number> = { A: 0, E: 0, X: 0, I: 0 }
    for (const d of docs) c[bucketOf(d)]++
    return c
  }, [docs])

  const rows = useMemo(() => {
    const typeName = (id: string) => types.find((t) => t.id === id)?.name ?? ''
    const stlName = (id: string | null) =>
      settlements.find((s) => s.id === id)?.name ?? ''
    return docs
      .map((d) => ({ d, p: partyOf(d.partyId), bucket: bucketOf(d) }))
      .filter(({ d, p, bucket }) => {
        if (party !== '0' && String(p?.agentType) !== party) return false
        if (dept !== '0' && String(d.departmentId) !== dept) return false
        if (status !== 'all' && bucket !== status) return false
        if (!search) return true
        return [
          d.number,
          p?.companyName,
          p?.bookingName,
          typeName(d.typeId),
          deptName(d.departmentId),
          d.remarks,
          stlName(d.settlementId),
        ]
          .join(' ')
          .toLowerCase()
          .includes(search)
      })
      .sort(
        (a, b) =>
          Number(!a.d.expiryDate) - Number(!b.d.expiryDate) ||
          a.d.expiryDate.localeCompare(b.d.expiryDate) ||
          (a.p?.companyName ?? '').localeCompare(b.p?.companyName ?? '')
      )
  }, [docs, types, settlements, party, dept, status, search])

  const resetPage =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v)
      setPage(0)
    }

  const save = (v: LegalDocValues) => {
    const editing = docDialog?.doc
    update((s) => ({
      legalDocs: editing
        ? s.legalDocs.map((d) => (d.id === editing.id ? { ...d, ...v } : d))
        : [...s.legalDocs, { ...v, id: nextId('legal-doc'), isActive: true }],
    }))
    toast.success(editing ? 'Document updated.' : 'Document added.')
    setDocDialog(null)
  }

  const toggle = (d: LegalDocument) => {
    update((s) => ({
      legalDocs: s.legalDocs.map((x) =>
        x.id === d.id ? { ...x, isActive: !x.isActive } : x
      ),
    }))
    toast.success(
      d.isActive ? 'Document set to inactive.' : 'Document set to active.'
    )
  }

  return (
    <CommercialPage
      title='Legal Documents'
      description='Agreements and other documents that Legal records and distributes to departments.'
    >
      {loading ? (
        <TableSkeleton rows={8} />
      ) : (
        <>
          <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
            {(['A', 'E', 'X', 'I'] as const).map((b) => (
              <SummaryCard
                key={b}
                bucket={b}
                label={
                  b === 'E'
                    ? 'Expiring Soon (30 days)'
                    : `${bucketLabel[b]} Documents`
                }
                count={counts[b]}
                active={status === b}
                onClick={() => resetPage(setStatus)(status === b ? 'all' : b)}
              />
            ))}
          </div>

          <Card className='gap-3 py-4'>
            <CardContent className='flex flex-col gap-3 px-4'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <div className='flex flex-wrap items-center gap-2'>
                  <Input
                    value={query}
                    onChange={(e) => resetPage(setQuery)(e.target.value)}
                    placeholder='Search number, party, type, remarks...'
                    className='h-9 sm:w-72'
                    aria-label='Search legal documents'
                  />
                  <Select value={party} onValueChange={resetPage(setParty)}>
                    <SelectTrigger className='w-40' aria-label='Party type'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {partyFilters.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={dept} onValueChange={resetPage(setDept)}>
                    <SelectTrigger className='w-48' aria-label='Department'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='0'>All departments</SelectItem>
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={String(d.id)}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={status} onValueChange={resetPage(setStatus)}>
                    <SelectTrigger className='w-40' aria-label='Status'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {statusFilters.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {canManage && (
                  <div className='flex flex-wrap gap-2'>
                    <Button
                      variant='outline'
                      onClick={() => setManage('types')}
                    >
                      <FileStack /> Document Types
                    </Button>
                    <Button
                      variant='outline'
                      onClick={() => setManage('settlements')}
                    >
                      <HandCoins /> Settlements
                    </Button>
                    <Button
                      variant='outline'
                      onClick={() => setManage('settings')}
                    >
                      <Bell /> Notification Settings
                    </Button>
                    <Button
                      variant='success'
                      onClick={() => setDocDialog({ doc: null })}
                    >
                      <Plus /> Add Document
                    </Button>
                  </div>
                )}
              </div>

              <div className='rounded-md border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className='w-px text-center'>Action</TableHead>
                      <TableHead className='w-12'>No.</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>Company Name</TableHead>
                      <TableHead>Company Id</TableHead>
                      <TableHead>Document Number</TableHead>
                      <TableHead>Effective Date</TableHead>
                      <TableHead>Expiry Date</TableHead>
                      <TableHead>Document Type</TableHead>
                      <TableHead>Settlement</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Remarks</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={12}
                          className='h-20 text-center text-muted-foreground'
                        >
                          No documents found.
                        </TableCell>
                      </TableRow>
                    )}
                    {rows
                      .slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
                      .map(({ d, p, bucket }, i) => (
                        <TableRow key={d.id} data-testid='legal-row'>
                          <TableCell className='w-px border-e whitespace-nowrap'>
                            <RowActions
                              toggle={
                                canManage && (
                                  <ActiveToggle
                                    active={d.isActive}
                                    onToggle={() => toggle(d)}
                                  />
                                )
                              }
                            >
                              {d.fileName && (
                                <Button
                                  className='text-sky-600 dark:text-sky-400'
                                  size='icon'
                                  variant='ghost'
                                  aria-label='View document file'
                                  title={d.fileName}
                                  onClick={() =>
                                    toast.info(`Opening ${d.fileName}`, {
                                      description:
                                        'A temporary storage link will be generated once the backend is connected.',
                                    })
                                  }
                                >
                                  <Eye />
                                </Button>
                              )}
                              {canManage && (
                                <Button
                                  className='text-orange-500'
                                  size='icon'
                                  variant='ghost'
                                  aria-label='Edit document'
                                  onClick={() => setDocDialog({ doc: d })}
                                >
                                  <Pencil />
                                </Button>
                              )}
                            </RowActions>
                          </TableCell>
                          <TableCell>{page * PAGE_SIZE + i + 1}</TableCell>
                          <TableCell>{deptName(d.departmentId)}</TableCell>
                          <TableCell className='max-w-56 truncate font-medium'>
                            {p?.companyName ?? '-'}
                          </TableCell>
                          <TableCell>{p?.bookingName || '-'}</TableCell>
                          <TableCell className='font-mono text-xs'>
                            {d.number}
                          </TableCell>
                          <TableCell>{fmtDate(d.effectiveDate)}</TableCell>
                          <TableCell>
                            {d.openEnded
                              ? 'Until terminated'
                              : fmtDate(d.expiryDate)}
                          </TableCell>
                          <TableCell>
                            {types.find((t) => t.id === d.typeId)?.name ?? '-'}
                          </TableCell>
                          <TableCell>
                            {settlements.find((s) => s.id === d.settlementId)
                              ?.name ?? '-'}
                          </TableCell>
                          <TableCell>
                            <StatusBadge
                              bucket={bucket}
                              label={bucketLabel[bucket]}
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
              <Pager
                page={page}
                pageSize={PAGE_SIZE}
                total={rows.length}
                noun='documents'
                onPageChange={setPage}
              />
            </CardContent>
          </Card>
        </>
      )}

      <LegalDocumentDialog
        open={docDialog !== null}
        onOpenChange={(o) => !o && setDocDialog(null)}
        doc={docDialog?.doc ?? null}
        types={types}
        settlements={settlements}
        onSave={save}
      />
      <TypesDialog
        open={manage === 'types'}
        onOpenChange={(o) => !o && setManage(null)}
      />
      <SettlementsDialog
        open={manage === 'settlements'}
        onOpenChange={(o) => !o && setManage(null)}
      />
      <SettingsDialog
        open={manage === 'settings'}
        onOpenChange={(o) => !o && setManage(null)}
      />
    </CommercialPage>
  )
}
