import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import os from "node:os";

import { gatherProjectIndex } from "./project-index.js";
import { requestTopFiles } from "./request-codex.js";
import { copyToClipboard } from "./clipboard.js";
import { buildFallbackXml } from "./fallback.js";

const DEFAULT_MAX_FILES = 6;
const DEFAULT_MAX_TOKENS = 12000;

function parseArgs(argv) {
  const args = { maxFiles: DEFAULT_MAX_FILES, maxTokens: DEFAULT_MAX_TOKENS };
  for (let i = 0; i < argv.length; i += 1) {
    const current = argv[i];
    if (current === "--max-files" && argv[i + 1]) {
      args.maxFiles = Number.parseInt(argv[++i], 10);
      continue;
    }
    if (current === "--max-tokens" && argv[i + 1]) {
      args.maxTokens = Number.parseInt(argv[++i], 10);
      continue;
    }
    if (current === "--debug") {
      args.debug = true;
      continue;
    }
  }
  return args;
}

function ensureCacheDir() {
  const dir = join(os.homedir(), ".codetop");
  mkdirSync(dir, { recursive: true });
  return dir;
}

export async function run() {
  const args = parseArgs(process.argv.slice(2));
  const cwd = process.cwd();

  const index = await gatherProjectIndex({
    root: cwd,
    maxTokens: args.maxTokens,
    debug: args.debug,
  });

  const prompt = [
    `You are Codex. Given the repository summary below, pick the ${args.maxFiles} most critical source files an engineer should read first.`,
    "Prioritise files that define the main workflows, client interactions, or runtime behaviour.",
    "Return the answer as XML with the following schema:",
    '<topFiles repo="{repoName}" maxTokens="{maxTokens}" generatedAt="{ISO8601}">',
    '  <file path="relative/path.rs" reason="why it matters" score="0.0-1.0" tokens="approx token cost"/>',
    "</topFiles>",
    "Provide exactly one <file> element per selected file. Do not include code blocks or extra prose.",
    "",
    "--- Repository summary ---",
    index.summary,
  ].join("\n");

  let response;
  try {
    response = await requestTopFiles({
      instructions: prompt,
      maxFiles: args.maxFiles,
    });
  } catch (error) {
    if (args.debug) {
      console.warn("Codex request failed:", error);
    }
  }

  const xml = response?.trim() && response.trim().startsWith("<")
    ? response.trim()
    : buildFallbackXml({
        files: index.candidateFiles.slice(0, args.maxFiles),
        repoName: index.repoName,
        maxTokens: args.maxTokens,
      });

  const cacheDir = ensureCacheDir();
  const outputPath = resolve(cacheDir, "latest.xml");
  writeFileSync(outputPath, `${xml}\n`, "utf8");
  copyToClipboard(xml);

  console.log(`Saved XML to ${outputPath}`);
  console.log("Clipboard updated with selected files.");

  if (args.debug && !response) {
    console.log("Fell back to heuristic selection.");
  }
}
