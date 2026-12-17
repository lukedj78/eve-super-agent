import { toNextJsHandler } from "better-auth/next-js"

import { getAuth } from "@/lib/auth"

// Better Auth's endpoints: sign-in by passkey or email code, sessions, workspaces (organizations). The instance is
// built on the first request, never on import (`next build` has no database or secret).
export const GET = (request: Request) => toNextJsHandler(getAuth()).GET(request)
export const POST = (request: Request) => toNextJsHandler(getAuth()).POST(request)
