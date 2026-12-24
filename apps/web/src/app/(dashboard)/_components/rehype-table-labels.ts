import type { ExtraProps } from "streamdown";

type Element = NonNullable<ExtraProps["node"]>;
type Parent = Pick<Element, "children">;

function childrenOf(parent: Parent, tag: string) {
  return parent.children.filter(
    (node): node is Element => node.type === "element" && node.tagName === tag
  );
}

function textContent(node: Element["children"][number]): string {
  if (node.type === "text") return node.value;
  return node.type === "element" ? node.children.map(textContent).join("") : "";
}

// CSS can repeat each heading above its value without changing what gets
// copied or exported. Keep the header visible until the first row arrives.
function labelTable(table: Element) {
  const head = childrenOf(table, "thead")[0];
  const body = childrenOf(table, "tbody")[0];
  if (!head || !body) return;

  const header = childrenOf(head, "tr")[0];
  const rows = childrenOf(body, "tr");
  if (!header || !rows.length) return;

  const columns = childrenOf(header, "th");
  if (columns.length < 3) return;

  const labels = columns.map((cell) => textContent(cell).trim());
  table.properties.className = [
    columns.length >= 6 ? "chat-table-stack" : "@max-lg:chat-table-stack",
  ];
  for (const row of rows) {
    childrenOf(row, "td").forEach((cell, index) => {
      cell.properties.dataLabel = labels[index] || undefined;
    });
  }
}

export function rehypeTableLabels() {
  return function visit(parent: Parent) {
    for (const node of parent.children) {
      if (node.type !== "element") continue;
      if (node.tagName === "table") labelTable(node);
      else visit(node);
    }
  };
}
