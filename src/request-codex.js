function extractText(result) {
  if (result == null) {
    return "";
  }
  if (typeof result === "string") {
    return result;
  }
  if (typeof result === "object") {
    if (typeof result.final_output === "string") {
      return result.final_output;
    }
    if (typeof result.finalOutput === "string") {
      return result.finalOutput;
    }
    if (typeof result.output === "string") {
      return result.output;
    }
    if (Array.isArray(result.messages)) {
      const assistant = [...result.messages]
        .reverse()
        .find((item) => item?.role === "assistant" && typeof item?.content === "string");
      if (assistant) {
        return assistant.content;
      }
    }
    if (Array.isArray(result.responses)) {
      const last = result.responses[result.responses.length - 1];
      if (last && typeof last === "string") {
        return last;
      }
      if (last?.content) {
        return Array.isArray(last.content)
          ? last.content.map((chunk) => chunk.text || "").join("")
          : String(last.content);
      }
    }
  }
  return typeof result === "object" ? JSON.stringify(result) : String(result);
}

export async function requestTopFiles({ instructions }) {
  let Codex;
  try {
    ({ Codex } = await import("@openai/codex-sdk"));
  } catch (error) {
    throw new Error(
      "Unable to load @openai/codex-sdk. Install it with `npm install @openai/codex-sdk` and ensure it is available in this project."
    );
  }

  const codex = new Codex();
  const thread = codex.startThread();
  const result = await thread.run(instructions);
  return extractText(result);
}
