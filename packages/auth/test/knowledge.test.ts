import {
  addDocument,
  addDocumentVersion,
  createFolder,
  createPage,
  decideProposal,
  deleteDocument,
  deletePage,
  getAccess,
  getDocument,
  getPage,
  indexDocument,
  indexQueued,
  KnowledgeAccessError,
  KnowledgeInputError,
  knowledgeGraph,
  listDocuments,
  listFolders,
  listPages,
  listProposals,
  localEmbeddings,
  propose,
  saveSupportSettings,
  searchCustomerHelp,
  SupportInputError,
  publishPage,
  queueDocument,
  restoreDocumentVersion,
  schema,
  searchKnowledge,
  setAccess,
  suggestLinks,
  updatePage,
} from "@eve-super-agent/db"
import { eq, sql } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { getTenantCaller, type TenantCaller } from "../src/index.ts"

import { jsonPost, setup } from "./helpers.ts"

// The knowledge platform (US-22) keeps each workspace's documents, passages, embeddings and wiki to itself, and inside a
// workspace shows each person only what they may open. The tenant is always the one the session names, read through
// getTenantCaller as the pages and the agent read it. Two workspaces: Alpha (Alice, owner; Mia, member, who is also in
// Beta) and Beta (Bob, owner). Embeddings are the free local embedder: no model, no network.

type Ctx = Awaited<ReturnType<typeof setup>>
let ctx: Ctx

const cookieOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ")

async function signIn(email: string, name: string) {
  await ctx.auth.handler(
    jsonPost("/email-otp/send-verification-otp", { email, type: "sign-in" })
  )
  const response = await ctx.auth.handler(
    jsonPost("/sign-in/email-otp", { email, otp: ctx.codeSentTo(email), name })
  )
  expect(response.status).toBe(200)
  return cookieOf(response)
}

async function createWorkspace(cookie: string, name: string) {
  const response = await ctx.auth.handler(
    jsonPost(
      "/organization/create",
      { name, slug: name.toLowerCase() },
      { cookie }
    )
  )
  expect(response.status).toBe(200)
  return ((await response.json()) as { id: string }).id
}

async function setActive(cookie: string, organizationId: string) {
  const response = await ctx.auth.handler(
    jsonPost("/organization/set-active", { organizationId }, { cookie })
  )
  expect(response.status).toBe(200)
}

const tenant = async (cookie: string) =>
  (await getTenantCaller(ctx.auth, ctx.db, new Headers({ cookie })))!

const embeddings = localEmbeddings()

let alice: TenantCaller
let bob: TenantCaller
let miaInAlpha: TenantCaller
let miaInBeta: TenantCaller
let miaCookie: string

const REFUNDS =
  "Customers get a refund within 30 days of payment. Refunds go back to the card used at checkout."
const SALARIES =
  "Salary bands for 2027: engineering levels E1 to E6, with the confidential pay ranges agreed by the board."

async function addReady(
  reader: TenantCaller,
  input: Parameters<typeof addDocument>[2]
) {
  const doc = await addDocument(ctx.db, reader, input)
  const result = await indexDocument(
    ctx.db,
    reader.organizationId,
    doc.id,
    embeddings
  )
  expect(result).toMatchObject({ ok: true })
  return doc
}

const chunkCount = async (documentId: string) =>
  (
    await ctx.db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.knowledgeChunk)
      .where(eq(schema.knowledgeChunk.documentId, documentId))
  )[0]!.n

beforeAll(async () => {
  ctx = await setup()
  const aliceCookie = await signIn("alice@example.com", "Alice Park")
  const bobCookie = await signIn("bob@example.com", "Bob Stone")
  miaCookie = await signIn("mia@example.com", "Mia Ross")
  const alpha = await createWorkspace(aliceCookie, "Alpha")
  const beta = await createWorkspace(bobCookie, "Beta")
  alice = await tenant(aliceCookie)
  bob = await tenant(bobCookie)
  const [mia] = await ctx.db
    .select()
    .from(schema.user)
    .where(eq(schema.user.email, "mia@example.com"))
  for (const organizationId of [alpha, beta])
    await ctx.db.insert(schema.member).values({
      id: `mia-${organizationId}`,
      organizationId,
      userId: mia!.id,
      role: "member",
      createdAt: new Date(),
    })
  await setActive(miaCookie, alpha)
  miaInAlpha = await tenant(miaCookie)
  await setActive(miaCookie, beta)
  miaInBeta = await tenant(miaCookie)
  expect(miaInAlpha.organizationId).toBe(alpha)
  expect(miaInBeta.organizationId).toBe(beta)
  expect(miaInAlpha.role).toBe("member")
})

