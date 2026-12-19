import assert from "node:assert/strict";
import { it } from "node:test";
import { listAllProjects } from "./api";
import type { Project } from "./types";

it("loads projects beyond the first batch and de-duplicates overlapping pages", async () => {
  const projects = Array.from(
    { length: 101 },
    (_, index): Project => ({
      id: String(index),
      knowledge_base_id: "kb-" + index,
      name: "Project " + index,
      description: null,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    })
  );
  const originalFetch = globalThis.fetch;
  const { signal } = new AbortController();
  const offsets: number[] = [];
  try {
    globalThis.fetch = async (input, init) => {
      assert.equal(init?.signal, signal);
      const url = new URL(String(input), "http://localhost");
      const offset = Number(url.searchParams.get("offset"));
      offsets.push(offset);
      assert.equal(url.searchParams.get("limit"), "100");
      return Response.json({
        results: offset === 0 ? projects.slice(0, 100) : projects.slice(99),
      });
    };
    assert.deepEqual(await listAllProjects({ signal }), projects);
    assert.deepEqual(offsets, [0, 100]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
