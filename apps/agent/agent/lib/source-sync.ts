import {
  type Db,
  embeddingsFromEnv,
  finishSourceSync,
  indexQueued,
  keepSourcePage,
  type ReadPage,
  readLink,
  sourceErrorOf,
  type SourceToSync,
} from "@eve-super-agent/db"

// Reading a company source (F6): its page, then the pages it links to under the same address, breadth first, up to
// twenty. Each page is kept as a document of the source and indexed, so Eve finds it as it finds the workspace's own
// documents; a page that fails is skipped, a source whose own page fails shows the error on Sources. Pages are read
// with the knowledge base's reader: public addresses only, size and time limits.

export const SOURCE_PAGES_MAX = 20

export async function syncSource(
  db: Db,
  source: SourceToSync,
  read: (address: string) => Promise<ReadPage> = readLink,
  now: Date = new Date()
): Promise<{ items: number } | { error: string }> {
  const finish = async (outcome: { items: number } | { error: string }) => {
    await finishSourceSync(db, source, outcome, now)
    return outcome
  }
  const addedBy = source.addedBy
  if (!addedBy)
    return finish({
      error:
        "The person who added this source left the workspace. Add it again.",
    })
  let root: ReadPage
  try {
    root = await read(source.location)
  } catch (error) {
    return finish({ error: sourceErrorOf(error) })
  }
  // Only the pages under the source's own address: a help centre's articles, not the rest of the company's site.
  const base = new URL(source.location)
  const prefix = `${base.origin}${base.pathname.replace(/[^/]*$/, "")}`
  const under = (url: string) => url.startsWith(prefix)
  const pages: ReadPage[] = [root]
  const seen = new Set([source.location, root.url])
  const queue = root.links.filter(under)
  while (queue.length && pages.length < SOURCE_PAGES_MAX) {
    const url = queue.shift()!
    if (seen.has(url)) continue
    seen.add(url)
    try {
      const page = await read(url)
      if (seen.has(page.url) && page.url !== url) continue
      seen.add(page.url)
      pages.push(page)
      queue.push(...page.links.filter((link) => under(link) && !seen.has(link)))
    } catch {
      // One page that does not answer does not stop the others.
    }
  }
  for (const page of pages)
    await keepSourcePage(db, { ...source, addedBy }, page)
  await indexQueued(
    db,
    source.organizationId,
    embeddingsFromEnv(),
    pages.length + 5
  )
  return finish({ items: pages.length })
}
