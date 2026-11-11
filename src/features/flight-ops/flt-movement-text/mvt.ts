/**
 * Movement text (MVT) rules migrated from MyCbs flightMvt.aspx:
 * the line templates, the per-line validation patterns (cekPattern), the
 * positional parser (HandleParser) and the hour calculations used by the
 * Departure / Arrival confirmation modal.
 */

export type MvtType = 'dep' | 'arr' | 'dla'

export type MvtLineSpec = {
  /** Line key / prefix as typed by the user (e.g. "SD"). */
  key: string
  /** Placeholder shown after the key (legacy gray hint). */
  hint: string
  pattern: RegExp
  optional?: boolean
}

const FLT_LINE = /^[A-Z0-9]+\/\d{6}\s[A-Z0-9]{5}\s[A-Z]{3}$/i

export const mvtSpecs: Record<MvtType, MvtLineSpec[]> = {
  dep: [
    { key: 'DEP MVT', hint: '', pattern: /^DEP\s+MVT$/i },
    { key: 'ODR', hint: 'ODR_number', pattern: /^ODR\s[A-Z0-9-]{1,30}$/i },
    {
      key: '',
      hint: 'flight_number/flight_date flight_registration dep_station',
      pattern: FLT_LINE,
    },
    { key: 'SD', hint: 'schedule_dep', pattern: /^SD\s\d{4}$/ },
    { key: 'AD', hint: 'actual_dep', pattern: /^AD\s\d{4}$/ },
    {
      key: 'EA',
      hint: 'estimated_arr arr_station',
      pattern: /^EA\s\d{4}\s\D{3}$/,
    },
    { key: 'EET', hint: 'estimated_elapsed_time', pattern: /^EET\s\d{4}$/ },
    {
      key: 'DLA',
      hint: 'delay_code/delay_time',
      pattern: /^DLA\s\d{2}\/\d{4}$/,
    },
    { key: 'C1', hint: 'captain_1', pattern: /^C1\s\D{3}$/ },
    { key: 'C2', hint: 'captain_2', pattern: /^C2\s*\D{0,3}$/, optional: true },
    { key: 'F1', hint: 'fo_1', pattern: /^F1\s*\D{0,3}$/, optional: true },
    { key: 'F2', hint: 'fo_2', pattern: /^F2\s*\D{0,3}$/, optional: true },
    { key: 'E1', hint: 'eob', pattern: /^E1\s*\D{0,3}$/, optional: true },
    { key: 'FO', hint: 'foo', pattern: /^FO\s*\D{0,3}$/, optional: true },
    { key: 'OB', hint: 'observer', pattern: /^OB\s*\D{0,3}$/, optional: true },
    {
      key: 'EC1',
      hint: 'extra_crew_1',
      pattern: /^EC1\s*\D{0,3}$/,
      optional: true,
    },
    {
      key: 'EC2',
      hint: 'extra_crew_2',
      pattern: /^EC2\s*\D{0,3}$/,
      optional: true,
    },
    {
      key: 'EC3',
      hint: 'extra_crew_3',
      pattern: /^EC3\s*\D{0,3}$/,
      optional: true,
    },
    {
      key: 'EC4',
      hint: 'extra_crew_4',
      pattern: /^EC4\s*\D{0,3}$/,
      optional: true,
    },
    {
      key: 'FU1',
      hint: 'fuel_uplifted_1 KG|LB|LTR',
      pattern: /^FU1\s\d{0,9}\s(KG|LB|LTR)$/i,
    },
    {
      key: 'FU2',
      hint: 'fuel_uplifted_2 KG|LB|LTR',
      pattern: /^FU2\s\d{0,9}\s(KG|LB|LTR)$/i,
    },
    {
      key: 'DO1',
      hint: 'docket_number_1',
      pattern: /^DO1\s*[a-zA-Z0-9-]{0,100}$/,
      optional: true,
    },
    {
      key: 'DO2',
      hint: 'docket_number_2',
      pattern: /^DO2\s*[a-zA-Z0-9-]{0,100}$/,
      optional: true,
    },
    {
      key: 'BF',
      hint: 'block_fuel KG|LB|LTR',
      pattern: /^BF\s*\d{0,9}\s(KG|LB|LTR)$/i,
    },
    { key: 'LOD', hint: 'total_cargo', pattern: /^LOD\s*\d{0,9}$/ },
    {
      key: 'FS',
      hint: 'RV|PS|TF|TR|FR|MT',
      pattern: /^FS\s(RV|PS|TF|TR|FR|MT)$/i,
    },
    { key: 'RMK', hint: 'flight_remarks', pattern: /^RMK.{0,100}$/ },
  ],
  arr: [
    { key: 'ARR MVT', hint: '', pattern: /^ARR\s+MVT$/i },
    { key: 'ODR', hint: 'ODR_number', pattern: /^ODR\s[A-Z0-9-]{1,30}$/i },
    {
      key: '',
      hint: 'flight_number/flight_date flight_registration arr_station',
      pattern: FLT_LINE,
    },
    { key: 'AB', hint: 'airborne_time', pattern: /^AB\s\d{4}$/ },
    { key: 'LD', hint: 'landing_time', pattern: /^LD\s\d{4}$/ },
    { key: 'AA', hint: 'actual_arrival_time', pattern: /^AA\s\d{4}$/ },
    {
      key: 'RF',
      hint: 'remaining_fuel KG|LB',
      pattern: /^RF\s\d{0,10}\s(KG|LB)$/i,
    },
    { key: 'AS', hint: 'aircraft_status', pattern: /^AS\s.+$/ },
    { key: 'OPS', hint: 'operation_status', pattern: /^OPS\s.+$/ },
    { key: 'PS', hint: 'parking_stand', pattern: /^PS\s.+$/ },
    { key: 'IR', hint: '00|01|02|03', pattern: /^IR\s(00|01|02|03)$/ },
    { key: 'RMK', hint: 'remarks', pattern: /^RMK.{0,100}$/ },
  ],
  dla: [
    { key: 'MVT DLA', hint: '', pattern: /^MVT\sDLA$/ },
    {
      key: '',
      hint: 'flight_number/flight_date flight_registration dep_station',
      pattern: /^(?:[A-Z]+\d*|[A-Z]*\d+)[A-Z0-9]*\/\d{6}\s\D{5}\s\D{3}$/,
    },
    { key: 'STD', hint: 'schedule_dep', pattern: /^STD\s\d{4}$/ },
    { key: 'ETD', hint: 'estimated_dep', pattern: /^ETD\s\d{4}$/ },
    { key: 'SI', hint: 'delay_remarks', pattern: /^SI\s.+$/ },
  ],
}

