"use client"

import { useTranslations } from "next-intl"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eve-super-agent/ui/components/table"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { Facts } from "./work-parts"

// E3 · Files (/files): the files Eve works on. Eve reads a copy of the workspace's drive (a snapshot), changes files in
// it, and saves them back; when the drive is busy with another save it waits and tries again. Follows T10 (Vercel
// Drives: read a snapshot, save back, report `drive_busy`), which has no interface: the page is ours. Unlike T10,
// nothing is saved behind the person's back: the changes wait under "Not saved yet" until Save to drive.

export type DriveFileKind = "pdf" | "doc" | "sheet" | "image" | "text"

export type DriveFile = {
  id: string
  name: string
  kind: DriveFileKind
  size: string
  changedAt: string
  changedBy: string
  state: "saved" | "changed" | "new" | "saving"
}

export type DriveSnapshot = {
  takenAt: string
  files: number
  size: string
  unsaved: number
}

/** Where the last save stands: the drive was busy and it is trying again, or it gave up. */
export type DriveSave =
  | { state: "idle" }
  | { state: "busy"; attempt: number; of: number; retryIn: number }
  | { state: "failed" }

export function FilesView({
  files,
  snapshot,
  save = { state: "idle" },
  error,
  onUpload,
  onSave,
  onRefresh,
  onRetry,
  uploading = false,
  uploadFailure,
  refreshing = false,
  saving = false,
}: {
  files: readonly DriveFile[]
  snapshot: DriveSnapshot
  save?: DriveSave
  error?: ScreenError
  /** An upload is on its way. */
  uploading?: boolean
  /** Why the last upload was refused, in the page's words; it shows over the list. */
  uploadFailure?: string
  /** Eve's copy is being taken again. */
  refreshing?: boolean
  /** A save is on its way (before the drive has said it is busy). */
  saving?: boolean
  onUpload?: () => void
  onSave?: () => void
  onRefresh?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.E3")
  const empty = files.length === 0 && !error
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        <Button variant="outline" onClick={onUpload} pending={uploading}>
          <Icon name="upload" />
          {t("upload")}
        </Button>
      }
    >
      {uploadFailure && !error && (
        <Alert variant="destructive" live>
          <Icon name="circle-alert" />
          <AlertTitle>{t("uploadFailedTitle")}</AlertTitle>
          <AlertDescription>{uploadFailure}</AlertDescription>
        </Alert>
      )}
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : empty ? (
        <ScreenEmpty
          icon="folder-open"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button onClick={onUpload}>
              <Icon name="upload" />
              {t("upload")}
            </Button>
          }
        />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
          <div className="grid min-w-0 gap-4">
            <Card size="sm" className="max-md:hidden">
              <Table aria-label={t("title")} appearance="card">
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("name")}</TableHead>
                    <TableHead numeric>{t("size")}</TableHead>
                    <TableHead>{t("changed")}</TableHead>
                    <TableHead>{t("status")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {files.map((file) => (
                    <TableRow key={file.id}>
                      <TableCell ink>
                        <span className="flex max-w-80 min-w-0 items-center gap-2">
                          <Icon name={KIND_ICON[file.kind]} />
                          <span className="min-w-0 truncate">{file.name}</span>
                        </span>
                      </TableCell>
                      <TableCell numeric>{file.size}</TableCell>
                      <TableCell>
                        <span className="whitespace-nowrap">
                          {t("changedBy", {
                            time: file.changedAt,
                            name: file.changedBy,
                          })}
                        </span>
                      </TableCell>
                      <TableCell>
                        <FileState state={file.state} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
            <Card size="sm" className="md:hidden">
              <ItemGroup bleed>
                {files.map((file) => (
                  <Item key={file.id} size="row" nowrap>
                    <ItemMedia variant="icon">
                      <Icon name={KIND_ICON[file.kind]} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>
                        <span className="min-w-0 truncate">{file.name}</span>
                      </ItemTitle>
                      <ItemDescription>
                        {file.size} ·{" "}
                        {t("changedBy", {
                          time: file.changedAt,
                          name: file.changedBy,
                        })}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <FileState state={file.state} />
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            </Card>
          </div>
          <div className="max-lg:order-first">
            <WorkingCopy
              snapshot={snapshot}
              save={save}
              refreshing={refreshing}
              saving={saving}
              onSave={onSave}
              onRefresh={onRefresh}
            />
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

const KIND_ICON: Record<DriveFileKind, IconName> = {
  pdf: "file-text",
  doc: "file-text",
  sheet: "table",
  image: "image",
  text: "file",
}

function WorkingCopy({
  snapshot,
  save,
  refreshing,
  saving,
  onSave,
  onRefresh,
}: {
  snapshot: DriveSnapshot
  save: DriveSave
  refreshing: boolean
  saving: boolean
  onSave?: () => void
  onRefresh?: () => void
}) {
  const t = useTranslations("Screens.E3")
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{t("copyTitle")}</CardTitle>
        <CardDescription>{t("copyDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        <Facts
          items={[
            { label: t("takenAt"), value: snapshot.takenAt },
            {
              label: t("files"),
              value: t("filesValue", {
                count: snapshot.files,
                size: snapshot.size,
              }),
            },
            {
              label: t("unsaved"),
              value:
                snapshot.unsaved > 0 ? (
                  <span className="text-foreground">
                    {t("unsavedValue", { count: snapshot.unsaved })}
                  </span>
                ) : (
                  t("allSaved")
                ),
            },
          ]}
        />
      </CardContent>
      {save.state === "busy" && (
        <Alert variant="warning" inset live>
          <Icon name="clock" />
          <AlertTitle>{t("busyTitle")}</AlertTitle>
          <AlertDescription>
            {t("busyDescription", {
              seconds: save.retryIn,
              attempt: save.attempt,
              of: save.of,
            })}
          </AlertDescription>
        </Alert>
      )}
      {save.state === "failed" && (
        <Alert variant="destructive" inset live>
          <Icon name="circle-alert" />
          <AlertTitle>{t("failedTitle")}</AlertTitle>
          <AlertDescription>{t("failedDescription")}</AlertDescription>
          <AlertAction placement="below">
            <Button variant="outline" size="sm" onClick={onSave}>
              <Icon name="refresh-cw" />
              {t("retryNow")}
            </Button>
          </AlertAction>
        </Alert>
      )}
      <CardFooter>
        <Button onClick={onSave} pending={saving || save.state === "busy"}>
          <Icon name="upload" />
          {t("save")}
        </Button>
        <Button
          variant="ghost"
          onClick={onRefresh}
          disabled={saving || save.state === "busy"}
          pending={refreshing}
        >
          <Icon name="refresh-cw" />
          {t("refresh")}
        </Button>
      </CardFooter>
    </Card>
  )
}

function FileState({ state }: { state: DriveFile["state"] }) {
  const t = useTranslations("Screens.E3")
  const variant =
    state === "saved" ? "success" : state === "saving" ? "warning" : "info"
  return <Badge variant={variant}>{t(`state.${state}`)}</Badge>
}

/** The shape of the loaded page: the count, six rows of files beside the working copy card. */
export function FilesSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
        <div className="grid gap-4">
          <Card size="sm">
            <ItemGroup bleed>
              {Array.from({ length: 7 }, (_, i) => (
                <Item key={i} size="row">
                  <ItemContent>
                    <div className="flex items-center gap-4">
                      <Skeleton shape="line" className="h-3.5 flex-[2]" />
                      <Skeleton
                        shape="line"
                        className="h-3.5 w-14 max-md:hidden"
                      />
                      <Skeleton
                        shape="line"
                        className="h-3.5 flex-1 max-md:hidden"
                      />
                    </div>
                  </ItemContent>
                  <ItemActions>
                    <Skeleton shape="pill" className="h-5 w-14" />
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </Card>
        </div>
        <Card size="sm" className="max-lg:order-first">
          <div className="grid gap-2">
            <Skeleton shape="line" className="h-5 w-32" />
            <Skeleton shape="line" className="h-3.5 w-full" />
          </div>
          <div className="grid gap-2">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} shape="line" className="h-3.5 w-48" />
            ))}
          </div>
          <div className="flex gap-2">
            <Skeleton shape="field" className="w-36" />
            <Skeleton shape="field" className="w-28" />
          </div>
        </Card>
      </div>
    </ScreenPageSkeleton>
  )
}
