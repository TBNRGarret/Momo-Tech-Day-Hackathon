// Renders the submission PDFs from the HTML sources in this folder:
//   deck.html  -> ../Cognitive-Shield.pdf            (10 slides, 16:9)
//   guide.html -> ../HUONG-DAN-SU-DUNG-A4.pdf        (1 A4 page)
// Slide previews (PNG) go to work/slides-preview/ (git-ignored). Run: node docs/deliverables/build/render.cjs
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");
const here = __dirname;
const preview = path.join(here, "..", "..", "..", "work", "slides-preview");
const url = (f) => "file:///" + path.join(here, f).replace(/\\/g, "/");

(async () => {
  fs.mkdirSync(preview, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

  await page.goto(url("deck.html"));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  const slides = await page.locator(".slide").all();
  for (let i = 0; i < slides.length; i++) await slides[i].screenshot({ path: path.join(preview, `slide-${String(i + 1).padStart(2, "0")}.png`) });
  const overflow = await page.evaluate(() => [...document.querySelectorAll(".slide")].flatMap((s, i) =>
    [...s.querySelectorAll("li, p, td, .node, h1")].filter((el) => {
      const r = el.getBoundingClientRect(), b = s.getBoundingClientRect();
      return r.bottom > b.bottom - 60 || el.scrollWidth > el.clientWidth + 1;
    }).map((el) => `slide ${i + 1}: ${el.tagName} "${el.textContent.trim().slice(0, 50)}"`)));
  console.log(overflow.length ? overflow.join("\n") : "deck: no overflow");
  await page.pdf({ path: path.join(here, "..", "Cognitive-Shield.pdf"), width: "1280px", height: "720px", printBackground: true, preferCSSPageSize: true });
  console.log("deck:", slides.length, "slides");

  await page.goto(url("guide.html"));
  await page.evaluate(() => document.fonts.ready);
  const guidePdf = path.join(here, "..", "HUONG-DAN-SU-DUNG-A4.pdf");
  await page.pdf({ path: guidePdf, format: "A4", printBackground: true, preferCSSPageSize: true });
  const pages = (fs.readFileSync(guidePdf, "latin1").match(/\/Type\s*\/Page(?!s)/g) || []).length;
  console.log("guide:", pages, "page(s)", pages === 1 ? "" : " <-- must be 1");
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.screenshot({ path: path.join(preview, "guide.png"), fullPage: true });
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
