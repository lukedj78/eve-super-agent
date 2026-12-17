'use client'

// The language a block speaks: English or Italian. An app that knows its language says it with
// BlockLangProvider (the server renders in it, so the first paint is right); without one, a block follows
// the page's <html lang> once it runs, and English before that.
import { createContext, createElement, use, useSyncExternalStore, type ReactNode } from 'react'

type BlockLang = 'en' | 'it'

const LangContext = createContext<BlockLang | null>(null)

/** "it", "it-IT" → "it"; anything else → "en". */
const langOf = (value?: string | null): BlockLang => (value?.toLowerCase().startsWith('it') ? 'it' : 'en')

const unchanging = () => () => {}

function BlockLangProvider({ lang, children }: { lang: string; children: ReactNode }) {
  return createElement(LangContext, { value: langOf(lang) }, children)
}

function useBlockLang(): BlockLang {
  const given = use(LangContext)
  const page = useSyncExternalStore(
    unchanging,
    () => document.documentElement.lang,
    () => '',
  )
  return given ?? langOf(page)
}

// How an app lets a block change the language: the site switches /en ↔ /it; an app that installs a template passes
// its own. Without one, nothing offers the choice.
const SwitchContext = createContext<((lang: BlockLang) => void) | null>(null)

function BlockLangSwitch({ onChange, children }: { onChange: (lang: BlockLang) => void; children: ReactNode }) {
  return createElement(SwitchContext, { value: onChange }, children)
}

/** The app's way to change the language, or null when it gave none. */
function useBlockLangSwitch() {
  return use(SwitchContext)
}

export { BlockLangProvider, BlockLangSwitch, langOf, useBlockLang, useBlockLangSwitch }
export type { BlockLang }
