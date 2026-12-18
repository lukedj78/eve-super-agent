/** The largest file the app accepts: what a request to a serverless function can carry (Vercel: 4.5 MB). */
export const UPLOAD_MAX_BYTES = 4 * 1024 * 1024

/** The file types the knowledge platform reads today, for the file picker. */
export const UPLOAD_ACCEPT =
  ".txt,.md,.markdown,.csv,.tsv,.json,.html,.htm,.log,text/plain,text/markdown,text/csv,text/html,application/json"