describe("documents across workspaces", () => {
  it("lists, opens, searches and changes only the reader's workspace", async () => {
    const alphaDoc = await addReady(alice, {
      title: "Refund policy.md",
      kind: "text",
      content: REFUNDS,
    })
    await addReady(bob, {
      title: "Beta pricing.md",
      kind: "text",
      content: "Beta sells refund insurance at 4 euros a month.",
    })

    expect((await listDocuments(ctx.db, alice)).map((d) => d.title)).toEqual([
      "Refund policy.md",
    ])
    expect((await listDocuments(ctx.db, bob)).map((d) => d.title)).toEqual([
      "Beta pricing.md",
    ])
    // Mia is in both: what she sees follows the workspace her session is active in.
    expect(
      (await listDocuments(ctx.db, miaInBeta)).map((d) => d.title)
    ).toEqual(["Beta pricing.md"])

    expect(await getDocument(ctx.db, bob, alphaDoc.id)).toBeNull()
    expect(await getDocument(ctx.db, miaInBeta, alphaDoc.id)).toBeNull()
    expect(
      await addDocumentVersion(ctx.db, bob, alphaDoc.id, { content: "taken" })
    ).toBeNull()
    expect(await restoreDocumentVersion(ctx.db, bob, alphaDoc.id, 1)).toBeNull()
    expect(await queueDocument(ctx.db, bob, alphaDoc.id)).toBe(false)
    expect(await deleteDocument(ctx.db, bob, alphaDoc.id)).toBe(false)
    // Indexing is keyed on the tenant too: Beta cannot index (or overwrite the passages of) Alpha's document.
    expect(
      await indexDocument(ctx.db, bob.organizationId, alphaDoc.id, embeddings)
    ).toBeNull()

    const fromBeta = await searchKnowledge(
      ctx.db,
      bob,
      "refund within 30 days of payment",
      embeddings
    )
    expect(fromBeta.map((p) => p.documentTitle)).toEqual(["Beta pricing.md"])
    const fromAlpha = await searchKnowledge(
      ctx.db,
      alice,
      "refund within 30 days of payment",
      embeddings
    )
    expect(fromAlpha[0]).toMatchObject({
      documentId: alphaDoc.id,
      documentTitle: "Refund policy.md",
      version: 1,
    })
    expect(fromAlpha.every((p) => p.documentTitle === "Refund policy.md")).toBe(
      true
    )
    expect(await getDocument(ctx.db, alice, alphaDoc.id)).toMatchObject({
      status: "ready",
    })
  })

  it("does not file a document in another workspace's folder", async () => {
    const folder = await createFolder(ctx.db, bob, { name: "Beta folder" })
    await expect(
      addDocument(ctx.db, alice, {
        title: "Sneaky.md",
        kind: "text",
        content: "words",
        folderId: folder.id,
      })
    ).rejects.toThrow(KnowledgeInputError)
    expect((await listFolders(ctx.db, alice)).map((f) => f.name)).not.toContain(
      "Beta folder"
    )
  })

  it("does not grant access to someone outside the workspace, nor let a member manage access", async () => {
    const doc = await addDocument(ctx.db, alice, {
      title: "Board minutes.md",
      kind: "text",
      content: "Minutes",
    })
    await expect(
      setAccess(
        ctx.db,
        alice,
        { documentId: doc.id },
        { visibility: "restricted", userIds: [bob.userId] }
      )
    ).rejects.toThrow(KnowledgeInputError)
    await expect(
      setAccess(
        ctx.db,
        miaInAlpha,
        { documentId: doc.id },
        { visibility: "workspace", userIds: [] }
      )
    ).rejects.toThrow(KnowledgeAccessError)
    // Beta's owner names Alpha's document: not found in Beta.
    expect(
      await setAccess(
        ctx.db,
        bob,
        { documentId: doc.id },
        { visibility: "workspace", userIds: [] }
      )
    ).toBe(false)
    expect(await getAccess(ctx.db, bob, { documentId: doc.id })).toBeNull()
  })
})

