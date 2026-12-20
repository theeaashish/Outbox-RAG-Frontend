// Run with bun run test:project-chats-browser in apps/web. Requires local Chrome.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { chromium } from "playwright-core";

test("project sidebar fetches only requested pages and reuses cached chats", async (t) => {
  const bundle = execFileSync(
    "bun",
    [
      "build",
      "tests/project-chats.fixture.tsx",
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
  });
  page.setDefaultTimeout(3000);
  const requests = [];
  const searches = [];
  let failNextSearchPage = true;
  const slow = Promise.withResolvers();
  const errors = [];
  page.on("pageerror", (error) => {
    errors.push(error.message);
    console.error(error.message);
  });
  let failOnce = true;
  const chat = (id) => ({
    id,
    knowledge_base_id: id[0],
    title: id === "a12" ? "Old chat" : id,
    updated_at: "2026-01-01T00:00:00Z",
  });
  await page.route("http://sidebar.test/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/")
      return route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><style>svg{width:16px;height:16px}</style><div id="root"></div>',
      });
    if (route.request().method() === "POST")
      return route.fulfill({ json: chat("a0") });
    if (route.request().method() === "DELETE")
      return route.fulfill({ status: 204 });
    const id = url.pathname.split("/").at(-2);
    const cursor = url.searchParams.get("after");
    if (url.pathname === "/api/v2/conversations/search") {
      const term = url.searchParams.get("q");
      searches.push([term, cursor, url.searchParams.get("page_size")]);
      if (term === "slow") await slow.promise;
      if (cursor && failNextSearchPage) {
        failNextSearchPage = false;
        return route.fulfill({ status: 503, body: "Unavailable" });
      }
      const items =
        term === "plan"
          ? cursor
            ? [chat("a101")]
            : [chat("b80"), chat("a90")]
          : [];
      const next = term === "plan" && !cursor ? "more" : null;
      return route.fulfill({
        json: {
          items: items.map((item) => ({ ...item, title: "Plan " + item.id })),
          page_info: {
            page_size: 10,
            has_next_page: !!next,
            next_cursor: next,
          },
        },
      });
    }
    requests.push([id, cursor, url.searchParams.get("page_size")]);
    if (cursor === "next-5" && failOnce) {
      failOnce = false;
      return route.fulfill({ status: 503, body: "Unavailable" });
    }
    const start = Number(cursor?.slice(5) ?? 0);
    const total = id === "a" ? 12 : 2;
    const next = start + 5 < total ? "next-" + (start + 5) : null;
    return route.fulfill({
      json: {
        items: Array.from({ length: Math.min(5, total - start) }, (_, i) =>
          chat(id + (start + i + 1))
        ),
        page_info: { page_size: 5, next_cursor: next, has_next_page: !!next },
      },
    });
  });
  await page.goto("http://sidebar.test/");
  await page.addScriptTag({ content: "window.process = {env:{}}" });
  await page.addScriptTag({ content: bundle });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const visible = (text) => page.getByText(text, { exact: true }).waitFor();
  const rows = () =>
    page.locator('a[href*="/c/"] span[title]').allTextContents();
  await visible("Project a");
  assert.deepEqual(requests, []);
  await click("Project a");
  await visible("a5");
  assert.deepEqual(await rows(), ["a1", "a2", "a3", "a4", "a5", "Old chat"]);
  assert.deepEqual(requests, [["a", null, "5"]]);
  await click("Show more");
  await visible("Retry loading more");
  assert.equal((await rows()).length, 6);
  await click("Retry loading more");
  await visible("a10");
  assert.equal((await rows()).length, 11);
  await click("Rename");
  await visible("Updated title");
  await click("Show more");
  await visible("a11");
  assert.equal((await rows()).length, 12);
  assert.equal(await page.getByText("Show more").count(), 0);
  await click("Show less");
  assert.equal((await rows()).length, 6);
  await click("Project a");
  await click("Project a");
  await click("Show more");
  await visible("Updated title");
  await click("New chat in Project a");
  await visible("a0");
  await click("Options for a2");
  await page.getByText("Delete chat", { exact: true }).click();
  await page.getByText("a2", { exact: true }).waitFor({ state: "hidden" });
  await click("Project b");
  await visible("b2");
  const input = page.getByRole("searchbox");
  const started = page.waitForRequest(/search.*q=slow/);
  await input.fill("slow");
  await started;
  const aborted = page.waitForEvent("requestfailed", (r) =>
    r.url().includes("q=slow")
  );
  await input.fill("p");
  await input.fill("pl");
  await input.fill(" plan ");
  await aborted;
  slow.resolve();
  await visible("Plan b80");
  assert.deepEqual(await rows(), ["Plan a90", "Plan b80"]);
  await click("Show more results");
  await visible("Retry");
  assert.deepEqual(await rows(), ["Plan a90", "Plan b80"]);
  await click("Retry");
  await visible("Plan a101");
  assert.deepEqual(await rows(), ["Plan a90", "Plan a101", "Plan b80"]);
  assert.equal(await page.getByText("Show more results").count(), 0);
  await input.fill("missing");
  await visible("No matching projects or chats.");
  await input.fill("project b");
  await visible("Project b");
  assert.deepEqual(await rows(), []);
  await input.fill("");
  await visible("a0");
  await visible("b2");
  assert.deepEqual(searches, [
    ["slow", null, "10"],
    ["plan", null, "10"],
    ["plan", "more", "10"],
    ["plan", "more", "10"],
    ["missing", null, "10"],
  ]);
  assert.deepEqual(requests, [
    ["a", null, "5"],
    ["a", "next-5", "5"],
    ["a", "next-5", "5"],
    ["a", "next-10", "5"],
    ["b", null, "5"],
  ]);
  assert.deepEqual(errors, []);
});
