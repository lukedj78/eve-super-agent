// The wiki's addresses, for server and client code alike. `new` and `graph` are taken by the app's own pages: a wiki
// page never gets them as its slug (RESERVED_SLUGS in the db package).

export const WIKI_PATH = "/knowledge/wiki"
export const GRAPH_PATH = `${WIKI_PATH}/graph`
export const wikiHref = (slug: string) => `${WIKI_PATH}/${slug}`
