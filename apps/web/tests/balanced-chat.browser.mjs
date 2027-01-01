/* global document, window */
// Run from apps/web after building with the matching flag (requires local Chrome):
//   NEXT_PUBLIC_BALANCED_ENABLED=true bun run build && NEXT_PUBLIC_BALANCED_ENABLED=true bun run test:balanced-chat-browser
//   NEXT_PUBLIC_BALANCED_ENABLED=false bun run build && NEXT_PUBLIC_BALANCED_ENABLED=false bun run test:balanced-chat-browser
import assert from "node:assert/strict";
import process from "node:process";
import test from "node:test";
import { chromium } from "playwright-core";
import {
  BALANCED_DISABLED_BODY,
  DEGRADED_ANSWER,
  IDS,
  ORDINARY_ANSWER,
  SINGLE_DOC_SOURCES,
  TWO_DOC_SOURCES,
  balancedStreamInitScript,
  buildLegacyAnswerEvents,
  closeStream,
  conversationUrl,
  createApiMock,
  enqueueStream,
  getStreamRequestCount,
  getStreamRequests,
  isStreamAborted,
  loadBalancedFixture,
  openModelMenu,
  queueHttpError,
  queueStream,
  releaseStream,
  savedTurn,
  selectEffortByButton,
  sendPrompt,
  splitBefore,
  startNextServer,
  transcriptItems,
  waitForEditorEnabled,
  waitForStreamOpen,
  waitForStreamRequestCount,
} from "./balanced-chat.helpers.mjs";

const expectBalancedEnabled =
  process.env.NEXT_PUBLIC_BALANCED_ENABLED === "true";

async function setupBrowser(t) {
  const origin = await startNextServer(t);
  const browser = await chromium.launch({
    channel: "chrome",
    chromiumSandbox: true,
  });
  t.after(() => browser.close());
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(balancedStreamInitScript);
  const api = await createApiMock(page, origin);
  return { origin, page, api, errors };
}

async function assertBuildMatchesExpectedFlag(page, expectedEnabled) {
  const trigger = page.getByRole("button", { name: /^Model:/ });
  await trigger.waitFor();
  const ariaLabel = await trigger.getAttribute("aria-label");
  if (expectedEnabled) {
    assert.match(
      ariaLabel ?? "",
      /, Effort: Fast$/,
      `Expected an enabled production build (NEXT_PUBLIC_BALANCED_ENABLED=true), got trigger "${ariaLabel}"`
    );
  } else {
    assert.doesNotMatch(
      ariaLabel ?? "",
      /, Effort:/,
      `Expected a disabled production build (NEXT_PUBLIC_BALANCED_ENABLED!=true), got trigger "${ariaLabel}"`
    );
  }
}

async function assertVisibleFocus(control) {
  assert.ok(
    await control.evaluate((element) => {
      const style = window.getComputedStyle(element);
      return (
        element.matches(":focus-visible") &&
        style.outlineStyle !== "none" &&
        style.outlineColor !== "rgba(0, 0, 0, 0)" &&
        parseFloat(style.outlineWidth) > 0
      );
    }),
    "Keyboard focus should remain visible in forced colors"
  );
}

async function waitForSliderValue(page, expected) {
  await page.waitForFunction(
    (value) =>
      document
        .querySelector('input[type="range"][aria-label="Effort"]')
        ?.getAttribute("aria-valuenow") === value,
    expected
  );
}

