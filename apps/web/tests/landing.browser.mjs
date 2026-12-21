// Run after "bun run build" in apps/web. Reads the production output directly.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright-core";

const origin = "http://landing.test";
const html = readFileSync(".next/server/app/index.html", "utf8");

test("the static landing page stays within its initial JS budget", () => {
  const scripts = new Set(
    [
      ...html.matchAll(
        /<script\b([^>]*?)src="\/_next\/(static\/[^"?]+\.js)[^"]*"([^>]*)>/gi
      ),
    ]
      .filter(([, before, , after]) => !/\bnomodule\b/i.test(before + after))
      .map(([, , path]) => path)
  );
  assert.ok(scripts.size, "Expected production Next.js scripts");
  let bytes = 0;
  for (const path of scripts) {
    bytes += gzipSync(readFileSync(`.next/${path}`)).length;
  }
  assert.ok(bytes < 300 * 1024, `Initial JS is ${bytes} bytes gzipped`);
});

test("mobile walkthrough fits before hydration and animates after it", async (t) => {
  const browser = await chromium.launch({
    channel: "chrome",
    chromiumSandbox: true,
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 412, height: 900 } });
  page.setDefaultTimeout(8000);
  const scripts = Promise.withResolvers();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/auth/me"))
      return route.fulfill({ status: 401 });
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/")
      return route.fulfill({ contentType: "text/html", body: html });
    if (!url.pathname.startsWith("/_next/static/")) return route.abort();
    if (url.pathname.endsWith(".js")) await scripts.promise;
    return route.fulfill({ path: url.pathname.replace("/_next/", ".next/") });
  });
  await page.goto(origin, { waitUntil: "commit" });
  const answer = page
    .locator(".ob-stage p")
    .filter({ hasText: "Each upload writes" });
  await answer.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".hero-enter-3").evaluate(async (element) => {
    await Promise.all(
      element.getAnimations().map((animation) => animation.finished)
    );
  });
  const before = await answer.boundingBox();
  assert.ok(before && before.x >= 0 && before.x + before.width <= 412);
  scripts.resolve();
  await page.locator('.ob-stage [data-layout="compact"]').waitFor();
  assert.deepEqual(await answer.boundingBox(), before);
  assert.equal(
    await page.locator("#features .ss-stage, #about .ss-stage").count(),
    0
  );
  const canvas = page.locator(".hero-bg canvas");
  const first = await canvas.evaluate((el) => el.toDataURL());
  await page.waitForFunction(
    (frame) => document.querySelector(".hero-bg canvas").toDataURL() !== frame,
    first
  );
  await page.getByRole("button", { name: "Pause product walkthrough" }).click();
  await page.getByRole("button", { name: "Play product walkthrough" }).click();
  await page.locator('.ob-stage [data-target="cite-1"]').waitFor();
  for (const selector of [".fb-tile", ".arch-diagram-bg"]) {
    for (const tile of await page.locator(selector).all()) {
      await tile.scrollIntoViewIfNeeded();
      await tile.locator(".ss-stage").waitFor();
    }
  }
  assert.equal(await page.locator("#features .ss-stage").count(), 5);
  assert.equal(await page.locator("#about .ss-stage").count(), 1);
  assert.deepEqual(errors, []);
});
