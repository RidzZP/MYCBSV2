import { useRef, useState } from 'react'
import { Paperclip, Upload, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { FormRow } from '@/features/hr/components/shared'
import { fmtSize } from '@/features/hr/lib'
import {
  type AnnFile,
  type Announcement,
  FILE_EXTENSIONS,
  MAX_DESCRIPTION,
  MAX_FILE_MB,
  MAX_FILES,
  newId,
  type RecipientGroup,
} from '../data'

export type BroadcastValues = {
  groupId: string
  description: string
  files: AnnFile[]
}

/** New / edit / revise a broadcast (annModal). */
export function BroadcastDialog({
  open,
  onOpenChange,
  announcement,
  groups,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  announcement: Announcement | null
  groups: RecipientGroup[]
  /** submit = "Save & Submit"; returns an error message or null */
  onSave: (values: BroadcastValues, submit: boolean) => string | null
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-2xl'>
        {open && (
          <Form
            announcement={announcement}
            groups={groups}
            onSave={onSave}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function Form({
  announcement,
  groups,
  onSave,
  onCancel,
}: {
  announcement: Announcement | null
  groups: RecipientGroup[]
  onSave: (values: BroadcastValues, submit: boolean) => string | null
  onCancel: () => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [groupId, setGroupId] = useState(announcement?.groupId ?? '')
  const [description, setDescription] = useState(
    announcement?.description ?? ''
  )
  const [files, setFiles] = useState<AnnFile[]>(announcement?.files ?? [])
  const [errors, setErrors] = useState<Record<string, string>>({})

  const addFiles = (list: FileList | null) => {
    if (!list) return
    const next = [...files]
    for (const file of Array.from(list)) {
      const ext = (file.name.split('.').pop() ?? '').toLowerCase()
      let err = ''
      if (next.length >= MAX_FILES)
        err = `A maximum of ${MAX_FILES} files per announcement is allowed.`
      else if (!FILE_EXTENSIONS.includes(ext))
        err = `${file.name}: only PDF, JPG and PNG files are allowed.`
      else if (file.size === 0) err = `${file.name}: the file is empty.`
      else if (file.size > MAX_FILE_MB * 1_048_576)
        err = `${file.name}: the file is larger than ${MAX_FILE_MB} MB.`
      if (err) {
        setErrors((e) => ({ ...e, files: err }))
        break
      }
      next.push({ id: newId('file'), name: file.name, size: file.size })
      setErrors((e) => ({ ...e, files: '' }))
    }
    setFiles(next)
  }

  const save = (submit: boolean) => {
    const errs: Record<string, string> = {}
    if (!groupId) errs.groupId = 'Select a recipient group.'
    if (!description.trim()) errs.description = 'Description is required.'
    else if (description.trim().length > MAX_DESCRIPTION)
      errs.description = `Description must be ${MAX_DESCRIPTION} characters or fewer.`
    if (submit && !files.length)
      errs.files = 'Upload at least one file before submitting.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    const err = onSave(
      { groupId, description: description.trim(), files },
      submit
    )
    if (err) setErrors({ form: err })
  }

  const isRevise = announcement?.status === 'Rejected'

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {announcement
            ? isRevise
              ? 'Revise Broadcast'
              : 'Edit Broadcast'
            : 'New Broadcast'}
        </DialogTitle>
        <DialogDescription>
          The recipient group receives a WhatsApp message with a personal
          download link after the broadcast is approved.
        </DialogDescription>
      </DialogHeader>
      <div className='grid gap-4 py-2'>
        <FormRow
          label='Recipient group'
          htmlFor='ann-group'
          required
          error={errors.groupId}
        >
          <Select value={groupId} onValueChange={setGroupId}>
            <SelectTrigger id='ann-group' className='w-full'>
              <SelectValue placeholder='-- select a group --' />
            </SelectTrigger>
            <SelectContent>
              {groups.map((g) => (
                <SelectItem key={g.id} value={g.id}>
                  {g.name} ({g.memberIds.length} people)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>
        <FormRow
          label='Description'
          htmlFor='ann-desc'
          required
          error={errors.description}
        >
          <Textarea
            id='ann-desc'
            rows={5}
            maxLength={MAX_DESCRIPTION}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <span className='text-end text-xs text-muted-foreground'>
            {description.length}/{MAX_DESCRIPTION}
          </span>
        </FormRow>
        <FormRow
          label={`Files (PDF, JPG, PNG — max ${MAX_FILE_MB} MB per file, max ${MAX_FILES} files)`}
          error={errors.files}
        >
          <input
            ref={fileRef}
            type='file'
            multiple
            hidden
            data-testid='ann-file'
            accept={FILE_EXTENSIONS.map((e) => `.${e}`).join(',')}
            onChange={(e) => {
              addFiles(e.target.files)
              e.target.value = ''
            }}
          />
          <div className='flex flex-col gap-1'>
            {files.map((file) => (
              <div key={file.id} className='flex items-center gap-2 text-sm'>
                <Paperclip className='size-3.5 text-muted-foreground' />
                {file.name}
                <span className='text-muted-foreground'>
                  {fmtSize(file.size)}
                </span>
                <Button
                  type='button'
                  size='icon'
                  variant='ghost'
                  className='size-6 text-destructive'
                  aria-label={`Remove ${file.name}`}
                  onClick={() =>
                    setFiles((fs) => fs.filter((x) => x.id !== file.id))
                  }
                >
                  <X />
                </Button>
              </div>
            ))}
            <Button
              type='button'
              variant='success'
              size='sm'
              className='w-fit'
              disabled={files.length >= MAX_FILES}
              onClick={() => fileRef.current?.click()}
            >
              <Upload /> Add Files
            </Button>
          </div>
        </FormRow>
        {errors.form && (
          <p className='text-sm text-destructive'>{errors.form}</p>
        )}
      </div>
      <DialogFooter>
        <Button type='button' variant='outline' onClick={onCancel}>
          Cancel
        </Button>
        <Button type='button' variant='success' onClick={() => save(false)}>
          Save Draft
        </Button>
        <Button variant='success' type='button' onClick={() => save(true)}>
          Save &amp; Submit
        </Button>
      </DialogFooter>
    </>
  )
}
