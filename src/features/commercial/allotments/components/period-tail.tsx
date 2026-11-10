import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type PeriodTailFilterProps = {
  periods: string[]
  period: string
  tails: string[]
  tail: string
  onPeriodChange: (p: string) => void
  onTailChange: (t: string) => void
}

export function PeriodTailFilter({
  periods,
  period,
  tails,
  tail,
  onPeriodChange,
  onTailChange,
}: PeriodTailFilterProps) {
  return (
    <Card className='py-4'>
      <CardContent className='flex flex-wrap items-end gap-4 px-4'>
        <div className='grid gap-1.5'>
          <Label>Period Start</Label>
          <Select value={period} onValueChange={onPeriodChange}>
            <SelectTrigger className='w-40'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {periods.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className='grid gap-1.5'>
          <Label>Select Tail</Label>
          <Select value={tail} onValueChange={onTailChange}>
            <SelectTrigger className='w-40'>
              <SelectValue placeholder='No tails' />
            </SelectTrigger>
            <SelectContent>
              {tails.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  )
}
