// Run with bun run test:history-browser in apps/web. Requires local Chrome.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { chromium } from "playwright-core";

test("virtual history anchors cursor pages and follows only pinned streams", async (t) => {
  const bundle = execFileSync(
    "bun",
    [
      "build",
      "tests/history.fixture.tsx",
      "--target=browser",
      "--production",
      "--define",
      'process.env.NEXT_PUBLIC_API_URL=""',
    ],
    { encoding: "utf8", maxBuffer: 24 * 1024 * 1024 }
  );
  const browser = await chromium.launch({
    channel: "chrome",
    chromiumSandbox: true,
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 720, height: 640 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(5000);
  const requests = [];
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const gate = Promise.withResolvers();
  const restoring = Promise.withResolvers();
  let holdRestore = false;
  let failOnce = false;
  await page.route("http://history.test/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/")
      return route.fulfill({
        contentType: "text/html",
        body: `<!doctype html>
      <style>body{margin:0;font:16px/24px Arial}[aria-label="Conversation history"]{height:calc(100vh - 40px)}svg{width:18px;height:18px}</style>
      <div id="root"></div>`,
      });
    const after = url.searchParams.get("after");
    requests.push([url.pathname, after, url.searchParams.get("page_size")]);
    if (after) await gate.promise;
    if (holdRestore) await restoring.promise;
    if (after === "9880" && failOnce) {
      failOnce = false;
      return route.fulfill({ status: 503, body: "Temporarily unavailable" });
    }
    const end = after ? Number(after) : 10000;
    return route.fulfill({
      json: {
        items: Array.from({ length: 15 }, (_, i) => ({
          id: String(end - i),
          role: i % 2 ? "user" : "assistant",
          content:
            "Message " + (end - i) + " " + "variable height ".repeat(3 + i * 3),
          feedback: null,
          sources:
            end - i === 10000
              ? [
                  {
                    is_cited: true,
                    citation: 1,
                    document_name: "Test source",
                    chunk_index: 0,
                    score: 1,
                  },
                ]
              : [],
          created_at: "2026-01-01T00:00:00Z",
        })),
        page_info: {
          has_next_page: end > 9880,
          next_cursor: end > 9880 ? String(end - 15) : null,
        },
      },
    });
  });
  await page.goto("http://history.test/");
  await page.addScriptTag({ content: bundle });
  const viewport = page.getByRole("region", { name: "Conversation history" });
  const rows = viewport.getByRole("listitem");
  const bottom = () =>
    page.waitForFunction(() => {
      const el = document.querySelector('[aria-label="Conversation history"]');
      return (
        el &&
        el.scrollHeight > el.clientHeight &&
        el.scrollHeight - el.clientHeight - el.scrollTop <= 1
      );
    });
  const settle = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
          )
        )
    );
  await viewport.getByText(/^Message 10000 /).waitFor();
  await bottom();
  const sources = page.getByRole("button", { name: "1 source" });
  await sources.click();
  await settle();
  const path = "/api/v2/conversations/example/messages";
  assert.deepEqual(requests, [[path, null, "15"]]);
  await page.setViewportSize({ width: 720, height: 430 });
  await bottom();

  await viewport.evaluate((el) => {
    el.scrollTop = 65;
  });
  const anchor = viewport.getByText(/^Message 9986 /);
  await anchor.waitFor();
  await settle();
  const offset = async () => Math.round((await anchor.boundingBox()).y);
  const before = await offset();
  assert.equal(await sources.count(), 0);
  gate.resolve();
  await page.locator('[aria-setsize="30"]').first().waitFor();
  await settle();
  assert.deepEqual(requests, [
    [path, null, "15"],
    [path, "9985", "15"],
  ]);
  assert.equal(await offset(), before);
  await page.getByText("Stream", { exact: true }).click();
  await settle();
  assert.equal(await offset(), before);
  await page.getByText("Bottom", { exact: true }).click();
  await viewport.getByText(/^Streaming /).waitFor();
  await bottom();
  assert.equal(await sources.getAttribute("aria-expanded"), "true");
  const table = viewport.getByRole("table");
  await table.waitFor();
  assert.equal(await table.locator("tbody tr").count(), 16);
  assert.equal(
    await table.locator("td").nth(1).getAttribute("data-label"),
    "Topic"
  );
  const { height: tableHeight, containerHeight } = await table.evaluate(
    (el) => ({
      height: el.offsetHeight,
      containerHeight: el.parentElement.clientHeight,
    })
  );
  assert.ok(tableHeight > 300 && containerHeight >= tableHeight);
  const height = await viewport.evaluate((el) => el.scrollHeight);
  await page.getByText("Stream", { exact: true }).click();
  await settle();
  assert.ok((await viewport.evaluate((el) => el.scrollHeight)) > height);
  await bottom();

  // Move far enough from the live reply to evict three pages. The oldest
  // page has no next cursor, but both directions must still restore on demand.
  for (let pageNumber = 2; pageNumber <= 8; pageNumber++) {
    await viewport.evaluate((el) => {
      el.scrollTop = 65;
    });
    await page
      .locator(`[aria-setsize="${(pageNumber + 1) * 15 + 1}"]`)
      .first()
      .waitFor();
    await settle();
    assert.equal(
      Number(await page.locator("#resident").textContent()),
      Math.min(pageNumber, 5)
    );
  }
  assert.equal(requests.length, 9);
  holdRestore = true;
  await viewport.evaluate((el) => {
    el.scrollTop = el.scrollHeight * 0.76;
  });
  await page
    .locator('[aria-label="Loading message"]')
    .first()
    .waitFor({ state: "attached" });
  await settle();
  const reading = await viewport.evaluate((el) => {
    const row = [...el.querySelectorAll("[data-index]")].find(
      (node) =>
        node.getBoundingClientRect().bottom > el.getBoundingClientRect().top
    );
    return {
      index: Number(row.dataset.index),
      top: row.getBoundingClientRect().top,
    };
  });
  await page.getByText("Stream", { exact: true }).click();
  restoring.resolve();
  const restored = viewport.locator(`[data-index="${reading.index}"]`);
  await restored
    .getByText(new RegExp("^Message " + (9866 + reading.index) + " "))
    .waitFor();
  await settle();
  assert.ok(Math.abs((await restored.boundingBox()).y - reading.top) < 2);
  assert.ok(
    requests
      .slice(9)
      .some(([, cursor]) => ["9955", "9970", "9985"].includes(cursor))
  );
  assert.equal(await page.locator("#resident").textContent(), "5");
  // A temporary error must leave the gap in place and avoid a retry loop.
  failOnce = true;
  await viewport.evaluate((el) => {
    el.scrollTop = 65;
  });
  const retry = page.getByRole("button", { name: "Retry loading messages" });
  await retry.waitFor();
  const failedCount = requests.length;
  await settle();
  assert.equal(requests.length, failedCount);
  await retry.click();
  await viewport.getByText(/^Message 9866 /).waitFor();
  await settle();
  assert.equal(requests.at(-1)[1], "9880");
  assert.equal(await page.locator("#resident").textContent(), "5");
  await page.getByText("Bottom", { exact: true }).click();
  await viewport.getByText(/^Streaming /).waitFor();
  await bottom();
  const requestCount = requests.length;

  await page.getByText("Seed", { exact: true }).click();
  await page.locator('[aria-setsize="10001"]').first().waitFor();
  await bottom();
  await viewport.evaluate((el) => {
    el.scrollTop = el.scrollHeight / 2;
  });
  await viewport
    .getByText(/^Earlier message /)
    .first()
    .waitFor();
  await settle();
  assert.ok((await rows.count()) < 32);
  assert.equal(requests.length, requestCount);
  assert.deepEqual(errors, []);
});