describe("documents inside a workspace", () => {
  it("hides a restricted document from a member without a grant, in lists, search and by id", async () => {
    const secret = await addReady(alice, {
      title: "Salary bands.md",
      kind: "text",
      content: SALARIES,
    })
    expect(
      await setAccess(
        ctx.db,
        alice,
        { documentId: secret.id },
        { visibility: "restricted", userIds: [] }
      )
    ).toBe(true)

    const asked = "confidential salary bands engineering pay ranges"
    expect(
      (await listDocuments(ctx.db, miaInAlpha)).map((d) => d.title)
    ).not.toContain("Salary bands.md")
    expect(await getDocument(ctx.db, miaInAlpha, secret.id)).toBeNull()
    expect(
      (await searchKnowledge(ctx.db, miaInAlpha, asked, embeddings)).map(
        (p) => p.documentId
      )
    ).not.toContain(secret.id)
    expect(await deleteDocument(ctx.db, miaInAlpha, secret.id)).toBe(false)
    // The owner reads it; a grant lets Mia read it too.
    expect(
      (await searchKnowledge(ctx.db, alice, asked, embeddings))[0]?.documentId
    ).toBe(secret.id)
    await setAccess(
      ctx.db,
      alice,
      { documentId: secret.id },
      { visibility: "restricted", userIds: [miaInAlpha.userId] }
    )
    expect(
      (await searchKnowledge(ctx.db, miaInAlpha, asked, embeddings))[0]
        ?.documentId
    ).toBe(secret.id)
    expect(await getAccess(ctx.db, alice, { documentId: secret.id })).toEqual({
      visibility: "restricted",
      people: [
        { id: miaInAlpha.userId, name: "Mia Ross", email: "mia@example.com" },
      ],
    })
  })

  it("hides what is inside a restricted folder, even when the document is open to the workspace", async () => {
    const folder = await createFolder(ctx.db, alice, {
      name: "Legal",
      visibility: "restricted",
    })
    const doc = await addReady(alice, {
      title: "Settlement.md",
      kind: "text",
      content: "The settlement with Northwind closes the warehouse dispute.",
      folderId: folder.id,
    })
    expect(
      (await listFolders(ctx.db, miaInAlpha)).map((f) => f.name)
    ).not.toContain("Legal")
    expect(await getDocument(ctx.db, miaInAlpha, doc.id)).toBeNull()
    expect(
      await searchKnowledge(
        ctx.db,
        miaInAlpha,
        "Northwind warehouse settlement",
        embeddings
      )
    ).toEqual([])
    // A member cannot file into a folder they cannot open.
    await expect(
      addDocument(ctx.db, miaInAlpha, {
        title: "Mine.md",
        kind: "text",
        content: "x",
        folderId: folder.id,
      })
    ).rejects.toThrow(KnowledgeInputError)
    await setAccess(
      ctx.db,
      alice,
      { folderId: folder.id },
      { visibility: "restricted", userIds: [miaInAlpha.userId] }
    )
    expect(await getDocument(ctx.db, miaInAlpha, doc.id)).not.toBeNull()
    expect(
      (await listFolders(ctx.db, miaInAlpha)).find((f) => f.name === "Legal")
    ).toMatchObject({ documents: 1 })
  })

  it("a member who makes something restricted keeps access to it", async () => {
    const doc = await addDocument(ctx.db, miaInAlpha, {
      title: "My notes.md",
      kind: "text",
      content: "Private notes",
      visibility: "restricted",
    })
    expect(await getDocument(ctx.db, miaInAlpha, doc.id)).not.toBeNull()
  })
})

