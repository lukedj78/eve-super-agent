"use client"

import { useTranslations } from "next-intl"
import { useState, useTransition } from "react"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eve-super-agent/ui/components/dialog"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import {
  FileInput,
  FileInputDropzone,
  FileInputList,
  FileInputTrigger,
} from "@eve-super-agent/ui/components/file-input"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eve-super-agent/ui/components/tabs"
import { Textarea } from "@eve-super-agent/ui/components/textarea"

import { UPLOAD_ACCEPT, UPLOAD_MAX_BYTES } from "@/lib/knowledge/limits"

import {
  KnowledgeFailure,
  type Act,
  type KnowledgeFolder,
  type KnowledgeVisibility,
  VisibilityControl,
} from "./knowledge-parts"

// N2 · Upload: files, a link or pasted text into a folder, visible to the workspace or only to the person adding it
// (owners and admins always). A file too large or of a kind we cannot read is refused under the field, before upload.

type Kind = "file" | "link" | "text"
const NO_FOLDER = "none"
const MAX_MB = Math.round(UPLOAD_MAX_BYTES / (1024 * 1024))

export function UploadDialog({
  open,
  onOpenChange,
  folders,
  folderId,
  onUpload,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  folders: readonly KnowledgeFolder[]
  /** The folder the page shows, chosen at first. */
  folderId?: string
  onUpload: Act<[form: FormData]>
}) {
  const t = useTranslations("Screens.N2")
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so every upload starts empty. */}
        {open && (
          <UploadForm
            folders={folders}
            folderId={folderId}
            onClose={() => onOpenChange(false)}
            onUpload={onUpload}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

/** The errors shown under their own field; the rest go in an alert above. */
const FIELD_ERRORS: Record<Kind, readonly string[]> = {
  file: ["noFile", "tooLarge", "unsupported", "empty"],
  link: ["url", "unreachable", "unsupported", "tooLarge", "empty"],
  text: ["title", "empty"],
}

function UploadForm({
  folders,
  folderId,
  onClose,
  onUpload,
}: {
  folders: readonly KnowledgeFolder[]
  folderId?: string
  onClose: () => void
  onUpload: Act<[form: FormData]>
}) {
  const t = useTranslations("Screens.N2")
  const k = useTranslations("Screens.knowledge")
  const [kind, setKind] = useState<Kind>("file")
  const [files, setFiles] = useState<File[]>([])
  const [rejected, setRejected] = useState<string | null>(null)
  const [url, setUrl] = useState("")
  const [title, setTitle] = useState("")
  const [text, setText] = useState("")
  const [folder, setFolder] = useState(folderId ?? NO_FOLDER)
  const [visibility, setVisibility] = useState<KnowledgeVisibility>("workspace")
  const [tags, setTags] = useState("")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const folderItems = [
    { value: NO_FOLDER, label: t("noFolder") },
    ...folders.map((f) => ({ value: f.id, label: f.name })),
  ]
  const fieldError = (keys: readonly string[]) =>
    failure && keys.includes(failure) ? (
      <FieldError>{k(`errors.${failure}`)}</FieldError>
    ) : null
  const inline = failure !== null && FIELD_ERRORS[kind].includes(failure)

  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        setFailure(null)
        if (kind === "file" && files.length === 0) return setFailure("noFile")
        if (kind === "link" && !url.trim()) return setFailure("url")
        if (kind === "text" && !title.trim()) return setFailure("title")
        if (kind === "text" && !text.trim()) return setFailure("empty")
        const form = new FormData()
        form.set("kind", kind)
        form.set("folderId", folder === NO_FOLDER ? "" : folder)
        form.set("visibility", visibility)
        form.set("tags", tags)
        if (kind === "file") for (const file of files) form.append("file", file)
        if (kind === "link") form.set("url", url.trim())
        if (kind === "text") {
          form.set("title", title.trim())
          form.set("text", text)
        }
        startTransition(async () => {
          const result = await onUpload(form)
          if (!result.ok) return setFailure(result.error)
          onClose()
        })
      }}
    >
      <FieldGroup>
        {failure && !inline && <KnowledgeFailure failure={failure} />}
        <Tabs
          value={kind}
          onValueChange={(next) => {
            if (!next) return
            setKind(next as Kind)
            setFailure(null)
          }}
        >
          <TabsList variant="line" aria-label={t("kind")}>
            <TabsTrigger value="file">{t("files")}</TabsTrigger>
            <TabsTrigger value="link">{t("link")}</TabsTrigger>
            <TabsTrigger value="text">{t("text")}</TabsTrigger>
          </TabsList>
          <TabsContent value="file" className="mt-4">
            <Field
              invalid={
                rejected !== null || fieldError(FIELD_ERRORS.file) !== null
              }
            >
              <FieldLabel className="sr-only">{t("files")}</FieldLabel>
              <FileInput
                multiple
                maxFiles={10}
                accept={UPLOAD_ACCEPT}
                maxSize={UPLOAD_MAX_BYTES}
                value={files}
                onValueChange={(next) => {
                  setFiles(Array.from(next ?? []))
                  setRejected(null)
                  if (failure) setFailure(null)
                }}
                onReject={(rejections) => {
                  const first = rejections[0]
                  if (!first) return
                  setRejected(
                    t(
                      first.reasons.includes("file-too-large")
                        ? "fileTooLarge"
                        : first.reasons.includes("file-type")
                          ? "fileType"
                          : "fileRefused",
                      { name: first.file.name, max: MAX_MB }
                    )
                  )
                }}
              >
                <FileInputDropzone>
                  <Icon name="upload" />
                  <span className="grid gap-1">
                    <span className="font-medium text-foreground">
                      {t("drop")}
                    </span>
                    <span>{t("dropHint", { max: MAX_MB })}</span>
                  </span>
                  <FileInputTrigger size="sm">{t("browse")}</FileInputTrigger>
                </FileInputDropzone>
                <FileInputList aria-label={t("chosen")} />
              </FileInput>
              {rejected && <FieldError>{rejected}</FieldError>}
              {fieldError(FIELD_ERRORS.file)}
            </Field>
          </TabsContent>
          <TabsContent value="link" className="mt-4">
            <Field invalid={fieldError(FIELD_ERRORS.link) !== null}>
              <FieldLabel>{t("address")}</FieldLabel>
              <Input
                name="url"
                type="url"
                inputMode="url"
                placeholder="https://"
                autoComplete="off"
                value={url}
                onValueChange={(value) => {
                  setUrl(value)
                  if (failure) setFailure(null)
                }}
              />
              <FieldDescription>{t("linkHint")}</FieldDescription>
              {fieldError(FIELD_ERRORS.link)}
            </Field>
          </TabsContent>
          <TabsContent value="text" className="mt-4">
            <div className="grid gap-4">
              <Field invalid={failure === "title"}>
                <FieldLabel>{t("textTitle")}</FieldLabel>
                <Input
                  name="title"
                  maxLength={200}
                  autoComplete="off"
                  value={title}
                  onValueChange={(value) => {
                    setTitle(value)
                    if (failure) setFailure(null)
                  }}
                />
                {fieldError(["title"])}
              </Field>
              <Field invalid={failure === "empty"}>
                <FieldLabel>{t("textBody")}</FieldLabel>
                <Textarea
                  name="text"
                  rows={6}
                  value={text}
                  onValueChange={(value) => {
                    setText(value)
                    if (failure) setFailure(null)
                  }}
                />
                {fieldError(["empty"])}
              </Field>
            </div>
          </TabsContent>
        </Tabs>
        <div className="grid gap-4">
          <Field>
            <FieldLabel>{t("folder")}</FieldLabel>
            <Select
              items={folderItems}
              value={folder}
              onValueChange={(next) =>
                typeof next === "string" && setFolder(next)
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {folderItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel id="upload-visibility">{k("visibleTo")}</FieldLabel>
            <VisibilityControl
              labelledBy="upload-visibility"
              value={visibility}
              onChange={setVisibility}
            />
          </Field>
        </div>
        <Field invalid={failure === "tags"}>
          <FieldLabel>{t("tags")}</FieldLabel>
          <Input
            name="tags"
            placeholder={t("tagsPlaceholder")}
            autoComplete="off"
            value={tags}
            onValueChange={setTags}
          />
          <FieldDescription>{t("tagsHint")}</FieldDescription>
          {fieldError(["tags"])}
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button variant="outline" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {kind === "file"
            ? t("uploadFiles", { count: files.length })
            : kind === "link"
              ? t("addLink")
              : t("addText")}
        </Button>
      </DialogFooter>
    </form>
  )
}
