import type { ExtraProps } from "streamdown";

type HtmlElement = NonNullable<ExtraProps["node"]>;
type HtmlParent = Pick<HtmlElement, "children">;

const CITATION_PATTERN =
  /(?<!\[)\[([1-9]\d*)\](?!\])|【([1-9]\d*)】|［([1-9]\d*)］/g;
const LITERAL_ELEMENTS = new Set(["a", "code", "pre"]);
// Capture a short trailing token so the browser never orphan-wraps a citation onto its own line.
const TRAILING_TOKEN_PATTERN = /^([\s\S]*?)(?<!\S)(\S{1,24})([ \t]*)$/;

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
  // Replace trailing spaces before a citation with NBSP when the preceding token is too long to wrap.
  return text.replace(/(\S)[ \t]+$/, "$1\u00A0");
}

function splitTrailingToken(text: string): {
  prefix: string;
  tail: string | null;
} {
  const match = TRAILING_TOKEN_PATTERN.exec(text);
  if (!match) {
    return { prefix: bindTrailingSpace(text), tail: null };
  }

  const prefix = match[1] ?? "";
  const token = match[2] ?? "";
  const trailingSpace = match[3] ? "\u202F" : "";
  return { prefix, tail: `${token}${trailingSpace}` };
}

function citationNodes(text: string): HtmlElement["children"] {
  const nodes: HtmlElement["children"] = [];
  let offset = 0;
  let pendingGroup: HtmlElement[] = [];
  let pendingTail: string | null = null;

  const flushGroup = () => {
    if (pendingGroup.length === 0) return;

    const citationNode: HtmlElement =
      pendingGroup.length === 1
        ? pendingGroup[0]!
        : {
            type: "element",
            tagName: "span",
            properties: {
              className: [
                "inline-flex",
                "items-center",
                "gap-1",
                "whitespace-nowrap",
                "align-[0.14em]",
              ],
            },
            children: pendingGroup,
          };

    if (pendingTail) {
      nodes.push({
        type: "element",
        tagName: "span",
        properties: {
          className: ["whitespace-nowrap"],
        },
        children: [{ type: "text", value: pendingTail }, citationNode],
      });
    } else {
      nodes.push(citationNode);
    }

    pendingGroup = [];
    pendingTail = null;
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
        const { prefix, tail } = splitTrailingToken(between);
        if (prefix) {
          nodes.push({ type: "text", value: prefix });
        }
        pendingTail = tail;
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