describe("indexing and retrieval", () => {
  it("cuts, embeds and cites passages with their document and version; a new version replaces them", async () => {
    const doc = await addReady(alice, {
      title: "Shipping terms.md",
      kind: "text",
      content: "Orders ship within two working days from the Turin warehouse.",
    })
    const [chunk] = await ctx.db
      .select()
      .from(schema.knowledgeChunk)
      .where(eq(schema.knowledgeChunk.documentId, doc.id))
    expect(chunk!.embedding).toHaveLength(1024)
    expect(chunk!.embeddingModel).toBe("local-hashing-v1")

    expect(
      await addDocumentVersion(ctx.db, alice, doc.id, {
        content: "Orders ship within five working days from the Milan hub.",
      })
    ).toBe(2)
    // Queued: the old passages stay until the new ones are written, and they say which version they come from.
    expect((await getDocument(ctx.db, alice, doc.id))!.status).toBe("queued")
    expect(
      await indexQueued(ctx.db, alice.organizationId, embeddings)
    ).toBeGreaterThanOrEqual(1)
    const found = await searchKnowledge(
      ctx.db,
      alice,
      "how many working days to ship",
      embeddings
    )
    const passage = found.find((p) => p.documentId === doc.id)!
    expect(passage.version).toBe(2)
    expect(passage.content).toContain("Milan")
    expect(
      found.some((p) => p.documentId === doc.id && p.content.includes("Turin"))
    ).toBe(false)

    expect(await restoreDocumentVersion(ctx.db, alice, doc.id, 1)).toBe(3)
    const detail = (await getDocument(ctx.db, alice, doc.id))!
    expect(detail.content).toContain("Turin")
    expect(detail.versions.map((v) => v.version)).toEqual([3, 2, 1])
    expect(detail.versions[0]!.note).toBe("restored:1")
  })

  it("finds nothing for a question the documents do not answer", async () => {
    expect(
      await searchKnowledge(
        ctx.db,
        alice,
        "zebra migration patterns across Tanzania",
        embeddings
      )
    ).toEqual([])
  })

  it("works by keyword alone when no embedding provider is configured", async () => {
    const doc = await addDocument(ctx.db, alice, {
      title: "Warranty.md",
      kind: "text",
      content: "Every kettle carries a two year warranty.",
    })
    await indexDocument(ctx.db, alice.organizationId, doc.id, null)
    const found = await searchKnowledge(ctx.db, alice, "kettle warranty", null)
    expect(found[0]).toMatchObject({
      documentId: doc.id,
      matchedBy: ["keyword"],
    })
  })

  it("marks a failed document with its reason, and Retry queues it again", async () => {
    const doc = await addDocument(ctx.db, alice, {
      title: "Price list.md",
      kind: "text",
      content: "Kettle 40 euros",
    })
    const broken = {
      model: "broken",
      dimensions: 1024,
      embed: async () => {
        throw new Error("provider down")
      },
    }
    expect(
      await indexDocument(ctx.db, alice.organizationId, doc.id, broken)
    ).toEqual({ ok: false, failure: "embeddings" })
    expect(await getDocument(ctx.db, alice, doc.id)).toMatchObject({
      status: "failed",
      failure: "embeddings",
    })
    expect(await queueDocument(ctx.db, alice, doc.id)).toBe(true)
    expect(await getDocument(ctx.db, alice, doc.id)).toMatchObject({
      status: "queued",
      failure: null,
    })
  })

  it("deleting a document removes its versions, passages and embeddings", async () => {
    const doc = await addReady(alice, {
      title: "Old catalogue.md",
      kind: "text",
      content: "The 2019 catalogue lists forty kettles.",
    })
    expect(await chunkCount(doc.id)).toBeGreaterThan(0)
    expect(await deleteDocument(ctx.db, alice, doc.id)).toBe(true)
    expect(await chunkCount(doc.id)).toBe(0)
    const versions = await ctx.db
      .select()
      .from(schema.knowledgeDocumentVersion)
      .where(eq(schema.knowledgeDocumentVersion.documentId, doc.id))
    expect(versions).toEqual([])
    expect(
      await searchKnowledge(ctx.db, alice, "2019 catalogue kettles", embeddings)
    ).toEqual([])
  })
})

