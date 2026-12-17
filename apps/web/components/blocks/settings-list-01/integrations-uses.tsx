'use client'

// A use of the settings list for the company's AI assistants (artboard R10, admin-ai-assistants-01): on or off for
// everyone, and the most an assistant may do. Only the owner changes them, and an agent never does on its own: both
// ask the person. The setting comes from the API (people-admin.ts).
import { useState } from 'react'
import { Badge } from '@eve-super-agent/ui/components/badge'
import { Icon } from '@eve-super-agent/ui/components/icon'
import { useBlockLang } from '../_shared/block-lang'
import type { AssistantAccess } from '../_shared/people-admin'
import { usePeopleAnswer } from '../_shared/people-context'
import type { CompanyId } from '../_shared/people-data'
import { companyAssistantWords } from './integrations-words'
import { SettingsList } from './settings-list'

function CompanyAssistants({ companyId = 'lumen' }: { companyId?: CompanyId }) {
  const lang = useBlockLang()
  const words = companyAssistantWords[lang]
  const data = usePeopleAnswer(`admin-assistants-company|${companyId}`, async (api) => {
    const [settings, company] = await Promise.all([api.getAdminSettings(companyId), api.getCompany(companyId)])
    return settings && { on: settings.assistantsOn, most: settings.assistantsMax, company: company.name }
  })
  const [on, setOn] = useState<boolean>()
  const [most, setMost] = useState<AssistantAccess>()
  const now = { on: on ?? data?.on ?? false, most: most ?? data?.most ?? 'read-only' }
  return (
    <SettingsList
      title={words.title}
      action={<Badge variant="secondary">{words.owner}</Badge>}
      loadingRows={2}
      density="compact"
      rows={
        data && [
          { id: 'on', label: words.on(data.company), description: words.onDetail, control: { type: 'switch', checked: now.on, confirm: words.onConfirm(data.company, !now.on), onChange: setOn } },
          {
            id: 'most',
            label: words.most,
            control: {
              type: 'select',
              value: now.most,
              options: (['read-and-propose', 'read-only'] as const).map((access) => ({ value: access, label: words.accesses[access] })),
              confirm: words.mostConfirm(words.accesses['read-and-propose']),
              onChange: (next) => setMost(next as AssistantAccess),
            },
          },
        ]
      }
      footer={
        <span className="flex items-center gap-2">
          <Icon name="shield-check" />
          {words.note}
        </span>
      }
    />
  )
}

export { CompanyAssistants }
