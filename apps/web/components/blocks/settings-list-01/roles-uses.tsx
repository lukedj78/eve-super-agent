'use client'

// A use of the settings list for a role's permissions field by field (artboard R8, admin-roles-01): each field's
// visibility for the department heads, a badge in its own select (Visible, Protected, Hidden, Never). On a phone the
// same fields read only, under the role's name. The fields come from the API (people-admin.ts).
import { useState } from 'react'
import { Button } from '@eve-super-agent/ui/components/button'
import { Icon } from '@eve-super-agent/ui/components/icon'
import { useBlockLang } from '../_shared/block-lang'
import type { FieldAccess } from '../_shared/people-admin'
import { usePeopleAnswer } from '../_shared/people-context'
import type { CompanyId } from '../_shared/people-data'
import { useNarrow } from '../_shared/use-narrow'
import { fieldWords } from './roles-words'
import { SettingsList, type SettingRow } from './settings-list'

const tones = { visible: 'success', protected: 'warning', hidden: 'danger', never: 'danger' } as const
const accesses: FieldAccess[] = ['visible', 'protected', 'hidden', 'never']

function FieldPermissions({ companyId = 'lumen', role, onLog }: { companyId?: CompanyId; role: string; onLog: () => void }) {
  const lang = useBlockLang()
  const words = fieldWords[lang]
  const narrow = useNarrow()
  const settings = usePeopleAnswer(`admin-fields|${companyId}`, (api) => api.getAdminSettings(companyId))
  const [changed, setChanged] = useState<Record<string, FieldAccess>>({})
  const options = accesses.map((access) => ({ value: access, label: words.access[access], tone: tones[access] }))
  const rows: SettingRow[] | undefined = settings?.fields.map((field) => {
    const access = changed[field.id] ?? field.access
    return {
      id: field.id,
      label: field.field[lang],
      description: field.detail[lang],
      control: narrow
        ? { type: 'fixed', label: words.access[access], tone: tones[access] }
        : { type: 'select', value: access, options, onChange: (next) => setChanged((was) => ({ ...was, [field.id]: next as FieldAccess })) },
    }
  })
  if (narrow)
    return (
      <div className="grid gap-3">
        <SettingsList title={role} description={words.phoneDescription} rows={rows} loadingRows={5} density="tight" />
        <p className="m-0 text-caption text-muted-foreground">{words.logPhone}</p>
      </div>
    )
  return (
    <SettingsList
      title={words.title}
      description={words.description}
      rows={rows}
      loadingRows={5}
      density="tight"
      footer={
        <span className="flex flex-wrap items-center gap-2">
          <Icon name="file-text" />
          {words.log} ·
          <Button variant="link" size="xs" aria-label={words.openLogName} onClick={onLog}>
            {words.openLog}
          </Button>
        </span>
      }
    />
  )
}

export { FieldPermissions }