describe("the wiki", () => {
  it("links pages by title, with backlinks, plain mentions and links written before their page existed", async () => {
    const refunds = await createPage(ctx.db, alice, {
      title: "Refunds",
      body: "Customers get a refund within 30 days. Goods that come back follow [[Returns]].",
    })
    const care = await createPage(ctx.db, alice, {
      title: "Customer care",
      body: "Most questions are about [[Refunds|money back]] and returns.",
    })
    await createPage(ctx.db, alice, {
      title: "Pricing",
      body: "No refunds on custom orders.",
    })
    let page = (await getPage(ctx.db, alice, refunds.slug))!
    expect(page.links).toEqual([
      { title: "Returns", label: "Returns", page: null },
    ])
    expect(page.backlinks.map((b) => b.title)).toEqual(["Customer care"])
    expect(page.backlinks[0]!.context).toContain("[[Refunds|money back]]")
    expect(page.mentions.map((m) => m.title)).toEqual(["Pricing"])

    // The link to Returns was written first; the page arrives later and the link finds it.
    const returns = await createPage(ctx.db, alice, {
      title: "Returns",
      body: "Send it back within 14 days. See [[Customer care]].",
    })
    page = (await getPage(ctx.db, alice, refunds.id))!
    expect(page.links[0]!.page).toMatchObject({ id: returns.id })
    // Renaming a page drops the links that named its old title.
    await updatePage(ctx.db, alice, care.id, { title: "Support" })
    expect(
      (await getPage(ctx.db, alice, returns.id))!.links[0]!.page
    ).toBeNull()
    await updatePage(ctx.db, alice, care.id, { title: "Customer care" })
    expect(
      (await getPage(ctx.db, alice, returns.id))!.links[0]!.page
    ).toMatchObject({ id: care.id })
  })

  it("never gives a page an address the app uses for its own wiki pages", async () => {
    const page = await createPage(ctx.db, alice, { title: "New", body: "" })
    const graph = await createPage(ctx.db, alice, { title: "Graph", body: "" })
    expect([page.slug, graph.slug]).toEqual(["new-2", "graph-2"])
  })

  it("never shows a page a member may not open: not by id, in backlinks, mentions, links or the graph", async () => {
    const hidden = await createPage(ctx.db, alice, {
      title: "Layoff plan",
      body: "Confidential. Affects [[Open roadmap]]; the Open roadmap slips.",
    })
    await setAccess(
      ctx.db,
      alice,
      { pageId: hidden.id },
      { visibility: "restricted", userIds: [] }
    )
    const open = await createPage(ctx.db, alice, {
      title: "Open roadmap",
      body: "Spring launch, then [[Layoff plan]].",
    })
    expect(await getPage(ctx.db, miaInAlpha, hidden.id)).toBeNull()
    expect(await getPage(ctx.db, miaInAlpha, hidden.slug)).toBeNull()
    const seen = (await getPage(ctx.db, miaInAlpha, open.id))!
    // Only Mia's own page's words name it: nothing of the hidden page itself (id, address, words) reaches her.
    expect(JSON.stringify(seen)).not.toContain(hidden.id)
    expect(JSON.stringify(seen)).not.toContain("Confidential")
    expect(seen.backlinks).toEqual([])
    expect(seen.mentions).toEqual([])
    // The link Mia's page makes to the hidden one reads as a link to nothing, with the words she can already see.
    expect(seen.links).toEqual([
      { title: "Layoff plan", label: "Layoff plan", page: null },
    ])
    const graph = await knowledgeGraph(ctx.db, miaInAlpha, { tags: true })
    expect(graph.nodes.map((n) => n.id)).not.toContain(hidden.id)
    expect(
      graph.edges.some((e) => e.source === hidden.id || e.target === hidden.id)
    ).toBe(false)
    expect(
      (await listPages(ctx.db, miaInAlpha)).map((p) => p.title)
    ).not.toContain("Layoff plan")
    expect(
      await updatePage(ctx.db, miaInAlpha, hidden.id, { body: "x" })
    ).toBeNull()
    expect(await deletePage(ctx.db, miaInAlpha, hidden.id)).toBe(false)
    // Granted, Mia sees it everywhere: the grant is read row by row, not once for the whole query.
    await setAccess(
      ctx.db,
      alice,
      { pageId: hidden.id },
      { visibility: "restricted", userIds: [miaInAlpha.userId] }
    )
    const granted = (await getPage(ctx.db, miaInAlpha, open.id))!
    expect(granted.links[0]!.page).toMatchObject({ id: hidden.id })
    expect(granted.backlinks.map((b) => b.title)).toEqual(["Layoff plan"])
    expect(
      (await knowledgeGraph(ctx.db, miaInAlpha)).nodes.map((n) => n.id)
    ).toContain(hidden.id)
    // The owner sees both, linked both ways.
    const full = await knowledgeGraph(ctx.db, alice)
    expect(full.edges).toContainEqual({
      source: hidden.id,
      target: open.id,
      kind: "link",
    })
  })

  it("keeps the graph, pages and proposals of each workspace to itself", async () => {
    const page = await createPage(ctx.db, bob, {
      title: "Beta handbook",
      body: "Beta things.",
    })
    expect((await listPages(ctx.db, alice)).map((p) => p.title)).not.toContain(
      "Beta handbook"
    )
    expect(await getPage(ctx.db, alice, page.id)).toBeNull()
    expect(await getPage(ctx.db, miaInAlpha, "beta-handbook")).toBeNull()
    expect(
      (await knowledgeGraph(ctx.db, alice)).nodes.map((n) => n.label)
    ).not.toContain("Beta handbook")
    // The agent acting for Alpha cannot propose on Beta's page.
    expect(
      await propose(ctx.db, alice.organizationId, {
        kind: "edit",
        pageId: page.id,
        title: "Beta handbook",
        body: "rewritten",
      })
    ).toBeNull()
    const proposal = await propose(ctx.db, bob.organizationId, {
      kind: "edit",
      pageId: page.id,
      title: "Beta handbook",
      body: "Beta things, updated.",
    })
    expect(await decideProposal(ctx.db, alice, proposal!, true)).toBeNull()
    expect(await listProposals(ctx.db, alice)).not.toContainEqual(
      expect.objectContaining({ id: proposal })
    )
    expect((await getPage(ctx.db, bob, page.id))!.body).toBe("Beta things.")
  })

  it("never publishes what the agent proposes until a person approves, and then as a new version by Eve", async () => {
    const page = await createPage(ctx.db, alice, {
      title: "Holidays",
      body: "The office closes in August.",
    })
    await publishPage(ctx.db, alice, page.id)
    const proposal = (await propose(ctx.db, alice.organizationId, {
      kind: "edit",
      pageId: page.id,
      title: "Holidays",
      body: "The office closes for two weeks in August.",
      reason: "Updated from the 2027 calendar",
    }))!
    let detail = (await getPage(ctx.db, alice, page.id))!
    expect(detail.body).toBe("The office closes in August.")
    expect(detail.pending).toBe(1)
    expect(detail.proposals[0]).toMatchObject({ id: proposal, baseVersion: 1 })

    await decideProposal(ctx.db, alice, proposal, true)
    detail = (await getPage(ctx.db, alice, page.id))!
    expect(detail.body).toBe("The office closes for two weeks in August.")
    expect(detail.status).toBe("published")
    expect(detail.versions[0]).toMatchObject({ version: 2, byAgent: true })
    expect(detail.pending).toBe(0)

    // A new note from the agent arrives as a draft.
    const note = (await propose(ctx.db, alice.organizationId, {
      kind: "new_page",
      title: "Parental leave",
      body: "Twenty weeks, paid.",
    }))!
    const made = await decideProposal(ctx.db, alice, note, true)
    const created = (await getPage(ctx.db, alice, made!.pageId!))!
    expect(created).toMatchObject({ status: "draft", createdByAgent: true })

    // A rejected proposal changes nothing.
    const rejected = (await propose(ctx.db, alice.organizationId, {
      kind: "edit",
      pageId: page.id,
      title: "Holidays",
      body: "Nonsense",
    }))!
    await decideProposal(ctx.db, alice, rejected, false)
    expect((await getPage(ctx.db, alice, page.id))!.body).toContain("two weeks")
  })

  it("suggests links from plain mentions, and accepting one writes the link", async () => {
    await createPage(ctx.db, alice, {
      title: "Warranty terms",
      body: "Two years on every kettle.",
    })
    const page = await createPage(ctx.db, alice, {
      title: "Kettles",
      body: "Our kettles.\n\nEach one is covered by the warranty terms in force.",
    })
    expect(await suggestLinks(ctx.db, alice, page.id)).toBe(1)
    // Asking again does not repeat it.
    expect(await suggestLinks(ctx.db, alice, page.id)).toBe(1)
    const [suggestion] = (await getPage(ctx.db, alice, page.id))!.proposals
    expect(suggestion).toMatchObject({
      kind: "link",
      phrase: "warranty terms",
      title: "Warranty terms",
      reason: "paragraph:2",
    })
    await decideProposal(ctx.db, alice, suggestion!.id, true)
    const detail = (await getPage(ctx.db, alice, page.id))!
    expect(detail.body).toContain("[[warranty terms]]")
    expect(detail.links[0]!.page?.title).toBe("Warranty terms")
  })

  it("flags a page whose source document changed, and only cites sources the reader may open", async () => {
    const doc = await addReady(alice, {
      title: "Returns policy.md",
      kind: "text",
      content: "Returns within 14 days.",
    })
    const page = await createPage(ctx.db, alice, {
      title: "Returns window",
      body: "Fourteen days.",
      sourceIds: [doc.id],
    })
    expect((await getPage(ctx.db, alice, page.id))!.stale).toBe(false)
    await addDocumentVersion(ctx.db, alice, doc.id, {
      content: "Returns within 30 days.",
    })
    const stale = (await getPage(ctx.db, alice, page.id))!
    expect(stale.stale).toBe(true)
    expect(stale.sources).toEqual([
      {
        documentId: doc.id,
        title: "Returns policy.md",
        version: 1,
        currentVersion: 2,
      },
    ])
    await setAccess(
      ctx.db,
      alice,
      { documentId: doc.id },
      { visibility: "restricted", userIds: [] }
    )
    const asMia = (await getPage(ctx.db, miaInAlpha, page.id))!
    expect(asMia.sources).toEqual([])
    expect(
      (await knowledgeGraph(ctx.db, miaInAlpha)).nodes.map((n) => n.id)
    ).not.toContain(`doc:${doc.id}`)
    // A page cannot cite a document of another workspace.
    const beta = await addDocument(ctx.db, bob, {
      title: "Beta source.md",
      kind: "text",
      content: "beta",
    })
    await expect(
      createPage(ctx.db, alice, {
        title: "Cites Beta",
        body: "x",
        sourceIds: [beta.id],
      })
    ).rejects.toThrow(KnowledgeInputError)
  })
})

