import type { ExtraProps } from "streamdown";

type HtmlElement = NonNullable<ExtraProps["node"]>;
type HtmlParent = Pick<HtmlElement, "children">;

const CITATION_PATTERN =
  /(?<!\[)\[([1-9]\d*)\](?!\])|【([1-9]\d*)】|［([1-9]\d*)］/g;
const LITERAL_ELEMENTS = new Set(["a", "code", "pre"]);

/** Turn the backend's [n] (or fullwidth 【n】) citation syntax into links after Markdown is parsed. */
export function rehypeCitations() {
  return transformChildren;
}

function transformChildren(parent: HtmlParent): void {
  parent.children = parent.children.flatMap((node) => {
    if (node.type === "text") return citationNodes(node.value);

    if (node.type === "element" && !LITERAL_ELEMENTS.has(node.tagName)) {
      transformChildren(node);
    }

    return [node];
  });
}

function makeCitationElement(citation: number, label: string): HtmlElement {
  return {
    type: "element",
    tagName: "a",
    properties: { href: `#cite-${citation}`, dataCitation: citation },
    children: [{ type: "text", value: label }],
  };
}

function bindTrailingSpace(text: string): string {
  // Replace a single trailing space before a citation with NBSP so citations don't orphan-wrap onto a new line.
  return text.replace(/(\S)[ \t]+$/, "$1\u00A0");
}

function citationNodes(text: string): HtmlElement["children"] {
  const nodes: HtmlElement["children"] = [];
  let offset = 0;
  let pendingGroup: HtmlElement[] = [];

  const flushGroup = () => {
    if (pendingGroup.length === 0) return;
    if (pendingGroup.length === 1) {
      nodes.push(pendingGroup[0]!);
    } else {
      nodes.push({
        type: "element",
        tagName: "span",
        properties: {
          className: [
            "inline-flex",
            "items-baseline",
            "gap-0.5",
            "whitespace-nowrap",
            "align-baseline",
          ],
        },
        children: pendingGroup,
      });
    }
    pendingGroup = [];
  };

  for (const match of text.matchAll(CITATION_PATTERN)) {
    const label = match[1] ?? match[2] ?? match[3];
    const citation = Number(label);
    if (!label || !Number.isSafeInteger(citation)) continue;

    const between = text.slice(offset, match.index);
    const isAdjacentCitation =
      pendingGroup.length > 0 && /^[ \t,]*$/.test(between);

    if (!isAdjacentCitation) {
      flushGroup();
      if (between) {
        nodes.push({ type: "text", value: bindTrailingSpace(between) });
      }
    }

    pendingGroup.push(makeCitationElement(citation, label));
    offset = match.index + match[0].length;
  }

  flushGroup();

  if (offset < text.length) {
    nodes.push({ type: "text", value: text.slice(offset) });
  }

  return nodes;
}
