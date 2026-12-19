// Mobile uses the same mounted content in an overlay above a zero-width panel.
export function filePanelLayout({
  visible,
  isDesktop,
  uploading,
}: {
  visible: boolean;
  isDesktop: boolean;
  uploading: boolean;
}) {
  const docked = visible && isDesktop;
  return {
    docked,
    canResize: docked && !uploading,
    collapsible: !docked || !uploading,
  };
}