describe("what Eve reads under a data role (H12)", () => {
  it("reads everything, only what the person added, or nothing, for documents and wiki alike", async () => {
    const aliceDoc = await addReady(alice, {
      title: "Team rota.md",
      kind: "text",
      content: "The quokka rota changes every Monday.",
    })
    const miaDoc = await addReady(miaInAlpha, {
      title: "Mia notes.md",
      kind: "text",
      content: "My quokka notes for the launch.",
    })
    const alicePage = await createPage(ctx.db, alice, {
      title: "Quokka rota",
      body: "Mondays.",
    })
    const miaPage = await createPage(ctx.db, miaInAlpha, {
      title: "Quokka notes",
      body: "Launch.",
    })
    const as = (
      reader: TenantCaller,
      level: "read" | "own" | "none"
    ): TenantCaller & {
      dataRole: { documents: typeof level; wiki: typeof level }
    } => ({ ...reader, dataRole: { documents: level, wiki: level } })
    const found = async (reader: TenantCaller) =>
      new Set(
        (await searchKnowledge(ctx.db, reader, "quokka", null)).map(
          (passage) => passage.documentId
        )
      )
    const pages = async (reader: TenantCaller) =>
      new Set((await listPages(ctx.db, reader)).map((page) => page.id))

    expect(await found(as(miaInAlpha, "read"))).toEqual(
      new Set([aliceDoc.id, miaDoc.id])
    )
    expect(await found(as(miaInAlpha, "own"))).toEqual(new Set([miaDoc.id]))
    expect(await found(as(miaInAlpha, "none"))).toEqual(new Set())
    expect(await getDocument(ctx.db, as(miaInAlpha, "own"), aliceDoc.id)).toBe(
      null
    )

    expect((await pages(as(miaInAlpha, "read"))).has(alicePage.id)).toBe(true)
    expect([...(await pages(as(miaInAlpha, "own")))]).toEqual([miaPage.id])
    expect((await pages(as(miaInAlpha, "none"))).size).toBe(0)
    expect(await getPage(ctx.db, as(miaInAlpha, "own"), alicePage.id)).toBe(
      null
    )

    // The role narrows owners and admins too, and never widens what a member could open without it.
    expect(await found(as(alice, "own"))).toEqual(new Set([aliceDoc.id]))
    await setAccess(
      ctx.db,
      alice,
      { documentId: aliceDoc.id },
      { visibility: "restricted", userIds: [] }
    )
    expect((await found(as(miaInAlpha, "read"))).has(aliceDoc.id)).toBe(false)
  })
})

