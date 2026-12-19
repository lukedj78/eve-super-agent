import { askQuestion } from "eve/tools/ask_question"

// A question back to the person (B8, US-1): when Eve cannot go on well without their choice, it asks one focused
// question with two or three options, and the turn waits for the answer. The web draws it as the question card, a
// channel as its own question; where no one can answer (a schedule, a webhook) the tool says so and Eve goes on with
// its best judgment. Nothing happens on its own, so it asks nobody for approval.
export default askQuestion
