import { spawnSync } from "node:child_process";

export function copyToClipboard(text) {
  if (!text) {
    return;
  }

  if (process.platform === "darwin") {
    spawnSync("pbcopy", { input: text, stdio: "pipe" });
    return;
  }

  const xclip = spawnSync("xclip", ["-selection", "clipboard"], {
    input: text,
    stdio: "pipe",
  });
  if (xclip.status === 0) {
    return;
  }

  spawnSync("wl-copy", { input: text, stdio: "pipe" });
}
