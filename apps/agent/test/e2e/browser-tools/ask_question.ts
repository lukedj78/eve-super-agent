import { askQuestion } from "eve/tools/ask_question"

// eve's own question tool, so the browser tests can see a question in the chat (B8), as the product's agent asks it
// (`agent/tools/ask_question.ts`).
export default askQuestion
