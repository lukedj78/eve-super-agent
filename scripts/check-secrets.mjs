// The key-leak check (T-22): no file in git holds a key, a token or a private key, and .env.example lists names only.
// It runs in CI on every pull request, before anything else, and fails on the first finding with the file and line,
// never the value. The repository is public: a key that lands here has to be revoked, not just removed.
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"

// The shapes of the keys this product handles, and a few common ones. Each pattern names what it found.
export const PATTERNS = [
  ["Anthropic key", /sk-ant-[A-Za-z0-9_-]{20,}/],
  ["OpenAI key", /sk-(?:proj|svcacct|admin)-[A-Za-z0-9_-]{20,}/],
  ["OpenAI key", /\bsk-[A-Za-z0-9]{40,}\b/],
  ["Vercel AI Gateway or Vercel key", /\bvck_[A-Za-z0-9]{20,}/],
  ["GitHub token", /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}/],
  ["GitHub token", /\bgithub_pat_[A-Za-z0-9_]{40,}/],
  ["Slack token", /\bxox[abposr]-[A-Za-z0-9-]{20,}/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["AWS access key", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ["Stripe key", /\b(?:sk|rk)_live_[0-9A-Za-z]{20,}/],
  ["Resend key", /\bre_[A-Za-z0-9]{8}_[A-Za-z0-9]{20,}/],
  ["Mem0 key", /\bm0-[A-Za-z0-9]{30,}/],
  ["Twilio key", /\bSK[0-9a-f]{32}\b/],
  ["Private key", /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
  [
    "Database URL with a password",
    /\bpostgres(?:ql)?:\/\/[^:\s/]+:(?!postgres@)[^@\s]{8,}@[^\s]*neon\.tech/,
  ],
]

// Files that hold shapes on purpose: this check's own test, and lockfiles' integrity hashes.
const SKIP = [
  /^pnpm-lock\.yaml$/,
  /^scripts\/check-secrets\.mjs$/,
  /^scripts\/check-secrets\.test\.mjs$/,
  /\.(png|jpg|jpeg|gif|webp|ico|woff2?|ttf|pdf|zip)$/i,
]

/** What a text holds that looks like a key: one finding per line, with the pattern's name. */
export function findSecrets(text) {
  const found = []
  text.split("\n").forEach((line, index) => {
    for (const [name, pattern] of PATTERNS)
      if (pattern.test(line)) {
        found.push({ line: index + 1, name })
        break
      }
  })
  return found
}

/** A line of .env.example that sets a value: it lists names, and comments say what each one is. */
export function envExampleValues(text) {
  return text
    .split("\n")
    .map((line, index) => ({ line: index + 1, text: line.trim() }))
    .filter(
      ({ text }) =>
        text && !text.startsWith("#") && !/^[A-Z][A-Z0-9_]*=$/.test(text)
    )
}

function main() {
  const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
    .split("\0")
    .filter((file) => file && !SKIP.some((skip) => skip.test(file)))
  const problems = []
  for (const file of files) {
    let text
    try {
      text = readFileSync(file, "utf8")
    } catch {
      continue
    }
    for (const { line, name } of findSecrets(text))
      problems.push(`${file}:${line}: looks like a ${name}`)
  }
  for (const { line } of envExampleValues(readFileSync(".env.example", "utf8")))
    problems.push(`.env.example:${line}: sets a value; it lists names only`)
  if (problems.length) {
    console.error(
      `check-secrets: ${problems.length} finding(s). Remove the value, and revoke it if it was a real key:`
    )
    for (const problem of problems) console.error(`  ${problem}`)
    process.exit(1)
  }
  console.log(
    `check-secrets: ${files.length} files, no key, token or private key; .env.example lists names only.`
  )
}

if (import.meta.url === `file://${process.argv[1]}`) main()
