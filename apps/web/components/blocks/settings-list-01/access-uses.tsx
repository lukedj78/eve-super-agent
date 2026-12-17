'use client'

// Two uses of the settings list for access to People: the invitations' rules (artboard R8i, admin-invite-settings-01)
// and the second factor (artboard R11, admin-mfa-01), its methods and how many people have it on. The rules come from
// the API (people-admin.ts); a reminder to the people still missing is the person's to confirm.
import { useState } from 'react'
import { Badge } from '@eve-super-agent/ui/components/badge'
import { Button } from '@eve-super-agent/ui/components/button'
import { Icon } from '@eve-super-agent/ui/components/icon'
import { Item, ItemActions, ItemContent, ItemMedia, ItemTitle } from '@eve-super-agent/ui/components/item'
import { Meter, MeterIndicator, MeterTrack } from '@eve-super-agent/ui/components/meter'
import { useBlockLang } from '../_shared/block-lang'
import { usePeopleAnswer } from '../_shared/people-context'
import type { CompanyId } from '../_shared/people-data'
import { peopleWords } from '../_shared/people-words'
import { useNarrow } from '../_shared/use-narrow'
import { accessRuleWords } from './access-words'
import { SettingsList } from './settings-list'

function InvitationRules({ companyId = 'lumen' }: { companyId?: CompanyId }) {
  const lang = useBlockLang()
  const words = accessRuleWords[lang].invites
  const settings = usePeopleAnswer(`admin-invite-rules|${companyId}`, (api) => api.getAdminSettings(companyId))
  const [rules, setRules] = useState<{ reminder?: boolean; newHires?: boolean }>({})
  const rule = settings?.invitationRules
  return (
    <SettingsList
      title={words.title}
      loadingRows={2}
      density="compact"
      rows={
        rule && [
          { id: 'reminder', label: words.reminder, description: words.reminderDetail, control: { type: 'switch', checked: rules.reminder ?? rule.reminder, onChange: (checked) => setRules((was) => ({ ...was, reminder: checked })) } },
          {
            id: 'new-hires',
            label: words.newHires,
            description: words.newHiresDetail(peopleWords[lang].agent.setup.name),
            control: { type: 'switch', checked: rules.newHires ?? rule.newHires, onChange: (checked) => setRules((was) => ({ ...was, newHires: checked })) },
          },
        ]
      }
    />
  )
}

/** The second factor: required or not, its two methods, how many people have it on, and a reminder to those missing. */
function SecondFactor({ companyId = 'lumen', onRemind }: { companyId?: CompanyId; onRemind: (count: number) => void }) {
  const lang = useBlockLang()
  const words = accessRuleWords[lang].mfa
  const narrow = useNarrow()
  const settings = usePeopleAnswer(`admin-mfa|${companyId}`, (api) => api.getAdminSettings(companyId))
  const [required, setRequired] = useState<boolean>()
  const mfa = settings?.mfa
  const missing = mfa ? mfa.total - mfa.active : 0
  const remind = mfa && (
    <Button variant="outline" aria-label={words.remindName} data-agent-confirm={words.remindConfirm(missing)} onClick={() => onRemind(missing)} className={narrow ? 'w-full' : undefined}>
      {words.remind}
    </Button>
  )
  return (
    <SettingsList
      title={words.title}
      description={!narrow && words.description}
      action={mfa && <Badge variant="warning">{words.toActivate(missing)}</Badge>}
      loadingRows={1}
      density="compact"
      rows={
        mfa && [
          {
            id: 'required',
            label: words.required,
            description: narrow ? words.methods : words.requiredDetail,
            // Turning it off opens the most sensitive data to a password alone: the person confirms it.
            control: { type: 'switch', checked: required ?? mfa.required, confirm: words.requiredConfirm, onChange: setRequired },
          },
        ]
      }
      after={
        mfa && (
          <>
            {!narrow && (
              <div className="grid gap-3 md:grid-cols-2">
                {(
                  [
                    ['smartphone', words.app],
                    ['shield-check', words.key],
                  ] as const
                ).map(([icon, name]) => (
                  <Item key={name} variant="muted" size="sm">
                    <ItemMedia>
                      <Icon name={icon} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{name}</ItemTitle>
                    </ItemContent>
                    <ItemActions>
                      <Badge variant="success">{words.active}</Badge>
                    </ItemActions>
                  </Item>
                ))}
              </div>
            )}
            <div className="grid gap-2">
              <span className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm">{words.people(mfa.active, mfa.total)}</span>
                <span className="text-caption text-muted-foreground">{words.due(missing, mfa.deadline)}</span>
              </span>
              <Meter value={(mfa.active / mfa.total) * 100} aria-label={words.gauge}>
                <MeterTrack>
                  <MeterIndicator />
                </MeterTrack>
              </Meter>
            </div>
            {narrow && remind}
          </>
        )
      }
      footer={
        mfa &&
        !narrow && (
          <span className="flex flex-wrap items-center justify-between gap-3">
            {words.note(mfa.deadline, mfa.reminder)}
            {remind}
          </span>
        )
      }
    />
  )
}

export { InvitationRules, SecondFactor }