describe("help articles for customers (C-14)", () => {
  const draft = {
    refundDays: "30",
    refundLimit: "100",
    currency: "€",
    cancelBeforeShipping: true,
    returns: true,
    addressAfterShipping: false,
    overLimit: "escalate",
    channels: { web: true },
    ticketSystem: "built-in",
    ticketTarget: "",
  }

  it("reads only the chosen folder's documents every member may open, and nothing without a folder", async () => {
    const help = await createFolder(ctx.db, alice, { name: "Help centre" })
    const inside = await addReady(alice, {
      title: "Returns.md",
      kind: "text",
      folderId: help.id,
      content: "PLOVER returns are free within 30 days of delivery.",
    })
    await addReady(alice, {
      title: "Returns for staff.md",
      kind: "text",
      content: "PLOVER staff returns go through the internal desk.",
    })
    const secret = await addReady(alice, {
      title: "Returns exceptions.md",
      kind: "text",
      folderId: help.id,
      content: "PLOVER exceptions approved by the board.",
    })
    await setAccess(
      ctx.db,
      alice,
      { documentId: secret.id },
      { visibility: "restricted", userIds: [] }
    )
    const hidden = await createFolder(ctx.db, alice, {
      name: "Board",
      visibility: "restricted",
    })
    // Nothing chosen yet: no search at all.
    expect(
      await searchCustomerHelp(
        ctx.db,
        alice.organizationId,
        "PLOVER returns",
        embeddings
      )
    ).toBeNull()
    // A folder of another workspace, or one not every member opens, is refused.
    const beta = await createFolder(ctx.db, bob, { name: "Beta help" })
    await expect(
      saveSupportSettings(ctx.db, alice.organizationId, {
        ...draft,
        helpFolderId: beta.id,
      })
    ).rejects.toBeInstanceOf(SupportInputError)
    await expect(
      saveSupportSettings(ctx.db, alice.organizationId, {
        ...draft,
        helpFolderId: hidden.id,
      })
    ).rejects.toMatchObject({ field: "helpFolder" })
    const saved = await saveSupportSettings(ctx.db, alice.organizationId, {
      ...draft,
      helpFolderId: help.id,
    })
    expect(saved.helpFolderId).toBe(help.id)
    const found = await searchCustomerHelp(
      ctx.db,
      alice.organizationId,
      "PLOVER returns",
      embeddings
    )
    expect(found?.map((p) => p.documentId)).toEqual([inside.id])
    // Another workspace with no folder: nothing, and never Alpha's articles.
    expect(
      await searchCustomerHelp(
        ctx.db,
        bob.organizationId,
        "PLOVER returns",
        embeddings
      )
    ).toBeNull()
    // A save that leaves the folder out keeps it; "" takes it away.
    expect(
      (await saveSupportSettings(ctx.db, alice.organizationId, draft))
        .helpFolderId
    ).toBe(help.id)
    expect(
      (
        await saveSupportSettings(ctx.db, alice.organizationId, {
          ...draft,
          helpFolderId: "",
        })
      ).helpFolderId
    ).toBeNull()
  })
})
