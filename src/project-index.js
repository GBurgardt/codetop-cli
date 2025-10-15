import { readdir, stat, readFile } from "node:fs/promises";
import { join, relative, basename, extname } from "node:path";

const IGNORED_DIRS = new Set([
  ".git",
  ".svn",
  ".hg",
  "node_modules",
  "target",
  "build",
  "dist",
  ".venv",
  "venv",
  ".direnv",
  ".idea",
  ".vscode",
  "__pycache__",
  "coverage",
  ".nyc_output",
  "tmp",
  "temp",
]);

const IGNORED_FILES = new Set([
  ".DS_Store",
  "Thumbs.db",
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
]);

const TEXT_EXTENSIONS = new Set([
  ".rs",
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
  ".json5",
  ".yaml",
  ".yml",
  ".toml",
  ".ini",
  ".cfg",
  ".py",
  ".rb",
  ".go",
  ".java",
  ".kt",
  ".swift",
  ".c",
  ".cc",
  ".cpp",
  ".h",
  ".hpp",
  ".md",
  ".txt",
  ".sql",
  ".sh",
  ".bash",
  ".zsh",
  ".fish",
  ".gradle",
  ".cs",
  ".php",
  ".scala",
  ".lua",
  ".cmake",
  ".zig",
  ".dart",
  ".scss",
  ".css",
  ".html",
  ".svelte",
  ".astro",
  ".glsl",
  ".wgsl",
]);

const MAX_BYTES_FOR_SNIPPET = 8_192;
const MAX_BYTES_FOR_LINE_COUNT = 256_000;

function shouldIgnoreDir(name) {
  return IGNORED_DIRS.has(name) || name.startsWith(".");
}

function shouldIgnoreFile(name) {
  return IGNORED_FILES.has(name);
}

function isProbablyText(name) {
  const ext = extname(name).toLowerCase();
  return TEXT_EXTENSIONS.has(ext);
}

function estimateTokens(bytes) {
  return Math.max(1, Math.round(bytes / 4));
}

async function walkDirectory(root, dir = ".") {
  const absoluteDir = join(root, dir);
  let entries = [];
  try {
    entries = await readdir(absoluteDir, { withFileTypes: true });
  } catch {
    return [];
  }

  const results = [];
  for (const entry of entries) {
    const name = entry.name;
    if (entry.isDirectory()) {
      if (shouldIgnoreDir(name)) {
        continue;
      }
      const nested = await walkDirectory(root, join(dir, name));
      results.push(...nested);
    } else if (entry.isFile()) {
      if (shouldIgnoreFile(name)) {
        continue;
      }
      const fileRel = join(dir, name);
      const absolute = join(root, fileRel);
      let fileStat;
      try {
        fileStat = await stat(absolute);
      } catch {
        continue;
      }
      const size = fileStat.size;
      const info = {
        path: fileRel,
        size,
        tokens: estimateTokens(size),
        snippet: "",
        lines: 0,
        score: 0,
      };

      if (isProbablyText(name)) {
        if (size <= MAX_BYTES_FOR_LINE_COUNT) {
          try {
            const content = await readFile(absolute, "utf8");
            info.lines = content.split(/\r?\n/).length;
            info.snippet = content.slice(0, MAX_BYTES_FOR_SNIPPET).replace(/\s+/g, " ").trim();
          } catch {
            info.snippet = "(unable to read file)";
          }
        } else {
          info.lines = Math.round(size / 60);
          info.snippet = "(large text file; snippet omitted)";
        }
      } else {
        info.snippet = "(binary or non-text file)";
        info.lines = 0;
      }

      const depth = fileRel.split("/").length;
      const ext = extname(name).toLowerCase();
      const extWeight = ext === ".rs" ? 2 : ext === ".ts" ? 1.5 : 1;
      info.score =
        extWeight * Math.log1p(info.lines || size / 80) * (1 + depth * 0.05);
      results.push(info);
    }
  }
  return results;
}

export async function gatherProjectIndex({ root, maxTokens, debug = false }) {
  const files = await walkDirectory(root);
  const repoName = basename(root);
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);

  const candidateFiles = files
    .filter((file) => file.snippet && !file.snippet.startsWith("(binary"))
    .sort((a, b) => b.score - a.score);

  const maxSummaryChars = Math.max(4_000, maxTokens * 4);
  const summaryLines = [
    `Repo: ${repoName}`,
    `Root: ${root}`,
    `Files scanned: ${files.length}`,
    `Total size: ${totalBytes} bytes`,
    "",
    "Key files (top sample):",
  ];

  for (const file of candidateFiles.slice(0, 60)) {
    const line = `- ${file.path} | ${file.lines || "?"} lines | ${file.size} bytes | ${file.snippet.slice(0, 200)}`;
    summaryLines.push(line);
    if (summaryLines.join("\n").length > maxSummaryChars) {
      break;
    }
  }

  if (debug) {
    summaryLines.push("", "--- DEBUG ---", JSON.stringify(candidateFiles[0], null, 2));
  }

  return {
    repoName,
    summary: summaryLines.join("\n"),
    candidateFiles,
  };
}
