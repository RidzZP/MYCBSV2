import { create } from 'zustand'
import {
  initialAlertContacts,
  initialEmployeeDocs,
  initialHrdRules,
  initialHrdTypes,
  initialLegalDocs,
  initialLegalRules,
  initialLegalTypes,
  initialPicNumbers,
  initialSettlements,
  initialStaff,
} from './mock'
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

/** In-memory stand-in for the HR / Legal tables (shared with Library). */
export type HrState = {
  staff: Staff[]
  hrdTypes: DocumentType[]
  employeeDocs: EmployeeDocument[]
  hrdRules: HrdRule[]
  picNumbers: string
  legalTypes: DocumentType[]
  settlements: Settlement[]
  legalDocs: LegalDocument[]
  legalRules: LegalRule[]
  alertContacts: AlertContact[]
}

type HrStore = HrState & {
  update: (fn: (state: HrState) => Partial<HrState>) => void
}

export const useHrStore = create<HrStore>()((set) => ({
  staff: initialStaff,
  hrdTypes: initialHrdTypes,
  employeeDocs: initialEmployeeDocs,
  hrdRules: initialHrdRules,
  picNumbers: initialPicNumbers,
  legalTypes: initialLegalTypes,
  settlements: initialSettlements,
  legalDocs: initialLegalDocs,
  legalRules: initialLegalRules,
  alertContacts: initialAlertContacts,
  update: (fn) => set((state) => fn(state)),
}))