export const mvtTitles: Record<MvtType, string> = {
  dep: 'Departure Movement',
  arr: 'Arrival Movement',
  dla: 'Delay Movement',
}

/** Full sample template (legacy gray placeholder text). */
export const mvtPlaceholder = (type: MvtType) =>
  mvtSpecs[type]
    .map((s) => [s.key, s.hint].filter(Boolean).join(' '))
    .join('\n')

/** Keys only — the user just types the values after each prefix. */
export const mvtKeysTemplate = (type: MvtType) =>
  mvtSpecs[type].map((s) => (s.hint && s.key ? `${s.key} ` : s.key)).join('\n')

export const mvtLines = (text: string) =>
  text
    .replace(/\p{Cf}/gu, '') // zero-width chars from pasted telex
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())

/** Per-line validation result; `null` means the line is fine. */
export function validateMvt(type: MvtType, text: string) {
  const lines = mvtLines(text)
  return mvtSpecs[type].map((spec, i) => {
    const line = lines[i] ?? ''
    return spec.pattern.test(line) ? null : spec
  })
}

export function firstMvtError(type: MvtType, text: string) {
  const errors = validateMvt(type, text)
  const idx = errors.findIndex(Boolean)
  if (idx < 0) return null
  const spec = errors[idx]!
  return `Line ${idx + 1} — ${[spec.key, spec.hint].filter(Boolean).join(' ')}`
}

/* ---------------- parsing (HandleParser) ---------------- */

const after = (line = '', key: string) =>
  line.startsWith(key) ? line.slice(key.length).trim() : ''
const word = (line = '', i: number) => line.split(/\s+/)[i] ?? ''

export type FlightHeader = {
  fltNbr: string
  /** DDMMYY as typed */
  fltDate: string
  reg: string
  stn: string
}

export function parseHeader(line = ''): FlightHeader {
  const [info, reg = '', stn = ''] = line.split(/\s+/)
  const [fltNbr = '', fltDate = ''] = (info ?? '').split('/')
  return {
    fltNbr: fltNbr.toUpperCase(),
    fltDate,
    reg: reg.toUpperCase(),
    stn: stn.toUpperCase(),
  }
}

/** DDMMYY -> yyyy-MM-dd */
export function headerDateIso(ddmmyy: string) {
  if (!/^\d{6}$/.test(ddmmyy)) return ''
  return `20${ddmmyy.slice(4, 6)}-${ddmmyy.slice(2, 4)}-${ddmmyy.slice(0, 2)}`
}

export type DepParsed = FlightHeader & {
  odr: string
  sd: string
  ad: string
  ea: string
  arrStn: string
  eet: string
  delayCode: string
  delayTime: string
  cpt1: string
  cpt2: string
  fo1: string
  fo2: string
  eob: string
  foo: string
  obs: string
  ec1: string
  ec2: string
  ec3: string
  ec4: string
  fu1: string
  fu1Uom: string
  fu2: string
  fu2Uom: string
  docket1: string
  docket2: string
  bf: string
  bfUom: string
  lod: string
  fs: string
  remarks: string
}

