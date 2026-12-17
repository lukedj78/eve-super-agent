const blockCategories = [
  'login',
  'signup',
  'account',
  'dashboard',
  'settings',
  'app',
  'planning',
  'commerce',
  'sections',
  'sidebar',
  'chat',
  'agents',
  'travel',
  // People, the HR suite: its blocks grouped by shape, not by HR domain (.workflow/block-patterns.md, groups BA–BF).
  'shell',
  'lists',
  'tables',
  'forms',
  'figures',
  'website',
] as const

/** How the blocks page groups the categories, as shadcnstudio's index does. */
const blockFamilies = [
  { id: 'access', categories: ['login', 'signup', 'account'] },
  { id: 'application', categories: ['dashboard', 'settings', 'app', 'planning', 'sidebar', 'chat', 'agents'] },
  { id: 'commerce', categories: ['commerce'] },
  { id: 'site', categories: ['sections'] },
  { id: 'travel', categories: ['travel'] },
  { id: 'people', categories: ['shell', 'lists', 'tables', 'forms', 'figures', 'website'] },
] as const satisfies { id: string; categories: (typeof blockCategories)[number][] }[]

type BlockCategory = (typeof blockCategories)[number]

type BlockMeta = {
  /** shadcn's name for it, like "login-03": the URL, the registry item and the folder. */
  id: string
  title: string
  description: string
  category: BlockCategory
  /** How tall its preview is on the blocks page, in pixels. */
  height?: number
  /** The day it joined the library ("2026-11-18"): the blocks page marks the recent ones as new. */
  added?: string
  /** The component variants it grew from, which moved here ("dialog-10"): the variants maps point to it. */
  from?: string[]
}

/** A request to try on the blocks page: steps an agent runs on the block's components, found by name. */
type BlockAgentExample = {
  /** Names the request in the messages (`AgentRequests.<block, page or template>.<id>`), so the site can say it in its language. */
  id?: string
  title: string
  /** The steps on the page in English (the labels an agent finds by name). */
  steps: { ref: string; action: string; args?: unknown[] }[]
  /** The same steps for a page in another language, whose labels differ (`{ it: […] }`); `steps` where absent. */
  stepsByLocale?: Partial<Record<string, { ref: string; action: string; args?: unknown[] }[]>>
}

export { blockCategories, blockFamilies }
export type { BlockAgentExample, BlockCategory, BlockMeta }
