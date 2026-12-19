import assert from "node:assert/strict";
import { it } from "node:test";
import { filePanelLayout } from "./file-panel";

it("prevents drag and collapse during a desktop upload", () => {
  const panel = { visible: true, isDesktop: true };
  assert.deepEqual(filePanelLayout({ ...panel, uploading: true }), {
    docked: true,
    canResize: false,
    collapsible: false,
  });
  assert.deepEqual(filePanelLayout({ ...panel, uploading: false }), {
    docked: true,
    canResize: true,
    collapsible: true,
  });
});

it("allows the mobile overlay to release the panel width without enabling drag", () => {
  assert.deepEqual(
    filePanelLayout({ visible: true, isDesktop: false, uploading: true }),
    {
      docked: false,
      canResize: false,
      collapsible: true,
    }
  );
});
