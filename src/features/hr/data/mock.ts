import { addDays, addMonths, format, startOfDay } from 'date-fns'
import { Faker, en } from '@faker-js/faker'
import { initialPartners } from '@/features/commercial/data/mock'
import {
  type AlertContact,
  type DocumentType,
  type EmployeeDocument,
  type HrdRule,
  type LegalDocument,
  type LegalRule,
  type Settlement,
  type Staff,
} from './schema'

/**
 * Faker stand-in for StaffList, Departments, MandatoryDocumentTypes,
 * MandatoryDocuments (HRD dept 7 + Legal), AgreementSettlements,
 * DepartmentDocumentNotificationPeriods, DepartmentAlertContacts and the
 * HRD_DOC_PIC NotificationContact. Seeded so reloads are stable.
 */
const f = new Faker({ locale: [en] })
f.seed(707)

const ISO = 'yyyy-MM-dd'
const today = startOfDay(new Date())
const iso = (d: Date) => format(d, ISO)

/** Departments table (HR scope). 7 = HRD. */
export const hrDepartments = [
  { id: 1, name: 'Flight Operations' },
  { id: 2, name: 'Commercial' },
  { id: 3, name: 'Finance' },
  { id: 4, name: 'Ground Operations' },
  { id: 5, name: 'Technics' },
  { id: 6, name: 'Information Technology' },
  { id: 7, name: 'Human Resources' },
  { id: 8, name: 'Legal' },
] as const

export const HRD_DEPT_ID = 7

export const hrDepartmentName = (id: number) =>
  hrDepartments.find((d) => d.id === id)?.name ?? '-'

/** Signed-in user (Session values). */
export const currentUser = {
  id: 7,
  loginId: 'demo.user',
  name: 'Demo User',
  /** Session("idDepartment") — 7 = HRD, so the HR page is available */
  departmentId: HRD_DEPT_ID,
  /** idRole listed in LegalDocuments.LegalRoleIds -> may manage legal docs */
  canManageLegal: true,
}

// ---------------------------------------------------------------- staff
const designations: Record<number, string[]> = {
  1: ['Captain', 'First Officer', 'Flight Dispatcher', 'Crew Scheduler'],
  2: ['Sales Executive', 'Commercial Manager', 'Account Officer'],
  3: ['Accountant', 'Finance Officer', 'Tax Officer'],
  4: ['Ramp Supervisor', 'Load Controller', 'Station Manager'],
  5: ['Licensed Engineer', 'Mechanic', 'Store Keeper'],
  6: ['System Analyst', 'Programmer', 'IT Support'],
  7: ['HR Officer', 'HR Manager', 'Payroll Officer'],
  8: ['Legal Counsel', 'Legal Officer'],
}

