/** Recognize both local Obsidian note links and existing website links.
 * @param {string} url
 */
export function parseKnowledgeLink(url) {
  const local = url.match(/^(?:\.\/)?([a-z0-9_-]+)\.md(?:#(.*))?$/i);
  if (local) return { slug: local[1].toLowerCase(), fragment: local[2], local: true };
  const website = url.match(/^(?:https?:\/\/niteflightxx\.github\.io)?\/?knowledge\/([a-z0-9_-]+)\/?(?:#(.*))?$/i);
  if (website) return { slug: website[1].toLowerCase(), fragment: website[2], local: false };
  return undefined;
}

/** @param {string} markdown */
export function extractKnowledgeLinks(markdown) {
  const links = new Set();
  for (const match of markdown.matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = parseKnowledgeLink(match[1]);
    if (target) links.add(target.slug);
  }
  return [...links];
}