if (!expectBalancedEnabled) {
  test(
    "disabled build hides Balanced effort, sends Fast, and tolerates Balanced stream events",
    { timeout: 60000 },
    async (t) => {
      const { origin, page, api, errors } = await setupBrowser(t);
      const ordinary = loadBalancedFixture("ordinary-success", {
        assistantMessageId: IDS.assistantMsg1,
      });

      await page.goto(conversationUrl(origin, IDS.fastConversation));
      await assertBuildMatchesExpectedFlag(page, false);

      await openModelMenu(page);
      assert.equal(
        await page.getByRole("slider", { name: "Effort" }).count(),
        0
      );
      await page
        .getByText("Direct answer from your project’s documents.", {
          exact: true,
        })
        .waitFor();
      await page.keyboard.press("Escape");

      // Disabled builds still parse Balanced streams tolerantly if received.
      await queueStream(page, "disabled-1");
      await sendPrompt(page, "Fallback tolerance check");
      await waitForStreamOpen(page, "disabled-1");
      api.setHistory(
        IDS.fastConversation,
        savedTurn({
          prompt: "Fallback tolerance check",
          answer: ORDINARY_ANSWER,
          sources: TWO_DOC_SOURCES,
        })
      );

      const [req] = await getStreamRequests(page);
      assert.equal(req.credentials, "include");
      assert.equal(req.body.protocolVersion, "1.0");
      assert.equal(req.body.forwardedProps.effort, "fast");

      await enqueueStream(page, "disabled-1", ordinary);
      await closeStream(page, "disabled-1");
      await page.getByText(/Idempotency keys last 24 hours/).waitFor();
      await page.getByRole("button", { name: "2 sources" }).waitFor();
      assert.deepEqual(errors, []);
    }
  );
} else {
  test("small screens keep the editor legible and the entire model menu reachable", async (t) => {
    const { origin, page } = await setupBrowser(t);
    await page.setViewportSize({ width: 320, height: 400 });
    await page.emulateMedia({ forcedColors: "active" });
    await page.goto(conversationUrl(origin, IDS.conversation));
    const editor = page.getByRole("textbox", { name: "Message" });
    assert.equal(
      await editor.evaluate((el) => window.getComputedStyle(el).fontSize),
      "16px"
    );

    await openModelMenu(page);
    const firstModel = page.getByRole("radio", { name: /Alpha Model/ });
    await firstModel.waitFor();
    assert.ok((await firstModel.boundingBox()).y >= 0);
    await page.getByRole("slider", { name: "Effort" }).focus();
    await page.keyboard.press("Shift+Tab");
    await assertVisibleFocus(firstModel);
    await page.keyboard.press("Tab");
    for (const name of ["Fast", "Balanced"]) {
      await page.keyboard.press("Tab");
      const button = page.getByRole("button", { name, exact: true });
      await assertVisibleFocus(button);
      const box = await button.boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= 400);
    }
  });

  test(
    "enabled build: effort slider supports Fast default, direct tap, keyboard, drag, RTL, and disabled Deep",
    { timeout: 60000 },
    async (t) => {
      const { origin, page, errors } = await setupBrowser(t);
      await page.goto(conversationUrl(origin, IDS.conversation));
      await assertBuildMatchesExpectedFlag(page, true);

      await openModelMenu(page);
      const slider = page.getByRole("slider", { name: "Effort" });
      await slider.waitFor();
      // Native <input type="range"> exposes min/max attributes and aria-valuenow/valuetext.
      assert.equal(await slider.getAttribute("min"), "0");
      assert.equal(await slider.getAttribute("max"), "1");
      assert.equal(await slider.getAttribute("aria-valuenow"), "0");
      assert.match(
        (await slider.getAttribute("aria-valuetext")) ?? "",
        /^Fast\./
      );

      // Deep is outside the selectable slider range and marked disabled.
      const deepContainer = page.locator('[aria-disabled="true"]').filter({
        hasText: "Deep",
      });
      await deepContainer.getByText("Coming soon", { exact: true }).waitFor();

      // Direct tap selection.
      const fastBtn = page.getByRole("button", { name: "Fast", exact: true });
      const balancedBtn = page.getByRole("button", {
        name: "Balanced",
        exact: true,
      });
      await balancedBtn.click();
      assert.equal(await balancedBtn.getAttribute("aria-pressed"), "true");
      assert.equal(await slider.getAttribute("aria-valuenow"), "1");
      assert.match(
        (await slider.getAttribute("aria-valuetext")) ?? "",
        /^Balanced\./
      );
      await fastBtn.click();
      assert.equal(await fastBtn.getAttribute("aria-pressed"), "true");
      assert.equal(await slider.getAttribute("aria-valuenow"), "0");

      // Keyboard navigation never reaches Deep.
      await slider.focus();
      await page.keyboard.press("ArrowRight");
      assert.equal(await slider.getAttribute("aria-valuenow"), "1");
      await page.keyboard.press("ArrowRight");
      assert.equal(await slider.getAttribute("aria-valuenow"), "1");
      await page.keyboard.press("Home");
      assert.equal(await slider.getAttribute("aria-valuenow"), "0");
      await page.keyboard.press("End");
      assert.equal(await slider.getAttribute("aria-valuenow"), "1");
      await page.keyboard.press("PageDown");
      assert.equal(await slider.getAttribute("aria-valuenow"), "0");
      await page.keyboard.press("PageUp");
      assert.equal(await slider.getAttribute("aria-valuenow"), "1");
      await page.keyboard.press("ArrowLeft");
      assert.equal(await slider.getAttribute("aria-valuenow"), "0");

      // Pointer drag (LTR).
      const track = page.locator('[data-slot="slider-track"]');
      const thumb = page.locator('[data-slot="slider-thumb"]');
      const dragSlider = async (toFraction) => {
        const trackBox = await track.boundingBox();
        const thumbBox = await thumb.boundingBox();
        assert.ok(trackBox && thumbBox);
        const startX = thumbBox.x + thumbBox.width / 2;
        const startY = thumbBox.y + thumbBox.height / 2;
        const endX = trackBox.x + trackBox.width * toFraction;
        await page.mouse.move(startX, startY);
        await page.mouse.down();
        await page.mouse.move(endX, startY, { steps: 6 });
        await page.mouse.up();
      };

      await dragSlider(1);
      await waitForSliderValue(page, "1");
      await dragSlider(0);
      await waitForSliderValue(page, "0");

      // RTL keyboard + pointer drag.
      await page.evaluate(() => {
        document.documentElement.dir = "rtl";
      });
      try {
        await page.waitForFunction(() => {
          const control = document.querySelector(
            '[data-slot="slider-control"]'
          );
          return (
            control && window.getComputedStyle(control).direction === "rtl"
          );
        });
        await slider.focus();
        await page.keyboard.press("ArrowLeft");
        await waitForSliderValue(page, "1");
        await page.keyboard.press("ArrowRight");
        await waitForSliderValue(page, "0");

        await dragSlider(0);
        await waitForSliderValue(page, "1");
      } finally {
        await page.evaluate(() => {
          document.documentElement.dir = "ltr";
        });
      }

      assert.deepEqual(errors, []);
    }
  );

  test(
    "enabled build: ordinary Balanced run checks barriers, auto-collapse, delayed reconciliation, citations, text-only follow-up, and reload",
    { timeout: 60000 },
    async (t) => {
      const { origin, page, api, errors } = await setupBrowser(t);
      const withMixedScores = (sources) =>
        sources.map((source, index) => ({
          ...source,
          score: index === 0 ? 0 : null,
        }));
      const ordinary = loadBalancedFixture("ordinary-success", {
        assistantMessageId: IDS.assistantMsg1,
      }).map((event) =>
        event.type === "CUSTOM" &&
        (event.name === "citations" || event.name === "sources.final")
          ? {
              ...event,
              value: { sources: withMixedScores(event.value.sources) },
            }
          : event
      );

      async function assertMixedSourceScores() {
        const panel = page.getByRole("region", { name: "Cited sources" });
        const items = panel.getByRole("listitem");
        await items.nth(1).waitFor();
        const [first, second] = await items.allInnerTexts();
        assert.match(first, /orders_api\.md[\s\S]*\b0%/);
        assert.match(second, /payments\.md/);
        assert.doesNotMatch(second, /%|N\/A|undefined|NaN|—/i);
      }

      const [beforeResult, fromResult] = splitBefore(
        ordinary,
        (event) => event.type === "TOOL_CALL_RESULT"
      );
      const [beforeFirstDelta, fromFirstDelta] = splitBefore(
        fromResult,
        (event) => event.type === "TEXT_MESSAGE_CONTENT"
      );
      const firstDelta = fromFirstDelta[0];
      const afterFirstDelta = fromFirstDelta.slice(1);
      const prompt = "How do order retries and partial refunds work?";

      await page.goto(conversationUrl(origin, IDS.conversation));
      await assertBuildMatchesExpectedFlag(page, true);
      await selectEffortByButton(page, "Balanced");

      // Barrier 1: TOOL_CALL_END arrived, TOOL_CALL_RESULT has not.
      await queueStream(page, "ord-1");
      await sendPrompt(page, prompt);
      await waitForStreamOpen(page, "ord-1");

      await enqueueStream(page, "ord-1", beforeResult);
      const thoughtsTrigger = page.getByRole("button", {
        name: /Searching sources/,
      });
      await thoughtsTrigger.waitFor();
      assert.equal(await thoughtsTrigger.getAttribute("aria-expanded"), "true");
      await page
        .getByText("idempotency key retries", { exact: true })
        .waitFor();
      await page.getByText("Searching…", { exact: true }).waitFor();
      assert.equal(await page.getByText("Searching sources…").count(), 0);

      const [firstReq] = await getStreamRequests(page);
      assert.equal(firstReq.credentials, "include");
      assert.equal(firstReq.body.protocolVersion, "1.0");
      assert.equal(firstReq.body.threadId, IDS.conversation);
      assert.equal(firstReq.body.forwardedProps.effort, "balanced");
      assert.equal(firstReq.body.forwardedProps.model, "model-alpha");

      // Barrier 2: results + citations + TEXT_MESSAGE_START arrived, no delta yet.
      await enqueueStream(page, "ord-1", beforeFirstDelta);
      await page.getByText("orders_api.md", { exact: true }).waitFor();
      await page.getByText("payments.md", { exact: true }).waitFor();
      assert.equal(
        await page
          .getByRole("button", { name: /Writing the answer/ })
          .getAttribute("aria-expanded"),
        "true"
      );

      // Barrier 3: first answer delta triggers one-time auto-collapse.
      await enqueueStream(page, "ord-1", [firstDelta]);
      await page.getByText(/Idempotency keys last 24 hours/).waitFor();
      const collapsedTrigger = page.getByRole("button", {
        name: /Writing the answer/,
      });
      assert.equal(
        await collapsedTrigger.getAttribute("aria-expanded"),
        "false"
      );

      // Reopen manually, then hold history reconciliation to verify busy guard.
      await collapsedTrigger.click();
      assert.equal(
        await collapsedTrigger.getAttribute("aria-expanded"),
        "true"
      );

      const firstTurn = savedTurn({
        prompt,
        answer: ORDINARY_ANSWER,
        sources: withMixedScores(TWO_DOC_SOURCES),
      });
      api.setHistory(IDS.conversation, firstTurn);
      const historyHold = api.holdNextHistory(IDS.conversation);

      await enqueueStream(page, "ord-1", afterFirstDelta);
      await closeStream(page, "ord-1");
      await historyHold.requested;

      // While reconciling, Thoughts stays open with final label and composer stays disabled.
      const completedTrigger = page.getByRole("button", {
        name: "Thoughts",
        exact: true,
      });
      await completedTrigger.waitFor();
      assert.equal(
        await completedTrigger.getAttribute("aria-expanded"),
        "true"
      );
      assert.equal(
        await page.getByRole("textbox", { name: "Message" }).isDisabled(),
        true
      );

      // Verify citation pill opens Sources panel and preserves 0% / hides null score.
      await page.getByRole("button", { name: /Citation 1:/ }).click();
      await page
        .getByRole("dialog")
        .getByText("0% match", { exact: true })
        .waitFor();
      await page.getByRole("button", { name: "View in sources" }).click();
      await assertMixedSourceScores();
      await page.getByRole("button", { name: /Citation 2:/ }).click();
      const secondPill = page
        .getByRole("dialog")
        .filter({ hasText: "payments.md" });
      await secondPill.waitFor();
      assert.doesNotMatch(
        await secondPill.innerText(),
        /%|N\/A|undefined|NaN|—/i
      );
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "2 sources" }).waitFor();

      historyHold.release();
      await waitForEditorEnabled(page);
      assert.equal(
        await completedTrigger.getAttribute("aria-expanded"),
        "true"
      );

      // Follow-up in Fast mode sends text-only canonical messages and shows no Thoughts row.
      await selectEffortByButton(page, "Fast");
      api.setHistory(IDS.conversation, [
        ...firstTurn,
        ...savedTurn({
          userId: IDS.userMsg2,
          assistantId: IDS.assistantMsg2,
          prompt: "Hello",
          answer: "Hi there!",
        }),
      ]);
      await queueStream(page, "fast-2");
      await sendPrompt(page, "Hello");
      await waitForStreamOpen(page, "fast-2");

      const [, secondReq] = await getStreamRequests(page);
      assert.equal(secondReq.body.forwardedProps.effort, "fast");
      const serialized = JSON.stringify(secondReq.body.messages);
      assert.doesNotMatch(
        serialized,
        /search_sources|Searching your knowledge base|reasoning|tool/i
      );
      assert.deepEqual(
        secondReq.body.messages.map((m) => m.role),
        ["user", "assistant", "user"]
      );
      assert.deepEqual(
        secondReq.body.messages.map((m) => m.content),
        [prompt, ORDINARY_ANSWER, "Hello"]
      );

      await enqueueStream(
        page,
        "fast-2",
        buildLegacyAnswerEvents({
          assistantMessageId: IDS.assistantMsg2,
          text: "Hi there!",
        })
      );
      await closeStream(page, "fast-2");
      await page.getByText("Hi there!", { exact: true }).waitFor();
      assert.equal(
        await page
          .getByRole("button", { name: "Thoughts", exact: true })
          .count(),
        1
      );

      // Reload clears session-only Thoughts while preserving canonical history and sources.
      await page.reload();
      await page.getByText(/Idempotency keys last 24 hours/).waitFor();
      await page.getByRole("button", { name: "2 sources" }).click();
      await assertMixedSourceScores();
      assert.equal(
        await page
          .getByRole("button", { name: "Thoughts", exact: true })
          .count(),
        0
      );
      assert.deepEqual(errors, []);
    }
  );

  test(
    "enabled build: two-pass refined search preserves manual open and focus across first answer delta",
    { timeout: 60000 },
    async (t) => {
      const { origin, page, api, errors } = await setupBrowser(t);
      const refined = loadBalancedFixture("refined-success", {
        assistantMessageId: IDS.assistantMsg1,
      });
      const [beforeTextStart, fromTextStart] = splitBefore(
        refined,
        (event) => event.type === "TEXT_MESSAGE_START"
      );
      const prompt = "Explain retries and refund approval";

      await page.setViewportSize({ width: 320, height: 720 });
      await page.goto(conversationUrl(origin, IDS.refinedConversation));
      await assertBuildMatchesExpectedFlag(page, true);
      await selectEffortByButton(page, "Balanced");

      await queueStream(page, "ref-1");
      await sendPrompt(page, prompt);
      await waitForStreamOpen(page, "ref-1");

      // The final result expands an existing row without changing the number of steps.
      const resultIndex = beforeTextStart.findLastIndex(
        (event) => event.type === "TOOL_CALL_RESULT"
      );
      await enqueueStream(page, "ref-1", beforeTextStart.slice(0, resultIndex));
      const activity = page.locator(".thought-scroll");
      const atBottom = (el) =>
        el.scrollHeight > el.clientHeight &&
        el.scrollHeight - el.clientHeight - el.scrollTop < 1;
      await page.waitForFunction(atBottom, await activity.elementHandle());
      await enqueueStream(page, "ref-1", [beforeTextStart[resultIndex]]);
      await activity.getByText("payments.md", { exact: true }).waitFor();
      await page.waitForFunction(atBottom, await activity.elementHandle());

      await activity.evaluate(
        (el) =>
          new Promise((resolve) => {
            el.addEventListener("scroll", () => resolve(), { once: true });
            el.scrollTop = 0;
          })
      );
      await enqueueStream(
        page,
        "ref-1",
        beforeTextStart.slice(resultIndex + 1)
      );
      await page.getByText("Follow-up search", { exact: true }).waitFor();
      await page
        .getByText("Running one follow-up search to gather more evidence.", {
          exact: true,
        })
        .waitFor();

      // Toggle closed then back open via keyboard before TEXT_MESSAGE_START so
      // both manual-open intent and focus survive moving above the assistant row.
      const trigger = page.getByRole("button", { name: /Writing the answer/ });
      await trigger.waitFor();
      assert.equal(await activity.evaluate((el) => el.scrollTop), 0);
      await page.emulateMedia({ forcedColors: "active" });
      await trigger.focus();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Shift+Tab");
      await assertVisibleFocus(trigger);
      await page.keyboard.press("Enter");
      assert.equal(await trigger.getAttribute("aria-expanded"), "false");
      await page.keyboard.press("Space");
      assert.equal(await trigger.getAttribute("aria-expanded"), "true");

      api.setHistory(
        IDS.refinedConversation,
        savedTurn({
          prompt,
          answer: ORDINARY_ANSWER,
          sources: TWO_DOC_SOURCES,
        })
      );

      const [beforeDelta, fromDelta] = splitBefore(
        fromTextStart,
        (event) => event.type === "TEXT_MESSAGE_CONTENT"
      );
      await enqueueStream(page, "ref-1", [...beforeDelta, fromDelta[0]]);
      await page.getByText(/Idempotency keys last 24 hours/).waitFor();
      assert.equal(await trigger.getAttribute("aria-expanded"), "true");
      assert.equal(
        await trigger.evaluate((el) => document.activeElement === el),
        true
      );

      await enqueueStream(page, "ref-1", fromDelta.slice(1));
      await closeStream(page, "ref-1");
      const settledTrigger = page.getByRole("button", {
        name: "Thoughts",
        exact: true,
      });
      await settledTrigger.waitFor();
      assert.equal(await settledTrigger.getAttribute("aria-expanded"), "true");
      assert.deepEqual(errors, []);
    }
  );

  test(
    "a save timeout waits for history and never resends the question",
    { timeout: 30000 },
    async (t) => {
      const { origin, page, api, errors } = await setupBrowser(t);
      const conversation = IDS.timeoutConversation;
      const editor = page.getByRole("textbox", { name: "Message" });
      const saveError = page.getByRole("button", {
        name: /Saving the answer timed out/,
      });
      await page.goto(conversationUrl(origin, conversation));
      await selectEffortByButton(page, "Balanced");

      async function timeOutSave(id, prompt, assistantMessageId, history) {
        await queueStream(page, id);
        await sendPrompt(page, prompt);
        await waitForStreamOpen(page, id);
        api.setHistory(conversation, history);
        const refresh = api.holdNextHistory(conversation);
        await enqueueStream(
          page,
          id,
          loadBalancedFixture("finalization-timeout", { assistantMessageId })
        );
        await closeStream(page, id);
        await refresh.requested;
        assert.equal(await saveError.count(), 0);
        refresh.release();
        await waitForEditorEnabled(page);
      }

      const prompt = "Check the saved answer";
      const saved = savedTurn({
        prompt,
        answer: "Answer recovered from history.",
      });
      await timeOutSave("saved", prompt, IDS.assistantMsg1, saved);
      await page
        .getByText("Answer recovered from history.", { exact: true })
        .waitFor();
      assert.equal(await saveError.count(), 0);
      assert.equal(await editor.inputValue(), "");

      // An identical older question and answer do not confirm this submission.
      await timeOutSave("missing", prompt, IDS.assistantMsg2, saved);
      await saveError.waitFor();
      assert.match(await saveError.innerText(), /before sending again/);
      assert.equal(await editor.inputValue(), prompt);
      assert.equal(await getStreamRequestCount(page), 2);
      assert.deepEqual(errors, []);
    }
  );

  test(
    "enabled build: degraded retrieval, pre-token failure and Stop cancellation settle cleanly",
    { timeout: 60000 },
    async (t) => {
      const { origin, page, api, errors } = await setupBrowser(t);

      // 1) Degraded retrieval succeeds with one failed search row.
      const degraded = loadBalancedFixture("degraded-retrieval", {
        assistantMessageId: IDS.assistantMsg1,
      });
      await page.goto(conversationUrl(origin, IDS.degradedConversation));
      await selectEffortByButton(page, "Balanced");
      await queueStream(page, "deg-1");
      await sendPrompt(page, "Check retries and refunds");
      await waitForStreamOpen(page, "deg-1");
      api.setHistory(
        IDS.degradedConversation,
        savedTurn({
          prompt: "Check retries and refunds",
          answer: DEGRADED_ANSWER,
          sources: SINGLE_DOC_SOURCES,
        })
      );
      await enqueueStream(page, "deg-1", degraded);
      await closeStream(page, "deg-1");

      const degradedTrigger = page.getByRole("button", {
        name: "Thoughts",
        exact: true,
      });
      await degradedTrigger.click();
      await page.getByText("1 match", { exact: true }).waitFor();
      await page.getByText("Search unavailable", { exact: true }).waitFor();
      await page.getByRole("button", { name: "1 source" }).waitFor();

      // 2) Pre-token failure on an empty chat stays visible instead of reverting to welcome.
      const preTokenFailure = loadBalancedFixture("pre-token-failure", {
        assistantMessageId: IDS.assistantMsg2,
      });
      await page.goto(conversationUrl(origin, IDS.failureConversation));
      await selectEffortByButton(page, "Balanced");
      const failHistoryBefore = api.getHistoryCallCount(
        IDS.failureConversation
      );
      await queueStream(page, "fail-1");
      await sendPrompt(page, "Trigger search failure");
      await waitForStreamOpen(page, "fail-1");
      await enqueueStream(page, "fail-1", preTokenFailure);
      await closeStream(page, "fail-1");

      const errorTrigger = page.getByRole("button", {
        name: /The assistant is temporarily unavailable/,
      });
      await errorTrigger.waitFor();
      await waitForEditorEnabled(page);
      const editor = page.getByRole("textbox", { name: "Message" });
      assert.equal(await editor.inputValue(), "Trigger search failure");
      await errorTrigger.click();
      await page.getByText("Search unavailable", { exact: true }).waitFor();
      assert.ok(
        api.getHistoryCallCount(IDS.failureConversation) > failHistoryBefore
      );
      assert.equal(await getStreamRequestCount(page), 1);

      // 3) Stop cancellation aborts the fetch stream and settles Thoughts to Stopped.
      const ordinary = loadBalancedFixture("ordinary-success", {
        assistantMessageId: IDS.assistantMsg1,
      });
      const [beforeResult] = splitBefore(
        ordinary,
        (event) => event.type === "TOOL_CALL_RESULT"
      );
      await page.goto(conversationUrl(origin, IDS.stopConversation));
      await selectEffortByButton(page, "Balanced");
      const stopHistoryBefore = api.getHistoryCallCount(IDS.stopConversation);
      await queueStream(page, "stop-1");
      await sendPrompt(page, "Stop mid-search");
      await waitForStreamOpen(page, "stop-1");
      await enqueueStream(page, "stop-1", beforeResult);
      await page.getByText("Searching…", { exact: true }).waitFor();

      await page.getByRole("button", { name: "Stop generation" }).click();
      await page
        .getByRole("button", { name: "Stopped", exact: true })
        .waitFor();
      assert.equal(
        await page.getByText("Searching…", { exact: true }).count(),
        0
      );
      assert.equal(await isStreamAborted(page, "stop-1"), true);
      assert.ok(
        api.getHistoryCallCount(IDS.stopConversation) > stopHistoryBefore
      );
      assert.equal(await getStreamRequestCount(page), 1);
      assert.deepEqual(errors, []);
    }
  );

  test(
    "enabled build: dashboard creation hands off Balanced once, retry reuses current effort, and casual bypass shows no progress",
    { timeout: 60000 },
    async (t) => {
      const { origin, page, api, errors } = await setupBrowser(t);
      const ordinary = loadBalancedFixture("ordinary-success", {
        assistantMessageId: IDS.assistantMsgCreated,
      });
      const retryTrace = loadBalancedFixture("ordinary-success", {
        assistantMessageId: IDS.assistantMsgRetry,
      });
      const prompt = "Dashboard handoff question";

      await page.goto(`${origin}/dashboard?project=${IDS.project}`);
      await assertBuildMatchesExpectedFlag(page, true);
      await selectEffortByButton(page, "Balanced");

      await queueStream(page, "dash-1");
      await sendPrompt(page, prompt);
      await page.waitForURL(
        `**/dashboard/${IDS.project}/c/${IDS.createdConversation}`
      );
      await waitForStreamOpen(page, "dash-1");

      const firstTurn = savedTurn({
        userId: IDS.userMsg1,
        assistantId: IDS.assistantMsgCreated,
        prompt,
        answer: ORDINARY_ANSWER,
        sources: TWO_DOC_SOURCES,
      });
      api.setHistory(IDS.createdConversation, firstTurn);

      const trigger = page.getByRole("button", { name: /^Model:/ });
      assert.match(
        (await trigger.getAttribute("aria-label")) ?? "",
        /, Effort: Balanced$/
      );

      await enqueueStream(page, "dash-1", ordinary);
      await closeStream(page, "dash-1");
      await page
        .getByRole("button", { name: "Thoughts", exact: true })
        .waitFor();
      await waitForEditorEnabled(page);
      const askAgain = page.getByRole("button", { name: "Ask again" });
      await askAgain.waitFor();

      const requestsAfterCreate = await getStreamRequests(page);
      assert.equal(requestsAfterCreate.length, 1);
      assert.equal(
        requestsAfterCreate[0].url,
        `/api/v2/conversations/${IDS.createdConversation}/messages/stream`
      );
      assert.equal(
        requestsAfterCreate[0].body.forwardedProps.effort,
        "balanced"
      );

      // Manual retry ("Ask again") sends once using the currently selected effort and renders a fresh trace.
      await queueStream(page, "retry-2");
      await askAgain.click();
      await waitForStreamOpen(page, "retry-2");
      api.setHistory(IDS.createdConversation, [
        ...firstTurn,
        ...savedTurn({
          userId: IDS.userMsg2,
          assistantId: IDS.assistantMsgRetry,
          prompt,
          answer: ORDINARY_ANSWER,
          sources: TWO_DOC_SOURCES,
        }),
      ]);
      await enqueueStream(page, "retry-2", retryTrace);
      await closeStream(page, "retry-2");
      await waitForStreamRequestCount(page, 2);

      const requestsAfterRetry = await getStreamRequests(page);
      assert.equal(requestsAfterRetry.length, 2);
      assert.equal(
        requestsAfterRetry[1].body.forwardedProps.effort,
        "balanced"
      );
      await waitForEditorEnabled(page);
      await page.waitForFunction(
        () =>
          [...document.querySelectorAll("button")].filter(
            (button) => button.textContent?.trim() === "Thoughts"
          ).length === 2
      );

      // Balanced casual bypass emits legacy metadata and renders no progress row.
      await page.goto(conversationUrl(origin, IDS.fastConversation));
      await selectEffortByButton(page, "Balanced");
      await queueStream(page, "casual-3");
      await sendPrompt(page, "Hey!");
      await waitForStreamOpen(page, "casual-3");
      api.setHistory(
        IDS.fastConversation,
        savedTurn({
          prompt: "Hey!",
          answer: "Hello! How can I help?",
        })
      );
      await enqueueStream(
        page,
        "casual-3",
        buildLegacyAnswerEvents({
          assistantMessageId: IDS.assistantMsg1,
          text: "Hello! How can I help?",
        })
      );
      await closeStream(page, "casual-3");
      await page.getByText("Hello! How can I help?", { exact: true }).waitFor();
      assert.equal(
        await page
          .getByRole("button", { name: "Thoughts", exact: true })
          .count(),
        0
      );
      assert.deepEqual(errors, []);
    }
  );

  test(
    "enabled build regression: delayed disabled HTTP 400 on empty chat restores edited drafts and Switch to Fast sends clean replacement",
    { timeout: 60000 },
    async (t) => {
      const { origin, page, api, errors } = await setupBrowser(t);
      await page.goto(conversationUrl(origin, IDS.disabledErrorConversation));
      await assertBuildMatchesExpectedFlag(page, true);
      await selectEffortByButton(page, "Balanced");

      const editor = page.getByRole("textbox", { name: "Message" });
      const items = transcriptItems(page);

      // First rejection: HTTP 400 delayed until after empty chat renders provisional user bubble.
      await queueHttpError(page, {
        id: "err-400-1",
        status: 400,
        json: BALANCED_DISABLED_BODY,
        hold: true,
      });

      await sendPrompt(page, "Initial balanced question");
      await waitForStreamRequestCount(page, 1);
      await items
        .getByText("Initial balanced question", { exact: true })
        .waitFor();

      await releaseStream(page, "err-400-1");
      await page
        .getByText(
          "Balanced mode isn’t available right now. Choose Fast to send your message."
        )
        .waitFor();
      assert.equal(await editor.inputValue(), "Initial balanced question");
      assert.equal(
        await items
          .getByText("Initial balanced question", { exact: true })
          .count(),
        0
      );
      assert.equal(await getStreamRequestCount(page), 1);

      await page.emulateMedia({ forcedColors: "active" });
      const dismiss = page.getByRole("button", { name: "Dismiss notice" });
      const switchButton = page.getByRole("button", { name: "Switch to Fast" });
      await switchButton.focus();
      await page.keyboard.press("Tab");
      await assertVisibleFocus(dismiss);
      await page.keyboard.press("Enter");
      assert.ok(await editor.evaluate((el) => el.matches(":focus")));

      // A second rejection must restore the edited draft.
      await queueHttpError(page, {
        id: "err-400-2",
        status: 400,
        json: BALANCED_DISABLED_BODY,
        hold: true,
      });

      await sendPrompt(page, "Edited second draft");
      await waitForStreamRequestCount(page, 2);
      await items.getByText("Edited second draft", { exact: true }).waitFor();

      await releaseStream(page, "err-400-2");
      await page
        .getByRole("button", { name: "Switch to Fast", exact: true })
        .waitFor();
      assert.equal(await editor.inputValue(), "Edited second draft");
      assert.equal(
        await items.getByText("Edited second draft", { exact: true }).count(),
        0
      );
      assert.equal(await getStreamRequestCount(page), 2);

      // Switch to Fast explicitly, then send a replacement draft; old drafts must never resurrect.
      await dismiss.focus();
      await page.keyboard.press("Shift+Tab");
      await assertVisibleFocus(switchButton);
      await page.keyboard.press("Enter");
      await page.getByRole("button", { name: /, Effort: Fast$/ }).waitFor();
      assert.ok(await editor.evaluate((el) => el.matches(":focus")));

      await queueStream(page, "fast-replace-3");
      await sendPrompt(page, "Fast replacement prompt");
      await waitForStreamOpen(page, "fast-replace-3");
      api.setHistory(
        IDS.disabledErrorConversation,
        savedTurn({
          prompt: "Fast replacement prompt",
          answer: "Answered in Fast mode.",
        })
      );
      await enqueueStream(
        page,
        "fast-replace-3",
        buildLegacyAnswerEvents({
          assistantMessageId: IDS.assistantMsg1,
          text: "Answered in Fast mode.",
        })
      );
      await closeStream(page, "fast-replace-3");

      await items
        .getByText("Answered in Fast mode.", { exact: true })
        .waitFor();
      assert.equal(await editor.inputValue(), "");
      assert.equal(
        await items
          .getByText("Initial balanced question", { exact: true })
          .count(),
        0
      );
      assert.equal(
        await items.getByText("Edited second draft", { exact: true }).count(),
        0
      );

      const requests = await getStreamRequests(page);
      assert.equal(requests.length, 3);
      assert.equal(requests[0].body.forwardedProps.effort, "balanced");
      assert.equal(requests[1].body.forwardedProps.effort, "balanced");
      assert.equal(requests[2].body.forwardedProps.effort, "fast");
      assert.equal(
        requests[2].body.messages.at(-1)?.content,
        "Fast replacement prompt"
      );
      assert.deepEqual(errors, []);
    }
  );
}
