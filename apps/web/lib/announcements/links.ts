import { fromMarkdown } from "mdast-util-from-markdown";
import { visit } from "unist-util-visit";

/** Banner links may only go to web pages, so `javascript:` and similar links are never stored. */
export const isAllowedLinkUrl = (url: string) => {
  try {
    const { protocol } = new URL(url);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
};

/** Every link destination in a Markdown message, including reference-style definitions. */
export const findLinkUrls = (markdown: string): string[] => {
  const tree = fromMarkdown(markdown);
  const urls: string[] = [];

  visit(tree, "link", (node) => {
    urls.push(node.url);
  });
  visit(tree, "definition", (node) => {
    urls.push(node.url);
  });

  return urls;
};

export const hasDisallowedLinks = (markdown: string) =>
  findLinkUrls(markdown).some((url) => !isAllowedLinkUrl(url));
