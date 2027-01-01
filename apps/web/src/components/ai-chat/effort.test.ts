import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  DEFAULT_EFFORT,
  getEffortLabel,
  getEffortOption,
  isChatEffort,
  validateEffortChoice,
} from "./constants";
import { EffortSlider } from "./effort-slider";
import { EffortUnavailableNotice } from "./effort-unavailable-notice";
import { ModelMenu } from "./model-menu";

describe("effort helpers", () => {
  it("validates sendable efforts and rejects stale or unavailable choices", () => {
    assert.equal(DEFAULT_EFFORT, "fast");
    assert.equal(isChatEffort("fast"), true);
    assert.equal(isChatEffort("balanced"), true);
    assert.equal(isChatEffort("deep"), false);
    assert.equal(isChatEffort(1), false);
    assert.equal(isChatEffort(null), false);

    assert.deepEqual(validateEffortChoice("fast", false), {
      ok: true,
      effort: "fast",
    });
    assert.deepEqual(validateEffortChoice("balanced", true), {
      ok: true,
      effort: "balanced",
    });
    assert.deepEqual(validateEffortChoice("balanced", false), {
      ok: false,
      reason: "unavailable",
    });
    assert.deepEqual(validateEffortChoice("deep", true), {
      ok: false,
      reason: "invalid",
    });
    assert.deepEqual(validateEffortChoice("BALANCED", true), {
      ok: false,
      reason: "invalid",
    });
    assert.deepEqual(validateEffortChoice(1, true), {
      ok: false,
      reason: "invalid",
    });

    assert.equal(getEffortLabel("fast"), "Fast");
    assert.equal(getEffortLabel("balanced"), "Balanced");
  });
});

describe("effort composer components", () => {
  it("renders EffortSlider bounded to Fast and Balanced with disabled Deep outside the range", () => {
    const html = renderToStaticMarkup(
      createElement(EffortSlider, {
        value: "balanced",
        onChange: () => undefined,
      })
    );

    assert.match(html, /type="range"/);
    assert.match(html, /min="0"/);
    assert.match(html, /max="1"/);
    assert.match(html, /step="1"/);
    assert.match(html, /value="1"/);
    assert.match(
      html,
      /aria-valuetext="Balanced\. Focused searches with an optional follow\u2011up\."/
    );
    assert.match(html, /aria-pressed="false"[^>]*min-h-6[^>]*>Fast</);
    assert.match(html, /aria-pressed="true"[^>]*min-h-6[^>]*>Balanced</);
    assert.match(html, /aria-disabled="true"[\s\S]*Deep[\s\S]*Coming soon/);
    assert.doesNotMatch(html, /opacity-60/);
    assert.doesNotMatch(html, /Faster|Smarter/);
    assert.match(html, new RegExp(getEffortOption("balanced").hint));
  });

  it("hides the effort label when Balanced is disabled", () => {
    const models = [{ id: "openai/gpt-oss-120b", label: "GPT-OSS 120B" }];
    const offHtml = renderToStaticMarkup(
      createElement(ModelMenu, {
        model: "openai/gpt-oss-120b",
        effort: "balanced",
        balancedEnabled: false,
        models,
      })
    );
    assert.match(offHtml, /aria-label="Model: GPT-OSS 120B"/);
    assert.doesNotMatch(offHtml, /Balanced/);

    const onHtml = renderToStaticMarkup(
      createElement(ModelMenu, {
        model: "openai/gpt-oss-120b",
        effort: "balanced",
        balancedEnabled: true,
        models,
      })
    );
    assert.match(onHtml, /aria-label="Model: GPT-OSS 120B, Effort: Balanced"/);
    assert.match(onHtml, />Balanced</);
  });

  it("renders inline EffortUnavailableNotice with explicit Switch to Fast action", () => {
    const html = renderToStaticMarkup(
      createElement(EffortUnavailableNotice, {
        message:
          "Balanced mode isn’t available right now. Choose Fast to send your message.",
        onSwitchToFast: () => undefined,
        onDismiss: () => undefined,
      })
    );
    assert.match(html, /@container/);
    assert.match(html, /@max-\[440px\]:flex-col/);
    assert.match(html, /role="status"/);
    assert.match(html, /Balanced mode isn’t available right now/);
    assert.match(html, /Switch to Fast/);
    assert.match(html, /Dismiss notice/);
  });
});