export function parseDep(text: string): DepParsed {
  const l = mvtLines(text)
  return {
    ...parseHeader(l[2]),
    odr: after(l[1], 'ODR'),
    sd: after(l[3], 'SD'),
    ad: after(l[4], 'AD'),
    ea: word(l[5], 1),
    arrStn: word(l[5], 2).toUpperCase(),
    eet: after(l[6], 'EET'),
    delayCode: after(l[7], 'DLA').split('/')[0] ?? '',
    delayTime: after(l[7], 'DLA').split('/')[1] ?? '',
    cpt1: after(l[8], 'C1'),
    cpt2: after(l[9], 'C2'),
    fo1: after(l[10], 'F1'),
    fo2: after(l[11], 'F2'),
    eob: after(l[12], 'E1'),
    foo: after(l[13], 'FO'),
    obs: after(l[14], 'OB'),
    ec1: after(l[15], 'EC1'),
    ec2: after(l[16], 'EC2'),
    ec3: after(l[17], 'EC3'),
    ec4: after(l[18], 'EC4'),
    fu1: word(l[19], 1),
    fu1Uom: word(l[19], 2).toUpperCase(),
    fu2: word(l[20], 1),
    fu2Uom: word(l[20], 2).toUpperCase(),
    docket1: after(l[21], 'DO1'),
    docket2: after(l[22], 'DO2'),
    bf: word(l[23], 1),
    bfUom: word(l[23], 2).toUpperCase(),
    lod: after(l[24], 'LOD'),
    fs: after(l[25], 'FS').toUpperCase(),
    remarks: after(l[26], 'RMK'),
  }
}

export type ArrParsed = FlightHeader & {
  odr: string
  ab: string
  ld: string
  aa: string
  rf: string
  rfUom: string
  acStatus: string
  opsStatus: string
  stand: string
  irregularity: string
  remarks: string
}

export function parseArr(text: string): ArrParsed {
  const l = mvtLines(text)
  return {
    ...parseHeader(l[2]),
    odr: after(l[1], 'ODR'),
    ab: after(l[3], 'AB'),
    ld: after(l[4], 'LD'),
    aa: after(l[5], 'AA'),
    rf: word(l[6], 1),
    rfUom: word(l[6], 2).toUpperCase(),
    acStatus: after(l[7], 'AS'),
    opsStatus: after(l[8], 'OPS'),
    stand: after(l[9], 'PS'),
    irregularity: after(l[10], 'IR'),
    remarks: after(l[11], 'RMK'),
  }
}

/** FS code -> FlightType (handleSubmitDep). */
export const flightStatusCodes: Record<string, string> = {
  RV: 'Revenue',
  PS: 'Positioning',
  TF: 'Test Flight',
  TR: 'Training',
  FR: 'Ferry',
  MT: 'Maintenance',
}

export const irregularityCodes: Record<string, string> = {
  '00': 'No irregularity',
  '01': 'Return to ramp',
  '02': 'Return to departure',
  '03': 'Diversion',
}

/* ---------------- time helpers ---------------- */

const toMin = (hhmm: string) => {
  const d = hhmm.replace(':', '')
  if (!/^\d{4}$/.test(d)) return NaN
  return Number(d.slice(0, 2)) * 60 + Number(d.slice(2, 4))
}
const toHhmm = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}${String(min % 60).padStart(2, '0')}`

/** later − earlier, wrapping past midnight (subtractTimes). */
export function diffHhmm(earlier: string, later: string) {
  const a = toMin(earlier)
  const b = toMin(later)
  if (Number.isNaN(a) || Number.isNaN(b)) return ''
  return toHhmm((b - a + 1440) % 1440)
}

/** Arrival delay vs STA: ≤15 min counts as on time (subtractTimesArr). */
export function arrDelayHhmm(ata: string, sta: string) {
  let a = toMin(ata)
  const s = toMin(sta)
  if (Number.isNaN(a) || Number.isNaN(s)) return ''
  if (a - s > 240) a -= 1440
  const d = a - s
  return d <= 15 ? '0000' : toHhmm(d)
}

export const hhmmToColon = (v: string) =>
  /^\d{4}$/.test(v) ? `${v.slice(0, 2)}:${v.slice(2)}` : v
export const colonToHhmm = (v = '') => v.replace(':', '')
export const hhmmToHours = (v: string) => {
  const m = toMin(v)
  return Number.isNaN(m) ? undefined : Math.round((m / 60) * 100) / 100
}
