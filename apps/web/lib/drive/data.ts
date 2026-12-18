import "server-only"

import { getDb, getDrive } from "@eve-super-agent/db"
import { getTranslations } from "next-intl/server"

import type {
  DriveFile,
  DriveSnapshot,
} from "@/components/screens/work/e3-files"
import { getSessionTenant } from "@/lib/session"
import { getSize, getWhen } from "@/lib/when"

// The workspace's drive (E3) as the page shows it: every file with who changed it last, and Eve's working copy.

export type FilesPage = { files: DriveFile[]; snapshot: DriveSnapshot }

export async function getFilesPage(): Promise<FilesPage> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const [drive, t, when, size] = await Promise.all([
    getDrive(getDb(), tenant.organizationId),
    getTranslations("Screens.E3"),
    getWhen(),
    getSize(),
  ])
  return {
    files: drive.files.map((file) => ({
      id: file.id,
      name: file.name,
      kind: file.kind,
      size: size(file.size),
      changedAt: when(file.changedAt, { day: true }),
      changedBy:
        file.changedBy?.kind === "agent"
          ? t("eve")
          : file.changedBy?.name || t("someone"),
      state: file.state,
    })),
    snapshot: {
      takenAt: when(drive.snapshotAt),
      files: drive.files.length,
      size: size(drive.bytes),
      unsaved: drive.unsaved,
    },
  }
}
