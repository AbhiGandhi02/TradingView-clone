import { chromium } from "playwright";

const OUT = "scripts/shots";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 820 } });
const errors = [];
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));

await page.goto("http://localhost:5173", { waitUntil: "networkidle" });
await page.waitForSelector("canvas", { timeout: 15000 });
await sleep(3500); // let candles + quotes load

await page.screenshot({ path: `${OUT}/01-initial.png` });

// Chart area bounding box (the chart sits between the toolbars).
const chartBox = await page.evaluate(() => {
  const c = document.querySelector(".relative.flex-1 canvas");
  const r = c.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
});

// --- Add an SMA indicator ---
await page.click('button:has-text("Indicators")');
await sleep(400);
await page.getByText("Moving Average (SMA 50)", { exact: true }).click({ force: true });
await sleep(300);
await page.getByText("Moving Average (SMA 20)", { exact: true }).click({ force: true });
await sleep(400);
await page.keyboard.press("Escape");
await sleep(500);
await page.screenshot({ path: `${OUT}/02-indicators.png` });

// --- Draw a trend line ---
await page.click('button[title="Trend Line"]');
await sleep(200);
const p1 = { x: chartBox.x + chartBox.w * 0.25, y: chartBox.y + chartBox.h * 0.6 };
const p2 = { x: chartBox.x + chartBox.w * 0.7, y: chartBox.y + chartBox.h * 0.3 };
await page.mouse.click(p1.x, p1.y);
await sleep(200);
await page.mouse.move(p2.x, p2.y);
await sleep(150);
await page.mouse.click(p2.x, p2.y);
await sleep(500);
await page.screenshot({ path: `${OUT}/03-trendline.png` });

// --- Draw a Fib retracement ---
await page.click('button[title="Fib Retracement"]');
await sleep(200);
const f1 = { x: chartBox.x + chartBox.w * 0.45, y: chartBox.y + chartBox.h * 0.7 };
const f2 = { x: chartBox.x + chartBox.w * 0.8, y: chartBox.y + chartBox.h * 0.25 };
await page.mouse.click(f1.x, f1.y);
await sleep(200);
await page.mouse.move(f2.x, f2.y);
await sleep(150);
await page.mouse.click(f2.x, f2.y);
await sleep(500);
await page.screenshot({ path: `${OUT}/04-fib.png` });

// --- Search for TSLA ---
await page.keyboard.press("/");
await sleep(300);
await page.fill('input[placeholder^="Search symbol"]', "TSLA");
await sleep(900);
await page.screenshot({ path: `${OUT}/05-search.png` });
await page.keyboard.press("Enter");
await sleep(3000);

// --- Switch to line + 1Y ---
await page.click('button[title="Line"]');
await page.click('button:has-text("1Y")');
await sleep(3000);
await page.screenshot({ path: `${OUT}/06-tsla-line-1y.png` });

console.log("CONSOLE ERRORS:", errors.length ? errors : "none");
await browser.close();
