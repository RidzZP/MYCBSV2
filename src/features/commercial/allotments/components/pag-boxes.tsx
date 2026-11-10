import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { DEFAULT_MAX_PAG } from '@/features/flight-sked/data/constants'
import { type AllotmentQty } from '../../data/schema'

/** MYGlobal is still drawn in the icon row if present in the data. */
const iconColors: Record<keyof AllotmentQty, { name: string; color: string }> =
  {
    AAE: { name: 'AA Express', color: '#FF99FF' },
    AAC: { name: 'AA Cargo', color: '#FF5779' },
    MYI: { name: 'MYIndo', color: '#FFFF00' },
    MYG: { name: 'MYGlobal', color: '#2F75B5' },
    MYJ: { name: 'MYJet', color: '#ED7D31' },
  }

const Empty = () => (
  <span className='inline-block size-3.5 rounded-full border border-neutral-400 bg-white' />
)

/** One coloured box per allotted PAG, then empty circles up to MaxPAG. */
export function AllotmentPagBoxes({
  qty,
  maxPAG,
}: {
  qty: AllotmentQty
  maxPAG: number
}) {
  const max = maxPAG || DEFAULT_MAX_PAG
  const boxes = (Object.keys(iconColors) as (keyof AllotmentQty)[]).flatMap(
    (code) =>
      Array.from({ length: Math.max(0, qty[code] || 0) }, (_, i) => ({
        key: `${code}-${i}`,
        ...iconColors[code],
      }))
  )
  return (
    <div className='flex max-w-56 flex-wrap gap-0.5'>
      {boxes.map((b) => (
        <Tooltip key={b.key}>
          <TooltipTrigger asChild>
            <span
              className='inline-block size-3.5 rounded-[2px] border border-black/20'
              style={{ backgroundColor: b.color }}
            />
          </TooltipTrigger>
          <TooltipContent>{b.name}</TooltipContent>
        </Tooltip>
      ))}
      {Array.from({ length: Math.max(0, max - boxes.length) }, (_, i) => (
        <Empty key={`e-${i}`} />
      ))}
    </div>
  )
}

/** Post Revenue: green filled boxes for used PAG, then empty circles. */
export function UsedPagBoxes({
  used,
  maxPAG,
}: {
  used: number
  maxPAG: number
}) {
  const max = maxPAG || DEFAULT_MAX_PAG
  const filled = Math.round(used)
  return (
    <div className='flex max-w-56 flex-wrap gap-0.5'>
      {Array.from({ length: filled }, (_, i) => (
        <span
          key={`f-${i}`}
          className='inline-block size-3.5 rounded-[2px] bg-green-600'
        />
      ))}
      {Array.from({ length: Math.max(0, max - filled) }, (_, i) => (
        <Empty key={`e-${i}`} />
      ))}
    </div>
  )
}
