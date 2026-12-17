import type { BlockLang } from '../_shared/block-lang'

const hiringLevelWords = {
  en: {
    title: 'CCNL and level',
    description: (name: string, code: string) => `${name} · CNEL code ${code} · minimums in force from 1/6/2026`,
    phoneDescription: (name: string, code: string) => `${name} · CNEL ${code} · from 1/6/2026`,
    proposed: 'Proposed',
    short: { D2: 'machines', C1: 'qualified', C2: 'specialised', C3: 'CNC operator', B1: 'technician' } as Record<string, string>,
    reason: (minimum: string, months: number) => `Same duties as Marco Gotti and Luca Pesenti; programs the machines alone. Monthly minimum for ${months} payments ${minimum}: the pay can’t go under the CCNL’s minimum.`,
  },
  it: {
    title: 'CCNL e livello',
    description: (name: string, code: string) => `${name} · codice CNEL ${code} · minimi in vigore dal 1/6/2026`,
    phoneDescription: (name: string, code: string) => `${name} · CNEL ${code} · dal 1/6/2026`,
    proposed: 'Proposto',
    short: { D2: 'macchine', C1: 'qualificato', C2: 'specializzato', C3: 'CNC autonoma', B1: 'tecnico' } as Record<string, string>,
    reason: (minimum: string, months: number) => `Stessa mansione di Marco Gotti e Luca Pesenti; programma da sola le macchine. Minimo mensile ${minimum} per ${months} mensilità: la retribuzione non può stare sotto il minimo del CCNL.`,
  },
} satisfies Record<BlockLang, unknown>

export { hiringLevelWords }
