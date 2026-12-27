import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { rehypeCitations } from "./rehype-citations";

type Node = {
  type: string;
  value?: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
};

function runTransform(children: Node[]): Node[] {
  const parent = { children };
  rehypeCitations()(parent as never);
  return parent.children;
}

describe("rehypeCitations", () => {
  it("wraps a trailing word and single citation in a nowrap span", () => {
    const out = runTransform([
      {
        type: "text",
        value: "Add OpenTelemetry spans to your pipeline. [2]",
      },
    ]);

    assert.equal(out.length, 2);
    assert.deepEqual(out[0], {
      type: "text",
      value: "Add OpenTelemetry spans to your ",
    });
    assert.equal(out[1]?.tagName, "span");
    assert.deepEqual(out[1]?.properties?.className, ["whitespace-nowrap"]);
    assert.deepEqual(out[1]?.children?.[0], {
      type: "text",
      value: "pipeline.\u202F",
    });
    assert.equal(out[1]?.children?.[1]?.properties?.dataCitation, 2);
  });

  it("groups adjacent citations with gap-1 and binds them to the trailing token", () => {
    const out = runTransform([
      {
        type: "text",
        value: "Test caching. [3] [4] Next step.",
      },
    ]);

    assert.equal(out.length, 3);
    assert.deepEqual(out[0], { type: "text", value: "Test " });
    assert.deepEqual(out[2], { type: "text", value: " Next step." });

    const wrapper = out[1]!;
    assert.deepEqual(wrapper.properties?.className, ["whitespace-nowrap"]);
    assert.deepEqual(wrapper.children?.[0], {
      type: "text",
      value: "caching.\u202F",
    });

    const group = wrapper.children?.[1];
    assert.ok(group);
    assert.deepEqual(group.properties?.className, [
      "inline-flex",
      "items-center",
      "gap-1",
      "whitespace-nowrap",
      "align-[0.14em]",
    ]);
    assert.deepEqual(
      group.children?.map((c) => c.properties?.dataCitation),
      [3, 4]
    );
  });

  it("binds citations with no preceding space without introducing whitespace", () => {
    const out = runTransform([
      { type: "text", value: "Measure trade-offs.[1]" },
    ]);

    assert.deepEqual(out[0], { type: "text", value: "Measure " });
    assert.deepEqual(out[1]?.children?.[0], {
      type: "text",
      value: "trade-offs.",
    });
    assert.equal(out[1]?.children?.[1]?.properties?.dataCitation, 1);
  });

  it("falls back to NBSP without wrapping very long tokens", () => {
    const longToken = "a".repeat(32);
    const out = runTransform([{ type: "text", value: `${longToken} [1]` }]);

    assert.deepEqual(out[0], { type: "text", value: `${longToken}\u00A0` });
    assert.equal(out[1]?.tagName, "a");
    assert.equal(out[1]?.properties?.dataCitation, 1);
  });

  it("skips citations inside links, inline code, and pre blocks", () => {
    for (const tagName of ["a", "code", "pre"]) {
      const node: Node = {
        type: "element",
        tagName,
        children: [{ type: "text", value: "example [1]" }],
      };
      const out = runTransform([node]);
      assert.equal(out[0]?.children?.[0]?.value, "example [1]");
    }
  });
});
