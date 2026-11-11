import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { rowActionsGrid } from '@/components/row-actions'
import { type Dimension } from '../data/schema'
import { NumberInput } from './number-input'

type DimsEditorProps = {
  dims: Dimension[]
  onChange: (dims: Dimension[]) => void
  idPrefix: string
}

const newId = () => Math.random().toString(36).slice(2, 8)

/** gvAWBDims — Qty / L / W / H (cm) rows with an add row. */
export function DimsEditor({ dims, onChange, idPrefix }: DimsEditorProps) {
  const [row, setRow] = useState({ qty: 1, l: 0, w: 0, h: 0 })

  const add = () => {
    if (row.qty <= 0 || row.l <= 0 || row.w <= 0 || row.h <= 0) return
    onChange([...dims, { id: newId(), ...row }])
    setRow({ qty: 1, l: 0, w: 0, h: 0 })
  }

  const fields = [
    ['qty', 'QTY'],
    ['l', 'L (cm)'],
    ['w', 'W (cm)'],
    ['h', 'H (cm)'],
  ] as const

  return (
    <div className='flex flex-col gap-2'>
      <div className='flex flex-wrap items-end gap-2'>
        {fields.map(([key, label]) => (
          <div key={key} className='grid w-20 gap-1'>
            <Label htmlFor={`${idPrefix}-dim-${key}`} className='text-xs'>
              {label}
            </Label>
            <NumberInput
              id={`${idPrefix}-dim-${key}`}
              value={row[key]}
              onValueChange={(v) => setRow((r) => ({ ...r, [key]: v }))}
              className='h-8'
            />
          </div>
        ))}
        <Button
          type='button'
          size='sm'
          variant='success'
          onClick={add}
          disabled={row.qty <= 0 || row.l <= 0 || row.w <= 0 || row.h <= 0}
        >
          <Plus /> Add Dimensions
        </Button>
      </div>
      {dims.length > 0 && (
        <div className='w-fit rounded-md border'>
          <Table className='text-xs'>
            <TableHeader>
              <TableRow>
                <TableHead className='w-px text-center'>Action</TableHead>
                <TableHead>Qty</TableHead>
                <TableHead>L(cm)</TableHead>
                <TableHead>W(cm)</TableHead>
                <TableHead>H(cm)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dims.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className='w-px border-e py-1'>
                    <div className={rowActionsGrid}>
                      <Button
                        type='button'
                        size='icon'
                        variant='ghost'
                        className='size-6 text-red-600'
                        aria-label='Delete dimension'
                        onClick={() =>
                          onChange(dims.filter((x) => x.id !== d.id))
                        }
                      >
                        <Trash2 className='size-3.5' />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell className='py-1'>{d.qty}</TableCell>
                  <TableCell className='py-1'>{d.l}</TableCell>
                  <TableCell className='py-1'>{d.w}</TableCell>
                  <TableCell className='py-1'>{d.h}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
