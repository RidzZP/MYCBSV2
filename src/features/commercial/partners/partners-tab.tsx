import { useMemo, useState } from 'react'
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { ConfirmDialog } from '@/components/confirm-dialog'
import { rowActionsGrid } from '@/components/row-actions'
import { agentTypeName, agentTypes, departments } from '../data/constants'
import { currentUser } from '../data/mock'
import { type Partner } from '../data/schema'
import { useCommercialStore } from '../data/store'
import { DocsDialog } from './docs-dialog'
import {
  bookingNameHeader,
  clampPage,
  dash,
  docStatus,
  EXPIRING_LEGEND,
  isCommercialDept,
  normalizeText,
  useDebouncedValue,
} from './lib'
import {
  PartnerFormDialog,
  type PartnerFormValues,
} from './partner-form-dialog'
import { CountBadge, Pager } from './ui'

const PAGE_SIZE = 10

const docCounts = (p: Partner) => {
  const c = { Active: 0, Expiring: 0, Expired: 0 }
  for (const d of p.documents) c[docStatus(d).status]++
  return c
}

export function PartnersTab() {
  const partners = useCommercialStore((s) => s.partners)
  const update = useCommercialStore((s) => s.update)

  const [search, setSearch] = useState('')
  const query = normalizeText(useDebouncedValue(search, 350))
  const [type, setType] = useState('0')
  const [dept, setDept] = useState(String(currentUser.departmentId))
  const [page, setPage] = useState(0)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Partner | null>(null)
  const [deleting, setDeleting] = useState<Partner | null>(null)
  const [viewing, setViewing] = useState<Partner | null>(null)

  const rows = useMemo(
    () =>
      partners
        .filter(
          (p) =>
            !p.deleted &&
            (type === '0' || p.agentType === Number(type)) &&
            (dept === '0' || p.departmentId === Number(dept)) &&
            (!query ||
              [
                p.companyName,
                p.bookingName,
                p.city,
                p.pic,
                p.phone,
                p.email,
              ].some((v) => normalizeText(v).includes(query)))
        )
        .sort(
          (a, b) => a.companyName.localeCompare(b.companyName) || a.id - b.id
        ),
    [partners, type, dept, query]
  )

  const current = clampPage(page, rows.length, PAGE_SIZE)
  const pageRows = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)
  const canEdit = (p: Partner) => p.departmentId === currentUser.departmentId
  const formLabel = isCommercialDept(currentUser.departmentId)
    ? 'Booking Name'
    : 'Customer Id'

  const save = (v: PartnerFormValues) => {
    if (editing) {
      update((s) => ({
        partners: s.partners.map((p) =>
          p.id === editing.id ? { ...p, ...v } : p
        ),
      }))
      toast.success(`Partner "${v.companyName}" updated.`)
    } else {
      update((s) => ({
        partners: [
          ...s.partners,
          {
            ...v,
            id: Math.max(0, ...s.partners.map((p) => p.id)) + 1,
            departmentId: currentUser.departmentId,
            deleted: false,
            documents: [],
          },
        ],
      }))
      toast.success(`Partner "${v.companyName}" added.`)
    }
    setFormOpen(false)
    setEditing(null)
  }

  const remove = () => {
    if (!deleting) return
    update((s) => ({
      partners: s.partners.map((p) =>
        p.id === deleting.id ? { ...p, deleted: true } : p
      ),
    }))
    toast.success(`Partner "${deleting.companyName}" deleted.`)
    setDeleting(null)
  }

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-wrap items-end gap-3'>
        <div className='grid gap-1.5'>
          <Label htmlFor='partner-search'>Search</Label>
          <div className='relative'>
            <Search className='absolute top-2.5 left-2.5 size-4 text-muted-foreground' />
            <Input
              id='partner-search'
              placeholder='Company, booking name, city, PIC, phone, email…'
              className='w-80 ps-8'
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(0)
              }}
            />
          </div>
        </div>
        <div className='grid gap-1.5'>
          <Label>Type</Label>
          <Select
            value={type}
            onValueChange={(v) => {
              setType(v)
              setPage(0)
            }}
          >
            <SelectTrigger className='w-36' aria-label='Type filter'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='0'>All</SelectItem>
              {agentTypes.map((t) => (
                <SelectItem key={t.id} value={String(t.id)}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className='grid gap-1.5'>
          <Label>Department</Label>
          <Select
            value={dept}
            onValueChange={(v) => {
              setDept(v)
              setPage(0)
            }}
          >
            <SelectTrigger className='w-48' aria-label='Department filter'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='0'>All Departments</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.id} value={String(d.id)}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          variant='success'
          className='ms-auto'
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
        >
          <Plus /> Add Partner
        </Button>
      </div>

      <p className='text-xs text-muted-foreground'>{EXPIRING_LEGEND}</p>

      <div className='overflow-x-auto rounded-md border'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className='w-px text-center'>Action</TableHead>
              <TableHead>Company Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>{bookingNameHeader(Number(dept))}</TableHead>
              <TableHead>City</TableHead>
              <TableHead>PIC</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Email Address</TableHead>
              <TableHead>Documents</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className='h-24 text-center'>
                  No partners found.
                </TableCell>
              </TableRow>
            ) : (
              pageRows.map((p) => {
                const c = docCounts(p)
                return (
                  <TableRow key={p.id} data-testid='partner-row'>
                    <TableCell className='w-px border-e'>
                      <div className={rowActionsGrid}>
                        <Button
                          variant='ghost'
                          size='icon'
                          className='size-8 text-sky-600 dark:text-sky-400'
                          aria-label='View documents'
                          onClick={() => setViewing(p)}
                        >
                          <Eye />
                        </Button>
                        {canEdit(p) && (
                          <>
                            <Button
                              variant='ghost'
                              size='icon'
                              className='size-8 text-orange-500'
                              aria-label='Edit partner'
                              onClick={() => {
                                setEditing(p)
                                setFormOpen(true)
                              }}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              variant='ghost'
                              size='icon'
                              className='size-8 text-destructive'
                              aria-label='Delete partner'
                              onClick={() => setDeleting(p)}
                            >
                              <Trash2 />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className='font-medium'>
                      {p.companyName}
                    </TableCell>
                    <TableCell>{agentTypeName(p.agentType)}</TableCell>
                    <TableCell>{dash(p.bookingName)}</TableCell>
                    <TableCell>{dash(p.city)}</TableCell>
                    <TableCell>{dash(p.pic)}</TableCell>
                    <TableCell className='whitespace-nowrap'>
                      {dash(p.phone)}
                    </TableCell>
                    <TableCell>{dash(p.email)}</TableCell>
                    <TableCell>
                      {p.documents.length === 0 ? (
                        '-'
                      ) : (
                        <div className='flex flex-wrap gap-1'>
                          {c.Active > 0 && (
                            <CountBadge status='Active' count={c.Active} />
                          )}
                          {c.Expiring > 0 && (
                            <CountBadge status='Expiring' count={c.Expiring} />
                          )}
                          {c.Expired > 0 && (
                            <CountBadge status='Expired' count={c.Expired} />
                          )}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      <Pager
        page={current}
        pageSize={PAGE_SIZE}
        total={rows.length}
        noun='partners'
        onPageChange={setPage}
      />

      <PartnerFormDialog
        open={formOpen}
        onOpenChange={(o) => {
          setFormOpen(o)
          if (!o) setEditing(null)
        }}
        partner={editing}
        defaultType={type === '0' ? 1 : Number(type)}
        bookingNameLabel={formLabel}
        onSave={save}
      />
      <DocsDialog
        partner={viewing}
        onOpenChange={(o) => !o && setViewing(null)}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='Are you sure?'
        desc={`Delete company "${deleting?.companyName}"?`}
        confirmText='Delete'
        destructive
        handleConfirm={remove}
      />
    </div>
  )
}
