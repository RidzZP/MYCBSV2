import { describe, expect, it } from 'vitest'
import { buildLabelItems, validateAwbLabelForm } from './lib'
import { type AwbLabelFormValues } from './types'

describe('AWB Label Validation & Generation', () => {
  const validForm: AwbLabelFormValues = {
    awbNumber: '585-00000010', // 1 % 7 = 1? wait: serial is 0000001 -> 1 % 7 = 1, check digit is 1! So 585-00000011 is valid!
    origin: 'CGK',
    destination: 'SIN',
    totalPieces: 10,
    startCopy: 1,
    totalCopies: 4,
    remarks: 'GENERAL CARGO',
  }

  it('validates a valid AWB with correct Modulo 7 check digit', () => {
    // 585-00000011: prefix 585, serial 0000001 (1), check digit 1 (1 % 7 = 1)
    const form: AwbLabelFormValues = {
      ...validForm,
      awbNumber: '585-00000011',
    }
    const errors = validateAwbLabelForm(form)
    expect(errors).toEqual({})
  })

  it('flags an invalid AWB check digit mismatch', () => {
    const form: AwbLabelFormValues = {
      ...validForm,
      awbNumber: '585-00000019', // 9 is invalid check digit
    }
    const errors = validateAwbLabelForm(form)
    expect(errors.awbNumber).toContain('Invalid AWB')
  })

  it('flags invalid origin and destination lengths', () => {
    const form: AwbLabelFormValues = {
      ...validForm,
      awbNumber: '585-00000011',
      origin: 'CG',
      destination: 'SINGAPORE',
    }
    const errors = validateAwbLabelForm(form)
    expect(errors.origin).toContain('3 letters')
    expect(errors.destination).toContain('3 letters')
  })

  it('flags total copies exceeding 20 or less than start copy', () => {
    const formOver20: AwbLabelFormValues = {
      ...validForm,
      awbNumber: '585-00000011',
      totalCopies: 25,
    }
    expect(validateAwbLabelForm(formOver20).totalCopies).toContain(
      'cannot exceed 20'
    )

    const formInverted: AwbLabelFormValues = {
      ...validForm,
      awbNumber: '585-00000011',
      startCopy: 5,
      totalCopies: 3,
    }
    expect(validateAwbLabelForm(formInverted).totalCopies).toContain(
      'greater than or equal to Start Copy'
    )
  })

  it('builds label items correctly with copy sequence and barcode', () => {
    const form: AwbLabelFormValues = {
      ...validForm,
      awbNumber: '585-00000011',
      startCopy: 2,
      totalCopies: 4,
    }
    const items = buildLabelItems(form)
    expect(items).toHaveLength(3) // copies 2, 3, 4
    expect(items[0].startCopy).toBe(2)
    expect(items[0].endCopy).toBe(4)
    expect(items[2].startCopy).toBe(4)
    expect(items[2].endCopy).toBe(4)
    expect(items[0].barcodeSvg).toContain('<svg')
  })
})
