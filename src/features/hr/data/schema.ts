/** StaffList (HR scope: company 2, not deleted). */
export type Staff = {
  id: number
  loginId: string
  name: string
  /** NIK */
  staffNbr: string
  designation: string
  phone: string
  email: string
  departmentId: number
  reportTo: number | null
  /** Pwd is only kept to know it was set (never shown). */
  hasPassword: boolean
}

/** MandatoryDocumentTypes (DepartmentCode = 7 for HRD, Legal dept for Legal). */
export type DocumentType = {
  id: string
  code: string
  name: string
  description: string
  isRequired: boolean
  /** blank = not applicable */
  validityMonths: number | null
  isActive: boolean
}

/** MandatoryDocuments of HRD (one employee each). */
export type EmployeeDocument = {
  id: string
  staffId: number
  typeId: string
  /** Description; defaults to the type name */
  name: string
  number: string
  /** yyyy-MM-dd or '' */
  issueDate: string
  expiryDate: string
  openEnded: boolean
  isActive: boolean
  remarks: string
}

/** DepartmentDocumentNotificationPeriods (HRD flavour). */
export type HrdRule = {
  id: string
  /** 0 before expiry, 1 after expiry */
  timing: 0 | 1
  daysOffset: number
  /** 0 Admin and Employee, 1 Admin only, 2 Employee only */
  recipient: 0 | 1 | 2
  isActive: boolean
}

/** AgreementSettlements */
export type Settlement = { id: string; name: string; isActive: boolean }

/** MandatoryDocuments of Legal (IdSL NULL, linked to a partner). */
export type LegalDocument = {
  id: string
  departmentId: number
  typeId: string
  partyId: number
  number: string
  settlementId: string | null
  /** yyyy-MM-dd */
  effectiveDate: string
  /** '' when "until terminated" */
  expiryDate: string
  openEnded: boolean
  remarks: string
  isActive: boolean
  fileName: string
  fileSize: number
}

/** Legal notification rule; recipients is a bit mask: 1 Legal, 2 Department, 4 Partner. */
export type LegalRule = {
  id: string
  departmentId: number
  timing: 0 | 1
  daysOffset: number
  recipientMask: number
  isActive: boolean
}

/** DepartmentAlertContacts */
export type AlertContact = { id: string; departmentId: number; email: string }
