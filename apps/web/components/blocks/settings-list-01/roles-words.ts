import type { FieldAccess } from '../_shared/people-admin'

const fieldWords = {
  en: {
    title: 'Permissions by field',
    description: 'They hold for people and for the agents working for them',
    phoneDescription: 'Permissions by field',
    access: { visible: 'Visible', protected: 'Protected', hidden: 'Hidden', never: 'Never' } satisfies Record<FieldAccess, string>,
    field: (field: string, role: string) => `${field} for ${role}`,
    log: 'Every time a salary is opened it goes in the access log',
    logPhone: 'Every time a salary is opened it goes in the access log.',
    openLog: 'Open the log',
    openLogName: 'Open the log of the accesses',
  },
  it: {
    title: 'Permessi per campo',
    description: 'Valgono per le persone e per gli agenti che lavorano per loro',
    phoneDescription: 'Permessi per campo',
    access: { visible: 'Visibile', protected: 'Protetto', hidden: 'Nascosto', never: 'Mai' } satisfies Record<FieldAccess, string>,
    field: (field: string, role: string) => `${field} per ${role}`,
    log: 'Ogni apertura di uno stipendio finisce nel registro accessi',
    logPhone: 'Ogni apertura di uno stipendio finisce nel registro accessi.',
    openLog: 'Apri il registro',
    openLogName: 'Apri il registro degli accessi',
  },
}

export { fieldWords }
