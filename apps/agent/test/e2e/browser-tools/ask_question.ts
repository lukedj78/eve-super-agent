import { askQuestion } from "eve/tools/ask_question"

// eve's own question tool, so the browser tests can see a question in the chat (B8). The product's agent does not
// offer it yet: asking questions is part of the agent's wiring (roadmap P-8).
export default askQuestion