export const initialStaff: Staff[] = Array.from({ length: 64 }, (_, i) => {
  const first = f.person.firstName()
  const last = f.person.lastName()
  const departmentId = f.helpers.arrayElement(hrDepartments).id
  return {
    id: 100 + i,
    loginId: `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, ''),
    name: `${first} ${last}`,
    staffNbr: f.datatype.boolean(0.85) ? `MYI${f.string.numeric(5)}` : '',
    designation: f.helpers.arrayElement(designations[departmentId]),
    phone: f.datatype.boolean(0.9) ? `628${f.string.numeric(9)}` : '',
    email: f.datatype.boolean(0.8)
      ? `${first}.${last}@myindo.example`.toLowerCase()
      : '',
    departmentId,
    reportTo: null,
    hasPassword: true,
  }
})
// managers: some staff report to the first person of their department
for (const s of initialStaff) {
  const boss = initialStaff.find((x) => x.departmentId === s.departmentId)
  if (boss && boss.id !== s.id && f.datatype.boolean(0.6)) s.reportTo = boss.id
}

// ---------------------------------------------------------------- HRD docs
export const initialHrdTypes: DocumentType[] = [
  ['KTP', 'e-KTP (Identity Card)', null, 'Indonesian identity card'],
  ['SIM', 'Driving License (SIM)', 60, 'Required for drivers'],
  ['NPWP', 'Tax ID (NPWP)', null, ''],
  ['BPJS', 'BPJS Kesehatan', 12, 'Health insurance card'],
  ['PASS', 'Passport', 120, ''],
  ['MCU', 'Medical Check Up', 12, 'Annual medical check up'],
  ['CONTRACT', 'Employment Contract', 24, ''],
].map(([code, name, validity, description], i) => ({
  id: `hrd-type-${i + 1}`,
  code: code as string,
  name: name as string,
  description: description as string,
  isRequired: i < 3,
  validityMonths: validity as number | null,
  isActive: code !== 'PASS',
}))

let docSeq = 0
export const nextId = (prefix: string) => `${prefix}-${Date.now()}-${++docSeq}`

export const initialEmployeeDocs: EmployeeDocument[] = initialStaff.flatMap(
  (s) =>
    f.helpers.arrayElements(initialHrdTypes, { min: 0, max: 4 }).map((t) => {
      const issue = addDays(today, -f.number.int({ min: 30, max: 1500 }))
      const openEnded = t.code === 'KTP' || t.code === 'NPWP'
      // spread expiries so every bucket has rows
      const expiry = t.validityMonths
        ? addDays(today, f.number.int({ min: -90, max: 500 }))
        : null
      return {
        id: `hrd-doc-${++docSeq}`,
        staffId: s.id,
        typeId: t.id,
        name: t.name,
        number: f.string.numeric(f.helpers.arrayElement([10, 12, 16])),
        issueDate: iso(issue),
        expiryDate: openEnded || !expiry ? '' : iso(expiry),
        openEnded,
        isActive: f.datatype.boolean(0.95),
        remarks: f.datatype.boolean(0.15) ? 'Copy on file' : '',
      }
    })
)

// a renewal: an expired doc + an active one of the same type -> superseded
{
  const s = initialStaff[0]
  const t = initialHrdTypes[1]
  initialEmployeeDocs.push(
    {
      id: `hrd-doc-${++docSeq}`,
      staffId: s.id,
      typeId: t.id,
      name: t.name,
      number: '880011223344',
      issueDate: iso(addMonths(today, -62)),
      expiryDate: iso(addDays(today, -20)),
      openEnded: false,
      isActive: true,
      remarks: 'Old license',
    },
    {
      id: `hrd-doc-${++docSeq}`,
      staffId: s.id,
      typeId: t.id,
      name: t.name,
      number: '880011229999',
      issueDate: iso(addDays(today, -15)),
      expiryDate: iso(addMonths(today, 60)),
      openEnded: false,
      isActive: true,
      remarks: 'Renewed',
    }
  )
}

export const initialHrdRules: HrdRule[] = [
  { id: 'hrd-rule-1', timing: 0, daysOffset: 30, recipient: 0, isActive: true },
  { id: 'hrd-rule-2', timing: 0, daysOffset: 7, recipient: 0, isActive: true },
  { id: 'hrd-rule-3', timing: 1, daysOffset: 1, recipient: 1, isActive: true },
]

export const initialPicNumbers = '628111222333'

// ---------------------------------------------------------------- legal
/** Legal reuses the Commercial partners (CustomerCompanies) and departments. */
export const legalParties = initialPartners

export const initialLegalTypes: DocumentType[] = [
  ['AGA', 'Agency Agreement'],
  ['GHA', 'Ground Handling Agreement'],
  ['IA', 'Interline Agreement'],
  ['NDA', 'Non Disclosure Agreement'],
  ['SLA', 'Service Level Agreement'],
  ['LEASE', 'Lease Agreement'],
].map(([code, name], i) => ({
  id: `legal-type-${i + 1}`,
  code,
  name,
  description: '',
  isRequired: false,
  validityMonths: null,
  isActive: code !== 'LEASE',
}))

export const initialSettlements: Settlement[] = [
  { id: 'stl-1', name: 'Monthly Invoice', isActive: true },
  { id: 'stl-2', name: 'Deposit', isActive: true },
  { id: 'stl-3', name: 'Bank Guarantee', isActive: true },
  { id: 'stl-4', name: 'Cash Before Delivery', isActive: false },
]

export const initialLegalDocs: LegalDocument[] = Array.from(
  { length: 46 },
  () => {
    const party = f.helpers.arrayElement(legalParties)
    const type = f.helpers.arrayElement(initialLegalTypes.slice(0, 5))
    const effective = addDays(today, -f.number.int({ min: 30, max: 900 }))
    const openEnded = f.datatype.boolean(0.15)
    const rand = addDays(today, f.number.int({ min: -120, max: 600 }))
    // expiry never before the effective date
    const expiry = rand > effective ? rand : addDays(effective, 365)
    const hasFile = f.datatype.boolean(0.75)
    return {
      id: `legal-doc-${++docSeq}`,
      departmentId: party.departmentId,
      typeId: type.id,
      partyId: party.id,
      number: `${type.code}/${f.string.numeric(3)}/MYI/${format(effective, 'yyyy')}`,
      settlementId: f.datatype.boolean(0.6)
        ? f.helpers.arrayElement(initialSettlements.slice(0, 3)).id
        : null,
      effectiveDate: iso(effective),
      expiryDate: openEnded ? '' : iso(expiry),
      openEnded,
      remarks: f.datatype.boolean(0.25)
        ? f.lorem.sentence({ min: 3, max: 7 })
        : '',
      isActive: f.datatype.boolean(0.92),
      fileName: hasFile ? `${type.code}_${party.bookingName}.pdf` : '',
      fileSize: hasFile ? f.number.int({ min: 80_000, max: 4_000_000 }) : 0,
    }
  }
)

export const initialLegalRules: LegalRule[] = [
  {
    id: 'lr-1',
    departmentId: 1,
    timing: 0,
    daysOffset: 60,
    recipientMask: 3,
    isActive: true,
  },
  {
    id: 'lr-2',
    departmentId: 1,
    timing: 0,
    daysOffset: 14,
    recipientMask: 7,
    isActive: true,
  },
  {
    id: 'lr-3',
    departmentId: 2,
    timing: 1,
    daysOffset: 1,
    recipientMask: 1,
    isActive: true,
  },
]

export const initialAlertContacts: AlertContact[] = [
  { id: 'ac-1', departmentId: 1, email: 'commercial@myindo.example' },
  { id: 'ac-2', departmentId: 3, email: 'legal@myindo.example' },
]
