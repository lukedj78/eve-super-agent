// Eve opens pull requests; it never merges them (C-4, the software factory). A person merges, on GitHub, after review.
// Two places could merge: a GitHub API request Eve's own code sends, and a command Eve runs in the coding sandbox.
// Both are checked here before they run, so a model that asks for a merge, or text in an issue that tells it to, gets
// a refusal it can read instead of a merged branch.

export const MERGE_REFUSAL =
  "Eve does not merge pull requests or push to the default branch: a person merges after review."

/**
 * A GitHub REST request that would merge: a pull request's merge endpoint, the repository's merge endpoint, auto-merge,
 * or a ref update that moves a branch Eve did not create (refs other than its own working branches).
 */
export function isMergeRequest(method: string, url: string): boolean {
  const verb = method.toUpperCase()
  const path = (() => {
    try {
      return new URL(url, "https://api.github.com").pathname
    } catch {
      return url
    }
  })().replace(/\/+$/, "")
  if (verb === "GET" || verb === "HEAD") return false
  if (/^\/repos\/[^/]+\/[^/]+\/pulls\/\d+\/merge$/.test(path)) return true
  if (/^\/repos\/[^/]+\/[^/]+\/merges$/.test(path)) return true
  if (
    /^\/repos\/[^/]+\/[^/]+\/pulls\/\d+\/(auto-merge|ccr\/auto_merge)$/.test(
      path
    )
  )
    return true
  if (/^\/repos\/[^/]+\/[^/]+\/merge-upstream$/.test(path)) return true
  return false
}

/** True when GraphQL text asks for a merge (mergePullRequest, enablePullRequestAutoMerge). */
export function isMergeMutation(query: string): boolean {
  return /\b(mergePullRequest|enablePullRequestAutoMerge|mergeBranch)\b/.test(
    query
  )
}

const PROTECTED = new Set(["main", "master", "trunk", "develop", "production"])

/**
 * A shell command that would merge a pull request or move a protected branch on the remote: `gh pr merge`, `gh api`
 * on a merge endpoint, `git push` to main (or with a refspec to it, or `--all`/`--mirror`), and `git merge` followed
 * by a push. Read-only and local commands pass. The defaultBranch, when known, is protected too.
 */
export function isMergeCommand(
  command: string,
  defaultBranch?: string
): boolean {
  const branches = new Set(PROTECTED)
  if (defaultBranch) branches.add(defaultBranch)
  // Each part of a compound command on its own: `a && b; c | d`.
  const parts = command
    .split(/&&|\|\||;|\||\n/)
    .map((part) => part.trim())
    .filter(Boolean)
  for (const part of parts) {
    const words = part.split(/\s+/)
    const at = (name: string) => words.indexOf(name)
    if (at("gh") >= 0) {
      const rest = words.slice(at("gh") + 1)
      if (rest[0] === "pr" && rest[1] === "merge") return true
      if (rest[0] === "api") {
        const method =
          rest.find(
            (_, i) => rest[i - 1] === "-X" || rest[i - 1] === "--method"
          ) ??
          (rest.some((w) => /^-(f|F)$|^--(field|raw-field|input)$/.test(w))
            ? "POST"
            : "GET")
        const url = rest.find(
          (w, i) => i > 0 && !w.startsWith("-") && w.includes("/")
        )
        if (
          url &&
          isMergeRequest(method, url.startsWith("/") ? url : `/${url}`)
        )
          return true
        if (rest.some((w) => isMergeMutation(w))) return true
      }
    }
    const git = at("git")
    if (git >= 0) {
      // Options before the subcommand (`git -C dir push`) are skipped.
      let i = git + 1
      while (words[i]?.startsWith("-"))
        i += words[i] === "-C" || words[i] === "-c" ? 2 : 1
      if (words[i] !== "push") continue
      const args = words.slice(i + 1)
      if (args.some((w) => w === "--all" || w === "--mirror")) return true
      const refs = args.filter((w) => !w.startsWith("-")).slice(1)
      for (const ref of refs) {
        const target = (ref.includes(":") ? ref.split(":").pop()! : ref)
          .replace(/^\+/, "")
          .replace(/^refs\/heads\//, "")
        if (branches.has(target)) return true
      }
    }
  }
  return false
}
