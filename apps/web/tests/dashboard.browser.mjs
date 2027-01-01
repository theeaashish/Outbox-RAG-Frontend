// Run with node --test tests/dashboard.browser.mjs after a production build.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import test from "node:test";
import { chromium } from "playwright-core";

test(
  "dashboard recovers history, keeps drafts on transient auth errors and shares queries",
  { timeout: 45000 },
  async (t) => {
    const next = spawn(
      process.execPath,
      [
        createRequire(import.meta.url).resolve("next/dist/bin/next"),
        "start",
        "-H",
        "127.0.0.1",
        "-p",
        "0",
      ],
      { stdio: ["ignore", "pipe", "inherit"] }
    );
    t.after(() => next.kill());
    const origin = await new Promise((resolve, reject) => {
      next.once("exit", () => reject(new Error("Next server exited")));
      next.stdout.on("data", (chunk) => {
        const url = chunk.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
        if (url) resolve(url[0]);
      });
    });
    const browser = await chromium.launch({
      channel: "chrome",
      chromiumSandbox: true,
    });
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width: 1200, height: 800 },
    });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const project = {
      id: "p",
      knowledge_base_id: "kb",
      name: "Alpha",
      created_at: "2026-01-01",
    };
    const chat = {
      id: "c",
      knowledge_base_id: "kb",
      title: "Report",
      updated_at: "2026-01-01",
    };
    const page_info = { has_next_page: false, next_cursor: null };
    let authCalls = 0,
      historyCalls = 0,
      summaryCalls = 0,
      documents = 0;
    let authStatus = 200;
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (!url.pathname.includes("/api/"))
        return url.origin === origin ? route.continue() : route.abort();
      const respond = (json, status = 200) =>
        route.fulfill({
          json,
          status,
          headers: {
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Credentials": "true",
          },
        });
      if (url.pathname.endsWith("/auth/me")) {
        authCalls++;
        return respond(
          { id: "user", name: "Tester", email: "test@example.com" },
          authStatus
        );
      }
      if (url.pathname.endsWith("/projects"))
        return respond({ results: [project] });
      if (url.pathname.endsWith("/projects/p")) return respond(project);
      if (url.pathname.endsWith("/document-summary")) {
        summaryCalls++;
        assert.deepEqual(url.searchParams.getAll("project_ids"), ["p"]);
        return respond({ counts: { kb: 8 }, recent: [] });
      }
      if (url.pathname.endsWith("/documents")) {
        documents++;
        return respond({ results: [] });
      }
      if (url.pathname.endsWith("/conversations/c")) return respond(chat);
      if (url.pathname.endsWith("/conversations")) {
        const start = Number(url.searchParams.get("after") ?? 0);
        const next = start + 5 < 51 ? String(start + 5) : null;
        return respond({
          items: Array.from({ length: Math.min(5, 51 - start) }, (_, i) => ({
            ...chat,
            id: String(start + i),
            title: "Chat " + (start + i + 1),
          })),
          page_info: {
            ...page_info,
            page_size: 5,
            has_next_page: !!next,
            next_cursor: next,
          },
        });
      }
      if (url.pathname.endsWith("/models")) return respond({ models: [] });
      if (url.pathname.endsWith("/messages")) {
        if (++historyCalls === 1)
          return respond({ detail: "Unavailable" }, 503);
        return respond({
          items: [
            {
              id: "answer",
              role: "assistant",
              content: "A saved answer",
              created_at: "2026-01-01",
              sources: [],
              feedback: null,
            },
          ],
          page_info,
        });
      }
      return respond({}, 404);
    });
    await page.goto(origin + "/dashboard/p/c/c");
    await page
      .getByRole("heading", { name: /^Couldn’t load this conversation\.?$/ })
      .waitFor();
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    await page.getByText("A saved answer", { exact: true }).waitFor();
    const editor = page.locator("textarea:visible").first();
    await editor.pressSequentially("Unsent draft");
    await page
      .getByRole("button", { name: "Alpha", exact: true })
      .first()
      .click();
    assert.equal(authCalls, 1);
    assert.equal(historyCalls, 2);
    authStatus = 503;
    const refresh = page.waitForResponse((res) =>
      res.url().endsWith("/auth/me")
    );
    await page.evaluate(() =>
      window.dispatchEvent(new Event("visibilitychange"))
    );
    await refresh;
    await page.setViewportSize({ width: 400, height: 800 });
    await page.locator("aside").waitFor({ state: "detached" });
    await page.getByLabel("Open sidebar").click();
    await page.getByLabel("Close sidebar").click();
    assert.equal(await editor.inputValue(), "Unsent draft");
    assert.equal(authCalls, 2);
    assert.equal(historyCalls, 2);
    authStatus = 200;
    await page.goto(origin + "/dashboard/projects");
    await page.getByText("8 PDFs").waitFor();
    assert.equal(summaryCalls, 1);
    assert.equal(documents, 0);
    await page.goto(origin + "/dashboard/projects/p");
    for (let i = 0; i < 10; i++) {
      await page.getByText("Chat " + (i * 5 + 5), { exact: true }).waitFor();
      await page.getByRole("button", { name: "Show more chats" }).click();
    }
    await page.getByText("Chat 51", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Show fewer chats" }).click();
    await page
      .getByText("Chat 51", { exact: true })
      .waitFor({ state: "detached" });
    authStatus = 401;
    await page.evaluate(() =>
      window.dispatchEvent(new Event("visibilitychange"))
    );
    await page.waitForURL("**/login?from=**");
    assert.deepEqual(errors, []);
  }
);
