#!/usr/bin/env bash
# Puts the app's variables on the Vercel project and pulls them for local work, then applies the database migrations.
#
#   cd eve-super-agent && git pull && bash scripts/setup-env.sh
#
# Secrets never go through chat, arguments or the repository: BETTER_AUTH_SECRET is generated here and goes to Vercel on
# stdin; the Resend key is read without echo. They reach Production, Preview and Development (sensitive where Vercel
# allows it) and apps/web/.env.local (git-ignored, read by `next dev`).
#
# Steps (each can be skipped): the auth secret, the email sender, the Resend key, the model keys, the local pull, the
# migrations. Model keys: Anthropic's and OpenCode Go's, each optional; on Vercel the AI Gateway needs no key (the
# project's own OIDC token), so a deployment with neither still answers through the Gateway (apps/agent/agent/lib/models.ts).
# Options: --from ADDRESS  the email sender (default: Resend's test sender, which delivers to the account owner only)
#          --no-resend     do not ask for a Resend key (sign-in codes are then printed to the server console)
#          --no-models     do not ask for model keys
#          --no-migrate    do not apply the migrations
set -euo pipefail

FROM="Eve <onboarding@resend.dev>"
TARGETS=(production preview development)
do_resend=1
do_models=1
do_migrate=1
while [ $# -gt 0 ]; do
  case "$1" in
    --from) FROM="${2:?--from wants an address}"; shift ;;
    --no-resend) do_resend=0 ;;
    --no-models) do_models=0 ;;
    --no-migrate) do_migrate=0 ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
  shift
done

[ -f pnpm-workspace.yaml ] || cd "$(dirname "$0")/.."
[ -f pnpm-workspace.yaml ] || { echo "Run it from the eve-super-agent repository." >&2; exit 1; }
[ -f .vercel/project.json ] || vercel link --yes --project eve-super-agent --scope luca-di-gerlandos-projects

existing="$(vercel env ls 2>/dev/null || true)"
has() { printf '%s' "$existing" | grep -qE "^ *$1 "; }

if has BETTER_AUTH_SECRET; then
  echo "BETTER_AUTH_SECRET is already on Vercel: kept."
else
  for t in "${TARGETS[@]}"; do
    openssl rand -base64 32 | tr -d '\n' | vercel env add BETTER_AUTH_SECRET "$t" --sensitive --force >/dev/null
  done
  echo "BETTER_AUTH_SECRET generated and set (Production, Preview, Development)."
fi

for t in "${TARGETS[@]}"; do
  printf '%s' "$FROM" | vercel env add EMAIL_FROM "$t" --no-sensitive --force >/dev/null
done
echo "EMAIL_FROM set to: $FROM"

if [ "$do_resend" = 1 ]; then
  printf 'Paste the Resend API key for this project (hidden), or press Enter to skip: '
  IFS= read -rs KEY
  echo
  KEY="${KEY//[[:space:]]/}"
  if [ -n "$KEY" ]; then
    for t in "${TARGETS[@]}"; do
      printf '%s' "$KEY" | vercel env add RESEND_API_KEY "$t" --sensitive --force >/dev/null
    done
    echo "RESEND_API_KEY set (Production, Preview, Development)."
  else
    echo "No key: sign-in codes will be printed to the server console, outside production."
  fi
  unset KEY
fi

# Model keys: read without echo, sent on stdin, sensitive. One already on Vercel is kept unless replaced here.
if [ "$do_models" = 1 ]; then
  for name in ANTHROPIC_API_KEY OPENCODE_API_KEY; do
    if has "$name"; then
      printf '%s is already on Vercel. Paste a new one to replace it (hidden), or press Enter to keep it: ' "$name"
    else
      printf 'Paste %s (hidden), or press Enter to skip: ' "$name"
    fi
    IFS= read -rs KEY
    echo
    KEY="${KEY//[[:space:]]/}"
    if [ -n "$KEY" ]; then
      for t in "${TARGETS[@]}"; do
        printf '%s' "$KEY" | vercel env add "$name" "$t" --sensitive --force >/dev/null
      done
      echo "$name set (Production, Preview, Development)."
    fi
    unset KEY
  done
fi

vercel env pull apps/web/.env.local --yes >/dev/null
# Locally the app is on port 3000; the Neon integration only sets DATABASE_URL, so the auth URL is ours.
grep -q '^BETTER_AUTH_URL=' apps/web/.env.local || printf 'BETTER_AUTH_URL=http://localhost:3000\n' >> apps/web/.env.local
echo "Pulled the variables into apps/web/.env.local (git-ignored)."

host="$(grep -E '^PGHOST=' apps/web/.env.local | head -1 | cut -d= -f2- | tr -d '"')"
case "$host" in
  *eu-central-1*) echo "Database region OK: $host" ;;
  *) echo "WARNING: the database host is not in eu-central-1 ($host). The region cannot be changed: recreate it." >&2 ;;
esac

if [ "$do_migrate" = 1 ]; then
  set -a
  # shellcheck disable=SC1091
  . apps/web/.env.local
  set +a
  pnpm --filter @eve-super-agent/db db:migrate
  pnpm --filter @eve-super-agent/db db:status
fi
echo "Done."
