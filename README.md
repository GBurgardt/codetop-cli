# codetop

CLI helper that asks Codex to scan the current workspace, pick the most relevant files, and copy the result as XML to your clipboard.

## Install

```
npm install -g .
```

You need a Codex-compatible API key in `OPENAI_API_KEY` (or whatever the SDK expects), and `codex` must have access to your repo.

## Usage

```
codetop --max-files 6 --max-tokens 12000
```

The tool gathers a lightweight index of the repo, prompts Codex for the top files, saves the response to `~/.codetop/latest.xml`, and copies it to the clipboard. If the Codex call fails, it falls back to a size-based ranking so you still get something usable.
