// Run only at static build time. Serve the just-built files to Chromium in memory.
import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";
const out = fileURLToPath(new URL("../.pages-build/out/", import.meta.url));
const base = "https://shahriardeep.github.io/resume-portfolio-collection/";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  const p = await browser.newPage({ reducedMotion: "reduce" });
  await p.route("**/*", async (route) => {
    const url = route.request().url();
    if (!url.startsWith(base)) return route.abort();
    const file = path.resolve(
      out,
      new URL(url).pathname.slice(new URL(base).pathname.length) ||
        "index.html",
    );
    if (!file.startsWith(out)) return route.abort();
    return route.fulfill({ path: file });
  });
  await p.goto(base + "?resume=1&design=Nordic&theme=dark", {
    waitUntil: "networkidle",
  });
  await p.locator(".cvscreen.evening").waitFor();
  await p.emulateMedia({ media: "print" });
  await p.evaluate(() => document.fonts.ready);
  await p.locator(".cvprint").waitFor();
  await p.pdf({
    path: path.join(out, "Shams-Mohammad-Nasif-CV.pdf"),
    format: "A4",
    preferCSSPageSize: true,
    printBackground: true,
    tagged: true,
  });
} finally {
  await browser.close();
}
