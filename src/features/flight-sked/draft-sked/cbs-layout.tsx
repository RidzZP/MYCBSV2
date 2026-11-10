import { format } from 'date-fns'
import { cn } from '@/lib/utils'
import { type DraftSegment } from './parser'

const cell =
  'h-6 border border-neutral-400 px-1 text-center align-middle text-[11px] text-black whitespace-nowrap'

/** Port of `BuildCBSLayout` – the Table View of a draft schedule. */
export function CbsLayout({ segments }: { segments: DraftSegment[] }) {
  if (segments.length === 0) {
    return (
      <p className='p-4 text-sm text-muted-foreground'>
        No valid schedule rows found. Use the format <code>PK-XXX</code>,{' '}
        <code>D1 / AUGUST 17, 2026</code>,{' '}
        <code>1 3Y 931 LBU BPN 0725/0840 GHA1/GHA2 RE: CUSTOMER LG:[3]</code>.
      </p>
    )
  }

  const tails = new Map<string, Map<string, DraftSegment[]>>()
  for (const s of segments) {
    if (!tails.has(s.tailNbr)) tails.set(s.tailNbr, new Map())
    const days = tails.get(s.tailNbr)!
    const key = `${s.dayNbr}|${+s.dutyDate}`
    if (!days.has(key)) days.set(key, [])
    days.get(key)!.push(s)
  }

  return (
    <div className='flex flex-col gap-4 bg-white p-2'>
      {[...tails].map(([tail, days]) => (
        <div key={tail} className='flex flex-col gap-2'>
          <div className='bg-[#FFF59D] py-1 text-center text-2xl font-semibold text-black'>
            {tail}
          </div>
          {[...days].map(([key, segs]) => (
            <div key={key} className='flex items-start'>
              <table className='shrink-0 border-collapse'>
                <tbody>
                  {[
                    ['DATE', segs[0].dayNbr],
                    ['', 'CUSTOMER'],
                    [format(segs[0].dutyDate, 'dd-MMM-yy'), 'Station'],
                    ['', 'TIME'],
                    ['', 'UTC TIME'],
                    ['', 'BLOCK TIME'],
                    ['', 'GHA'],
                  ].map(([a, b], i) => (
                    <tr key={i}>
                      <td className={cn(cell, 'w-20 text-start')}>{a}</td>
                      <td className={cn(cell, 'w-24 text-start')}>{b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {segs.map((s, i) => (
                <table
                  key={i}
                  className='w-28 shrink-0 border-collapse bg-white'
                >
                  <tbody>
                    <tr>
                      <td
                        colSpan={2}
                        className={cn(cell, 'max-w-28 truncate font-semibold')}
                        style={{ backgroundColor: s.fltNbrBkClr }}
                        title={s.title}
                      >
                        {s.title}
                      </td>
                    </tr>
                    <tr>
                      <td
                        colSpan={2}
                        className={cn(cell, 'max-w-28 truncate')}
                        title={s.customer}
                      >
                        {s.customer}
                      </td>
                    </tr>
                    <tr>
                      <td className={cn(cell, 'w-14')}>{s.stnStart}</td>
                      <td className={cn(cell, 'w-14')}>{s.stnEnd}</td>
                    </tr>
                    <tr>
                      <td
                        className={cell}
                        style={{ backgroundColor: s.timeBkClr }}
                      >
                        {s.timeStart}
                      </td>
                      <td
                        className={cell}
                        style={{ backgroundColor: s.timeBkClr }}
                      >
                        {s.timeEnd}
                      </td>
                    </tr>
                    <tr>
                      <td className={cell}>{s.utcStart}</td>
                      <td className={cell}>{s.utcEnd}</td>
                    </tr>
                    <tr>
                      <td colSpan={2} className={cell}>
                        {s.blockTime}
                      </td>
                    </tr>
                    <tr>
                      <td className={cell}>{s.ghrStart}</td>
                      <td className={cell}>{s.ghrEnd}</td>
                    </tr>
                  </tbody>
                </table>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
