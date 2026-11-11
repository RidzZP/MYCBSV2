import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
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
import { rowActionsGrid } from '@/components/row-actions'
import { agentTypeName, agentTypes, departments } from '../data/constants'
import { useCommercialStore } from '../data/store'
import { ViewFileButton } from './docs-dialog'
import {
  clampPage,
  docStatus,
  docStatusRank,
  fmtDate,
  normalizeText,
  useDebouncedValue,
} from './lib'
import { DocStatusBadge, Pager } from './ui'

const PAGE_SIZE = 10

export function DocumentsTab() {
  const partners = useCommercialStore((s) => s.partners)
  const [search, setSearch] = useState('')
  const query = normalizeText(useDebouncedValue(search, 350))
  const [status, setStatus] = useState('ALL')
  const [type, setType] = useState('0')
  const [dept, setDept] = useState('0')
  const [page, setPage] = useState(0)

  const rows = useMemo(() => {
    const all = partners
      .filter((p) => !p.deleted)
      .flatMap((p) =>
        p.documents.map((doc) => ({ doc, partner: p, ...docStatus(doc) }))
      )
    return all
      .filter(
        (r) =>
          (status === 'ALL' || r.status === status) &&
          (type === '0' || r.partner.agentType === Number(type)) &&
          (dept === '0' || r.doc.departmentId === Number(dept)) &&
          (!query ||
            [
              r.doc.documentNumber,
              r.doc.documentType,
              r.partner.companyName,
            ].some((v) => normalizeText(v).includes(query)))
      )
      .sort((a, b) => {
        const rank = docStatusRank[a.status] - docStatusRank[b.status]
        if (rank) return rank
        // expiry ascending, open ended (null) last
        const ea = a.doc.expiryDate
        const eb = b.doc.expiryDate
        if (ea === eb) return 0
        if (!ea) return 1
        if (!eb) return -1
        return ea.localeCompare(eb)
      })
  }, [partners, status, type, dept, query])

  const current = clampPage(page, rows.length, PAGE_SIZE)
  const pageRows = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  const select = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    options: { value: string; label: string }[],
    width: string
  ) => (
    <div className='grid gap-1.5'>
      <Label>{label}</Label>
      <Select
        value={value}
        onValueChange={(v) => {
          onChange(v)
          setPage(0)
        }}
      >
        <SelectTrigger className={width} aria-label={`${label} filter`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-wrap items-end gap-3'>
        <div className='grid gap-1.5'>
          <Label htmlFor='doc-search'>Search</Label>
          <div className='relative'>
            <Search className='absolute top-2.5 left-2.5 size-4 text-muted-foreground' />
            <Input
              id='doc-search'
              placeholder='Document number, type, partner…'
              className='w-80 ps-8'
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(0)
              }}
            />
          </div>
        </div>
        {select(
          'Status',
          status,
          setStatus,
          [
            { value: 'ALL', label: 'All' },
            { value: 'Active', label: 'Active' },
            { value: 'Expiring', label: 'Expiring' },
            { value: 'Expired', label: 'Expired' },
          ],
          'w-36'
        )}
        {select(
          'Type',
          type,
          setType,
          [
            { value: '0', label: 'All' },
            ...agentTypes.map((t) => ({ value: String(t.id), label: t.name })),
          ],
          'w-36'
        )}
        {select(
          'Department',
          dept,
          setDept,
          [
            { value: '0', label: 'All Departments' },
            ...departments.map((d) => ({ value: String(d.id), label: d.name })),
          ],
          'w-48'
        )}
      </div>

      <div className='overflow-x-auto rounded-md border'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className='w-px text-center'>Action</TableHead>
              <TableHead>Document Number</TableHead>
              <TableHead>Document Type</TableHead>
              <TableHead>Partner</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Created Date</TableHead>
              <TableHead>Expiry Date</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className='h-24 text-center'>
                  No documents found.
                </TableCell>
              </TableRow>
            ) : (
              pageRows.map(({ doc, partner }) => (
                <TableRow key={doc.id} data-testid='doc-row'>
                  <TableCell className='w-px border-e'>
                    <div className={rowActionsGrid}>
                      <ViewFileButton doc={doc} />
                    </div>
                  </TableCell>
                  <TableCell className='font-mono text-xs'>
                    {doc.documentNumber}
                  </TableCell>
                  <TableCell>{doc.documentType}</TableCell>
                  <TableCell className='font-medium'>
                    {partner.companyName}
                  </TableCell>
                  <TableCell>{agentTypeName(partner.agentType)}</TableCell>
                  <TableCell className='whitespace-nowrap'>
                    {fmtDate(doc.createdAt)}
                  </TableCell>
                  <TableCell className='whitespace-nowrap'>
                    {doc.openEnded ? 'Open ended' : fmtDate(doc.expiryDate)}
                  </TableCell>
                  <TableCell>
                    <DocStatusBadge doc={doc} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Pager
        page={current}
        pageSize={PAGE_SIZE}
        total={rows.length}
        noun='documents'
        onPageChange={setPage}
      />
    </div>
  )
}
