// The tasks API as the API docs page (E2) shows it and as /api/openapi serves it: one description, so the page, the
// downloaded spec and the routes in app/api/tasks cannot drift apart unnoticed (the e2e test calls every example).
// Summaries are words for people and live in messages (Screens.E2.endpoints.<id>).

export type SpecEndpoint = {
  id: "list" | "create" | "get" | "update" | "delete"
  method: "GET" | "POST" | "PATCH" | "DELETE"
  path: string
  /** An example body, as JSON text. */
  request?: string
  status: number
  /** An example answer, as JSON text; absent when there is none (204). */
  response?: string
}

const TASK = {
  id: "3f2b8c1e-5a4d-4e1b-9c7a-2d6e0f1a8b93",
  title: "Review the pricing page copy",
  notes: null,
  status: "open",
  due: "2026-12-19",
  owner: { type: "agent" },
  created_by: { type: "person", id: "Zq4hT8mWb2", name: "Maya Rossi" },
  created_at: "2026-12-17T09:12:00.000Z",
  completed_at: null,
}

const json = (value: unknown) => JSON.stringify(value, null, 2)

export const TASKS_API: readonly SpecEndpoint[] = [
  {
    id: "list",
    method: "GET",
    path: "/api/tasks",
    status: 200,
    response: json({ tasks: [TASK] }),
  },
  {
    id: "create",
    method: "POST",
    path: "/api/tasks",
    request: json({
      title: "Review the pricing page copy",
      due: "2026-12-19",
      owner: "agent",
    }),
    status: 201,
    response: json(TASK),
  },
  {
    id: "get",
    method: "GET",
    path: "/api/tasks/{id}",
    status: 200,
    response: json(TASK),
  },
  {
    id: "update",
    method: "PATCH",
    path: "/api/tasks/{id}",
    request: json({ status: "done" }),
    status: 200,
    response: json({
      ...TASK,
      status: "done",
      completed_at: "2026-12-18T16:40:00.000Z",
    }),
  },
  { id: "delete", method: "DELETE", path: "/api/tasks/{id}", status: 204 },
]

const taskSchema = {
  type: "object",
  required: [
    "id",
    "title",
    "notes",
    "status",
    "due",
    "owner",
    "created_by",
    "created_at",
    "completed_at",
  ],
  properties: {
    id: { type: "string" },
    title: { type: "string", maxLength: 200 },
    notes: { type: ["string", "null"], maxLength: 2000 },
    status: { enum: ["open", "done"] },
    due: { type: ["string", "null"], format: "date" },
    owner: { $ref: "#/components/schemas/Who" },
    created_by: { $ref: "#/components/schemas/Who" },
    created_at: { type: "string", format: "date-time" },
    completed_at: { type: ["string", "null"], format: "date-time" },
  },
}

const write = (required: string[]) => ({
  type: "object",
  required,
  properties: {
    title: { type: "string", maxLength: 200 },
    notes: { type: ["string", "null"], maxLength: 2000 },
    due: {
      type: ["string", "null"],
      format: "date",
      description: "A day, YYYY-MM-DD; null for none.",
    },
    owner: {
      type: ["string", "null"],
      description:
        "A member's user id, \"agent\" for Eve, or null for nobody. A person's own task when left out.",
    },
    ...(required.length ? {} : { status: { enum: ["open", "done"] } }),
  },
})

const errors = {
  "400": {
    description: 'A field is wrong: { "error": "invalid", "field": "due" }',
  },
  "401": { description: "Not signed in, or not in a workspace." },
  "403": { description: "A write sent from another site." },
}

/** The OpenAPI 3.1 description of the tasks API, summaries in the given words. */
export function openApi(
  summaries: Record<SpecEndpoint["id"], string>,
  version = "1.0.0"
) {
  const op = (id: SpecEndpoint["id"], extra: Record<string, unknown>) => ({
    operationId: id,
    summary: summaries[id],
    ...extra,
  })
  const id = {
    name: "id",
    in: "path",
    required: true,
    schema: { type: "string" },
  }
  const task = {
    "application/json": { schema: { $ref: "#/components/schemas/Task" } },
  }
  return {
    openapi: "3.1.0",
    info: {
      title: "Eve tasks API",
      version,
      description:
        "The workspace's task list, shared by its people and Eve. Calls use the session cookie of a signed-in member; the workspace is the one the session is active in.",
    },
    security: [{ session: [] }],
    paths: {
      "/api/tasks": {
        get: op("list", {
          parameters: [
            {
              name: "status",
              in: "query",
              schema: { enum: ["all", "open", "done"], default: "all" },
            },
          ],
          responses: {
            "200": {
              description: "Open tasks first by day, then the done ones.",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      tasks: {
                        type: "array",
                        items: { $ref: "#/components/schemas/Task" },
                      },
                    },
                  },
                },
              },
            },
            ...errors,
          },
        }),
        post: op("create", {
          requestBody: {
            required: true,
            content: { "application/json": { schema: write(["title"]) } },
          },
          responses: {
            "201": { description: "Added.", content: task },
            ...errors,
          },
        }),
      },
      "/api/tasks/{id}": {
        get: op("get", {
          parameters: [id],
          responses: {
            "200": { description: "The task.", content: task },
            "404": { description: "No such task in this workspace." },
            ...errors,
          },
        }),
        patch: op("update", {
          parameters: [id],
          requestBody: {
            required: true,
            content: { "application/json": { schema: write([]) } },
          },
          responses: {
            "200": { description: "Changed.", content: task },
            "404": { description: "No such task in this workspace." },
            ...errors,
          },
        }),
        delete: op("delete", {
          parameters: [id],
          responses: {
            "204": { description: "Deleted." },
            "404": { description: "No such task in this workspace." },
            ...errors,
          },
        }),
      },
    },
    components: {
      securitySchemes: {
        session: {
          type: "apiKey",
          in: "cookie",
          name: "better-auth.session_token",
        },
      },
      schemas: {
        Task: taskSchema,
        Who: {
          oneOf: [
            { type: "null" },
            {
              type: "object",
              required: ["type"],
              properties: { type: { const: "agent" } },
            },
            {
              type: "object",
              required: ["type", "id", "name"],
              properties: {
                type: { const: "person" },
                id: { type: "string" },
                name: { type: "string" },
              },
            },
          ],
        },
      },
    },
  }
}
