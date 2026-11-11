export type AwbLabelFormValues = {
  awbNumber: string
  origin: string
  destination: string
  totalPieces: number | string
  startCopy: number | string
  totalCopies: number | string
  remarks: string
}

export type AwbLabelItem = {
  awbNumber: string
  origin: string
  destination: string
  totalPieces: string | number
  startCopy: number
  endCopy: number
  remarks: string
  barcodeSvg: string
}

export type FormErrors = Partial<Record<keyof AwbLabelFormValues, string>>
