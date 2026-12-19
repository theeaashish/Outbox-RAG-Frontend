import assert from "node:assert/strict";
import { it } from "node:test";
import { activeProjectIdForRoute } from "./project-path";

it("only defaults a new chat to the first project when the URL omits the selection", () => {
  const route = {
    pathname: "/dashboard",
    projectId: undefined,
    defaultProjectId: "first",
  };
  assert.equal(
    activeProjectIdForRoute({ ...route, requestedProjectId: "missing" }),
    "missing"
  );
  assert.equal(
    activeProjectIdForRoute({ ...route, requestedProjectId: null }),
    "first"
  );
  assert.equal(
    activeProjectIdForRoute({ ...route, requestedProjectId: "" }),
    ""
  );
});
