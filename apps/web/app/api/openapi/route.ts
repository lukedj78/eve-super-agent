import { NextResponse } from "next/server"

import { openApi, TASKS_API } from "@/lib/api/spec"
import work from "@/messages/screens/work.en.json"

// The tasks API's OpenAPI description, as the API docs page's Download spec saves it. It holds no data, only the shape,
// in English (a route handler has no locale).
export function GET() {
  const summaries = Object.fromEntries(
    TASKS_API.map((endpoint) => [
      endpoint.id,
      work.E2.operations[endpoint.id].summary,
    ])
  ) as Parameters<typeof openApi>[0]
  return NextResponse.json(openApi(summaries), {
    headers: {
      "content-disposition": 'attachment; filename="eve-tasks-api.json"',
    },
  })
}
