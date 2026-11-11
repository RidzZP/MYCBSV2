import { useState } from 'react'
import { Input } from '@/components/ui/input'

type NumberInputProps = Omit<
  React.ComponentProps<typeof Input>,
  'value' | 'onChange' | 'type'
> & {
  value: number
  onValueChange: (value: number) => void
}

/**
 * Numeric text box (legacy `restrictInput`: digits and "." only). Keeps the
 * typed text locally so partial input like "1." is not lost on re-render.
 */
export function NumberInput({
  value,
  onValueChange,
  ...props
}: NumberInputProps) {
  const [text, setText] = useState(String(value))
  const [prev, setPrev] = useState(value)
  if (value !== prev) {
    setPrev(value)
    setText(String(value))
  }
  return (
    <Input
      inputMode='decimal'
      {...props}
      value={text}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.]/g, '')
        setText(t)
        const n = t === '' ? 0 : Number(t)
        if (!Number.isNaN(n)) {
          setPrev(n)
          onValueChange(n)
        }
      }}
    />
  )
}
