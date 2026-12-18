"use client"

import type { ComponentProps } from "react"

import { usePathname, useRouter } from "@/i18n/navigation"
import {
  loadAccess,
  newFolder,
  reindexAll,
  reindexDocument,
  removeDocument,
  restoreVersion,
  saveAccess,
  saveKnowledgeSettings,
  uploadDocument,
  uploadVersion,
} from "@/lib/knowledge/actions"

import {
  completePages,
  decide,
  findLinks,
  linkMention,
  newPage,
  publishWikiPage,
  removeWikiPage,
  restoreWikiVersion,
  savePage,
} from "@/lib/knowledge/wiki-actions"

import type { AccessSubject } from "./n4-access"
import { WikiIndexView } from "./n7-wiki"
import { WikiEditorView, type EditablePage } from "./n8-editor"
import { WikiPageView } from "./n11-page"
import { wikiHref } from "./wiki-parts"
import { DocumentsView, documentsHref } from "./n1-documents"
import { DocumentView } from "./n3-document"
import { IndexingView } from "./n5-indexing"
import { AskView } from "./n6-ask"
import { KnowledgeSettingsView } from "./n9-settings"

// The knowledge pages' views with their writes (server actions that read the session again) and their filters kept in
// the address. The views themselves take plain props, so the boards draw them with sample data.

const target = (subject: AccessSubject) =>
  subject.kind === "folder"
    ? { folderId: subject.id }
    : subject.kind === "document"
      ? { documentId: subject.id }
      : { pageId: subject.id }

const access = {
  onLoadAccess: (subject: AccessSubject) => loadAccess(target(subject)),
  onSaveAccess: (
    subject: AccessSubject,
    visibility: "workspace" | "restricted",
    people: string[]
  ) => saveAccess(target(subject), visibility, people),
}

type Data<P> = { [K in keyof P as K extends `on${string}` ? never : K]: P[K] }

export function DocumentsScreen(
  props: Data<ComponentProps<typeof DocumentsView>>
) {
  const router = useRouter()
  return (
    <DocumentsView
      {...props}
      {...access}
      onFilterChange={(filter) => router.replace(documentsHref(filter))}
      onUpload={uploadDocument}
      onNewFolder={newFolder}
      onDelete={removeDocument}
    />
  )
}

export function DocumentScreen(
  props: Data<ComponentProps<typeof DocumentView>>
) {
  const router = useRouter()
  return (
    <DocumentView
      {...props}
      {...access}
      onReindex={reindexDocument}
      onRestore={restoreVersion}
      onNewVersion={uploadVersion}
      onDelete={async (id) => {
        const result = await removeDocument(id)
        if (result.ok) router.replace("/knowledge/documents")
        return result
      }}
    />
  )
}

export function IndexingScreen(
  props: Data<ComponentProps<typeof IndexingView>>
) {
  return (
    <IndexingView
      {...props}
      onReindex={reindexDocument}
      onReindexAll={reindexAll}
    />
  )
}

export function AskScreen(props: Data<ComponentProps<typeof AskView>>) {
  const router = useRouter()
  const pathname = usePathname()
  return (
    <AskView
      {...props}
      onAsk={(question) =>
        router.push(`${pathname}?q=${encodeURIComponent(question)}`)
      }
    />
  )
}

export function KnowledgeSettingsScreen(
  props: Data<ComponentProps<typeof KnowledgeSettingsView>>
) {
  return (
    <KnowledgeSettingsView
      {...props}
      onSave={(settings) =>
        saveKnowledgeSettings({
          ...settings,
          sources: [...settings.sources],
        } as Parameters<typeof saveKnowledgeSettings>[0])
      }
    />
  )
}

export function WikiIndexScreen(
  props: Data<ComponentProps<typeof WikiIndexView>>
) {
  return <WikiIndexView {...props} onDecide={decide} />
}

export function WikiPageScreen(
  props: Data<ComponentProps<typeof WikiPageView>>
) {
  return (
    <WikiPageView
      {...props}
      {...access}
      onPublish={publishWikiPage}
      onRestore={restoreWikiVersion}
      onDelete={removeWikiPage}
      onLinkMention={linkMention}
      onFindLinks={findLinks}
      onDecide={decide}
    />
  )
}

export function WikiEditorScreen(
  props: Data<ComponentProps<typeof WikiEditorView>>
) {
  const router = useRouter()
  const page: EditablePage | null = props.page
  return (
    <WikiEditorView
      {...props}
      onSave={(draft) => (page ? savePage(page.id, draft) : newPage(draft))}
      onDecide={decide}
      onComplete={completePages}
      onSaved={(slug) => router.push(wikiHref(slug))}
    />
  )
}
