import { CBM_PER_PAG, VOLUME_DIVISOR } from './constants'
import { type Dimension } from './schema'

/** Legacy calculations from Bookings.aspx.vb (Calculate PAG / Revenue). */

const round2 = (n: number) => Math.round(n * 100) / 100
const ceil2 = (n: number) => Math.ceil(n * 100) / 100

export const dimsQty = (dims: Dimension[]) =>
  dims.reduce((s, d) => s + d.qty, 0)

/** Σ Qty·L·W·H / 10^6 (cbm) */
export const dimsVolume = (dims: Dimension[]) =>
  round2(dims.reduce((s, d) => s + (d.qty * d.l * d.w * d.h) / 1_000_000, 0))

/** Σ ceil2(L·W·H / 6000 · Qty) (kg) */
export const dimsVolumeWeight = (dims: Dimension[]) =>
  round2(
    dims.reduce(
      (s, d) => s + ceil2(((d.l * d.w * d.h) / VOLUME_DIVISOR) * d.qty),
      0
    )
  )

/**
 * "Calculate Volume & Estimated Cargo PAG Size".
 * When dims exist the entered volume is replaced by the dims volume.
 */
export function calculatePag(input: {
  dims: Dimension[]
  volume: number
  weight: number
  pivotWeight: number
  currentPag: number
}) {
  const volume = input.dims.length
    ? dimsVolume(input.dims)
    : Math.max(0, input.volume)
  const pag = round2(
    Math.max(
      volume / CBM_PER_PAG,
      input.pivotWeight > 0 ? input.weight / input.pivotWeight : 0,
      input.currentPag
    )
  )
  const volumeWgt = dimsVolumeWeight(input.dims)
  const chargeableWgt = Math.max(input.weight, volumeWgt)
  return { volume, pag, volumeWgt, chargeableWgt }
}

/** (rate + FSC + Priority) × chargeable + AWB fee + DG fee + Other fee */
export function calculateRevenue(r: {
  chargeableWgt: number
  rate: number
  fsc: number
  priority: number
  awbFee: number
  dgFee: number
  otherFee: number
}) {
  return round2(
    (r.rate + r.fsc + r.priority) * r.chargeableWgt +
      r.awbFee +
      r.dgFee +
      r.otherFee
  )
}

/** Shipment Revenue: max(chargeable, gross) × (rate+FSC+priority) + fees */
export function calculateShipmentAmount(r: {
  grossWgt: number
  chargeableWgt: number
  rate: number
  fsc: number
  priority: number
  awbFee: number
  dgFee: number
  otherFee: number
}) {
  return calculateRevenue({
    ...r,
    chargeableWgt: Math.max(r.chargeableWgt, r.grossWgt),
  })
}

export const fmt = (n: number, digits = 2) =>
  n.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
