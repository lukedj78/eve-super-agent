// The wire contract between apps/web and apps/agent: eve's own types, re-exported so it is defined
// once. Never redefine a parallel set here. Types only, so importing this adds nothing to a bundle.
export type {
  AgentInfoResult,
  ClientSessionState,
  EveMessage,
  EveMessagePart,
  SendTurnInput,
  SessionEvent,
  SessionSnapshot,
  SessionStreamEvent,
} from "eve/client";
