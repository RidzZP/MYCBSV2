import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { bookingCustomers } from '../data/constants'

type LegendCardProps = {
  showPag?: boolean
}

export function LegendCard({ showPag }: LegendCardProps) {
  return (
    <Card className='gap-3 py-4'>
      <CardHeader className='px-4'>
        <CardTitle className='text-sm'>Legend</CardTitle>
      </CardHeader>
      <CardContent className='grid gap-1.5 px-4 text-sm'>
        {showPag && (
          <LegendItem>
            <span className='inline-block size-3 border border-red-600 bg-white' />
            Not Utilized PAG
          </LegendItem>
        )}
        {bookingCustomers.map((c) => (
          <LegendItem key={c.code}>
            <span
              className='inline-block size-3 border border-black/40'
              style={{ backgroundColor: c.color }}
            />
            {c.name}
          </LegendItem>
        ))}
        {showPag && (
          <p className='mt-1 text-xs text-muted-foreground'>
            Note : Squares are current PAG Utilization
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function LegendItem({ children }: { children: React.ReactNode }) {
  return <div className='flex items-center gap-2'>{children}</div>
}
