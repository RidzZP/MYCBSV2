import { format, subMonths } from 'date-fns'
import { Faker, en } from '@faker-js/faker'

/**
 * Mock of the pivoted fuel-burn JSON (GeneratedFuelData) behind
 * "Average Fuel Burn (Block/Hrs)": per month and sector, the average trip
 * fuel per block hour for each aircraft, in the aircraft's fuel unit.
 */

export const fuelAircraft = [
  { acReg: 'PK-MYB', uom: 'KG' },
  { acReg: 'PK-MYC', uom: 'KG' },
  { acReg: 'PK-MYD', uom: 'KG' },
  { acReg: 'PK-MYE', uom: 'LBS' },
  { acReg: 'PK-MYF', uom: 'LBS' },
  { acReg: 'PK-MYJ', uom: 'KG' },
  { acReg: 'PK-MYN', uom: 'KG' },
  { acReg: 'PK-MYV', uom: 'KG' },
  { acReg: 'PK-MGI', uom: 'KG' },
  { acReg: 'PK-MYI', uom: 'KG' },
] as const

export const KG_TO_LB = 2.204623

export type FuelBurnRow = {
  /** "Jan-2026" */
  monthYear: string
  /** "yyyyMM" for sorting */
  sortKey: string
  /** "CGK-SIN" */
  sectors: string
  /** value per registration, null when the aircraft did not fly the sector */
  values: Record<string, number | null>
}

const sectors = [
  'CGK-SIN',
  'SIN-CGK',
  'CGK-SUB',
  'SUB-CGK',
  'CGK-KNO',
  'KNO-CGK',
  'CGK-BTH',
  'BTH-CGK',
  'CGK-BPN',
  'BPN-CGK',
  'CGK-DPS',
  'DPS-CGK',
  'CGK-UPG',
  'UPG-CGK',
  'CGK-HKG',
  'HKG-CGK',
  'SIN-HKG',
  'HKG-SIN',
  'CGK-PNK',
  'PNK-CGK',
  'SUB-SIN',
  'SIN-SUB',
]

const f = new Faker({ locale: [en] })
f.seed(1407)

/** 18 months back from the current month, newest first. */
export const fuelBurnRows: FuelBurnRow[] = Array.from({ length: 18 }, (_, i) =>
  subMonths(new Date(), i + 1)
)
  .flatMap((month) =>
    f.helpers
      .arrayElements(sectors, { min: 10, max: sectors.length })
      .map((sector) => ({
        monthYear: format(month, 'MMM-yyyy'),
        sortKey: format(month, 'yyyyMM'),
        sectors: sector,
        values: Object.fromEntries(
          fuelAircraft.map((ac) => {
            if (!f.datatype.boolean(0.55)) return [ac.acReg, null]
            const kg = f.number.float({
              min: 2350,
              max: 2900,
              fractionDigits: 2,
            })
            return [
              ac.acReg,
              ac.uom === 'LBS' ? Math.round(kg * KG_TO_LB * 100) / 100 : kg,
            ]
          })
        ),
      }))
  )
  .sort(
    (a, b) =>
      b.sortKey.localeCompare(a.sortKey) || a.sectors.localeCompare(b.sectors)
  )

export const fuelMonths = [...new Set(fuelBurnRows.map((r) => r.monthYear))]
