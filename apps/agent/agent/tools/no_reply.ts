import { noReply } from "eve/tools/no_reply"

// Staying quiet (I1, I7): on a channel, a message meant for the team rather than for Eve gets no answer. Any text the
// model writes is posted, so it ends the turn with this tool instead of saying it has nothing to add.
export default noReply
