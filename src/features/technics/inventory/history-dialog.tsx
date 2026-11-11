import { useMemo, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useDebouncedValue } from '../components/lib'
import { useTechnicsStore } from '../data/store'
import { type Part } from '../data/types'

const PAGE = 8

/** modalHistory — audit trail timeline of one inventory record. */
export function HistoryDialog({
  part,
  onClose,
}: {
  part: Part
  onClose: () => void
}) {
  const history = useTechnicsStore((s) => s.history)
  const masterParts = useTechnicsStore((s) => s.masterParts)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const dSearch = useDebouncedValue(search).toLowerCase()

  const entries = useMemo(
    () =>
      history
        .filter((h) => h.partId === part.id)
        .filter((h) =>
          `${h.type} ${h.status} ${h.remarks} ${h.station} ${h.by}`
            .toLowerCase()
            .includes(dSearch)
        )
        .sort((a, b) => b.at.localeCompare(a.at)),
    [history, part.id, dSearch]
  )
  const pages = Math.max(1, Math.ceil(entries.length / PAGE))
  const view = entries.slice((page - 1) * PAGE, page * PAGE)

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>Audit Trail History &amp; Movements</DialogTitle>
        </DialogHeader>
        <dl className='grid gap-1 rounded-md border bg-muted/40 p-3 text-sm sm:grid-cols-3'>
          <div>
            <dt className='text-xs text-muted-foreground'>Part Nbr</dt>
            <dd className='font-semibold'>{part.partNbr}</dd>
          </div>
          {part.serialNbr !== '-' && (
            <div>
              <dt className='text-xs text-muted-foreground'>Serial Nbr</dt>
              <dd className='font-semibold'>{part.serialNbr}</dd>
            </div>
          )}
          <div>
            <dt className='text-xs text-muted-foreground'>Description</dt>
            <dd className='font-semibold'>
              {masterParts.find((m) => m.partNbr === part.partNbr)?.name ?? '-'}
            </dd>
          </div>
        </dl>
        <Input
          type='search'
          placeholder='Search operation, status, document, location, remarks...'
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
        />
        <ol className='relative flex max-h-[24rem] flex-col gap-3 overflow-y-auto border-s ps-5'>
          {view.length === 0 && (
            <li className='text-sm text-muted-foreground'>
              No history entries.
            </li>
          )}
          {view.map((h) => (
            <li key={h.id} className='relative' data-testid='history-entry'>
              <span className='absolute -start-[1.6rem] top-1.5 size-2.5 rounded-full bg-primary' />
              <div className='flex flex-wrap items-center gap-2 text-sm'>
                <span className='font-semibold'>{h.type}</span>
                {h.status && <Badge variant='outline'>{h.status}</Badge>}
                <span className='ms-auto text-xs text-muted-foreground'>
                  {format(parseISO(h.at), 'dd MMM yyyy HH:mm')}
                </span>
              </div>
              <p className='text-sm'>{h.remarks}</p>
              <p className='text-xs text-muted-foreground'>
                {h.station && `${h.station} · `}by {h.by}
              </p>
            </li>
          ))}
        </ol>
        <DialogFooter className='items-center sm:justify-between'>
          <span className='text-sm text-muted-foreground'>
            Page {page} of {pages} · {entries.length} entries
          </span>
          <div className='flex gap-2'>
            <Button
              variant='outline'
              size='sm'
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              variant='outline'
              size='sm'
              disabled={page >= pages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
            <Button variant='outline' size='sm' onClick={onClose}>
              Close
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
