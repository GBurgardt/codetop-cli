function escapeAttr(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function buildFallbackXml({ files, repoName, maxTokens }) {
  const now = new Date().toISOString();
  const lines = [
    `<topFiles repo="${escapeAttr(repoName)}" maxTokens="${escapeAttr(maxTokens)}" generatedAt="${escapeAttr(now)}" source="heuristic">`,
  ];
  for (const file of files) {
    const reason = `Heuristic: ranked by size (${file.size} bytes, ${file.lines || "?"} lines)`;
    const score = (file.score || 0).toFixed(3);
    const tokens = file.tokens || Math.round(file.size / 4);
    lines.push(
      `  <file path="${escapeAttr(file.path)}" reason="${escapeAttr(reason)}" score="${escapeAttr(score)}" tokens="${escapeAttr(tokens)}" />`
    );
  }
  lines.push("</topFiles>");
  return lines.join("\n");
}
