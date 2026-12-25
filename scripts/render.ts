import { chromium, type Page } from "playwright";
import { build } from "esbuild";
import { spawn, execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { once } from "node:events";

// Usage: tsx render.ts [fromFrame toFrame | mux]
// A full render starts clean so stale audio or video parts are never reused.
if (process.argv.length === 2) rmSync("out", { recursive: true, force: true });
mkdirSync("out", { recursive: true });

async function open() {
  const bundle = await build({ entryPoints: ["src/visual.ts"], bundle: true, write: false, format: "iife" });
  const browser = await chromium.launch();
  const page: Page = await browser.newPage();
  await page.setContent("<!doctype html><body></body>");
  await page.addScriptTag({ content: bundle.outputFiles[0]!.text });
  const info = await page.evaluate(() => (window as any).prepare() as Promise<{ frames: number; wav: string }>);
  if (!existsSync("out/music.wav")) writeFileSync("out/music.wav", Buffer.from(info.wav, "base64"));
  return { browser, page, frames: info.frames };
}

async function part(from: number, to: number) {
  const { browser, page, frames } = await open();
  to = Math.min(to, frames);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", "30", "-i", "-",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p", `out/part${String(from).padStart(5, "0")}.mp4`], { stdio: ["pipe", "inherit", "inherit"] });
  for (let f = Math.max(0, from - 15); f < from; f++) await page.evaluate((n) => (window as any).warm(n), f);
  for (let f = from; f < to; f++) {
    const b64 = await page.evaluate((n) => (window as any).frame(n) as string, f);
    if (!ff.stdin.write(Buffer.from(b64, "base64"))) await once(ff.stdin, "drain");
  }
  ff.stdin.end();
  await once(ff, "close");
  await browser.close();
  console.log("done", from, to, "of", frames);
}

function mux() {
  const list = execFileSync("sh", ["-c", "ls out/part*.mp4"]).toString().trim().split("\n");
  writeFileSync("out/list.txt", list.map((p) => `file '${p.slice(4)}'`).join("\n"));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "out/list.txt", "-i", "out/music.wav",
    "-c:v", "copy", "-af", "volume=-1.5dB", "-c:a", "aac", "-b:a", "192k", "-shortest", "out/zayora-music.mp4"]);
}

const [a, b] = process.argv.slice(2);
if (a === "mux") mux();
else await part(Number(a ?? 0), Number(b ?? 1e9));
if (a === undefined) mux();
