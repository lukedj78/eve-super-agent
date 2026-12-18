import manifest from "../manifest.ts"
import { quietOnGreeting } from "../../lib/evals.ts"

// With the module on, a greeting gets an answer and none of the module's tools runs.
export default quietOnGreeting(manifest)
