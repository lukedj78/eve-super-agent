import { defineAgent } from "eve";

export default defineAgent({
  // Default model through the Vercel AI Gateway. The provider choice (Anthropic key if present,
  // else the Gateway, optionally OpenCode Go) is resolved here with defineDynamic in task T-21.
  model: "anthropic/claude-sonnet-5.5",
  // eve hands the model bash, file tools and web_fetch unless told otherwise. This product never
  // declared a shell or a filesystem, so every default tool is off. Add one back only with a
  // comment saying why. The catalog tools (eve__search, eve__tool, eve__skill) stay.
  defaultTools: false,
});
