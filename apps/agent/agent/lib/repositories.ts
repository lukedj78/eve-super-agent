import { getDb, listRepositories, repositoryName } from "@eve-super-agent/db"

/** The workspace's repository by its GitHub name or address, matched without case; null when it is not listed (F9). */
export async function findRepository(organizationId: string, raw: string) {
  const name = repositoryName(raw)
  if (!name) return null
  const repositories = await listRepositories(getDb(), organizationId)
  return (
    repositories.find((r) => r.name.toLowerCase() === name.toLowerCase()) ??
    null
  )
}

/** The listed repositories' names, to tell the model what it may ask for. */
export async function repositoryNames(organizationId: string) {
  return (await listRepositories(getDb(), organizationId)).map((r) => r.name)
}
