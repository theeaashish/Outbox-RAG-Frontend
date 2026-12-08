import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
} from "next/constants";
import config from "./next.config";

function withApiUrl(value: string | undefined, test: () => void) {
  const previous = process.env.NEXT_PUBLIC_API_URL;
  if (value === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = value;

  try {
    test();
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = previous;
  }
}

describe("production API configuration", () => {
  it("rejects missing or invalid API base URLs before a production build", () => {
    for (const value of [
      undefined,
      "",
      " /api",
      "api.example.test",
      "ftp://api.example.test",
      "https://user:pass@api.example.test",
      "https://api.example.test?",
      "https://api.example.test#fragment",
    ]) {
      withApiUrl(value, () => {
        assert.throws(
          () => config(PHASE_PRODUCTION_BUILD),
          /NEXT_PUBLIC_API_URL/
        );
      });
    }
  });

  it("accepts an HTTP local API and an HTTPS API with a path prefix", () => {
    for (const value of [
      "http://localhost:8000",
      "https://api.example.test/rag",
    ]) {
      withApiUrl(value, () =>
        assert.doesNotThrow(() => config(PHASE_PRODUCTION_BUILD))
      );
    }
  });

  it("allows development without a configured API", () => {
    withApiUrl(undefined, () =>
      assert.doesNotThrow(() => config(PHASE_DEVELOPMENT_SERVER))
    );
  });
});
