import type { AssistantAccess } from '../_shared/people-admin'

const companyAssistantWords = {
  en: {
    title: 'For the company',
    owner: 'Owner only',
    on: (company: string) => `AI assistants on for ${company}`,
    onDetail: 'If you turn it off, the connected assistants stop working for everyone',
    onConfirm: (company: string, on: boolean) => (on ? `Turn the AI assistants on for everyone at ${company}` : `Turn the AI assistants off for everyone at ${company}: the connected ones stop at once`),
    most: 'Most access',
    mostConfirm: (access: string) => `Let every AI assistant go as far as: ${access}`,
    accesses: { 'read-and-propose': 'Read and propose', 'read-only': 'Read only' } satisfies Record<AssistantAccess, string>,
    note: 'The assistants never see health data and can’t change roles or permissions.',
  },
  it: {
    title: 'Per l’azienda',
    owner: 'Solo il titolare',
    on: (company: string) => `Assistenti AI attivi per ${company}`,
    onDetail: 'Se lo spegni, gli assistenti collegati smettono di funzionare per tutti',
    onConfirm: (company: string, on: boolean) => (on ? `Accendere gli assistenti AI per tutti in ${company}` : `Spegnere gli assistenti AI per tutti in ${company}: quelli collegati si fermano subito`),
    most: 'Accesso massimo',
    mostConfirm: (access: string) => `Lasciare che ogni assistente AI arrivi fino a: ${access}`,
    accesses: { 'read-and-propose': 'Lettura e proposte', 'read-only': 'Sola lettura' } satisfies Record<AssistantAccess, string>,
    note: 'Gli assistenti non vedono mai dati sanitari e non possono cambiare ruoli o permessi.',
  },
}

export { companyAssistantWords }
