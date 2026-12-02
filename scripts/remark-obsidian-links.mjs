import { slug as slugHeading } from 'github-slugger';
import { parseKnowledgeLink } from '../src/lib/knowledgeLinks.mjs';

/** Convert note-relative links and public attachments into deployed URLs. */
export default function remarkObsidianLinks({ base = '/' } = {}) {
  const prefix = base.replace(/\/$/, '');
  return (tree, file) => {
    const source = String(file.path ?? '').replaceAll('\\', '/');
    if (!/\/src\/content\/knowledge\/[^/]+\.md$/.test(source)) return;

    function visit(node) {
      if (node.type === 'link' || node.type === 'definition') {
        const target = parseKnowledgeLink(node.url);
        if (target?.local) {
          const fragment = target.fragment ? `#${slugHeading(decodeURIComponent(target.fragment))}` : '';
          node.url = `${prefix}/knowledge/${target.slug}/${fragment}`;
        }
      }
      if (node.type === 'image' || node.type === 'link' || node.type === 'definition') {
        const attachment = node.url.match(/^\.\.\/\.\.\/\.\.\/public\/((?:images|gifs|videos)\/.*)$/);
        if (attachment) node.url = `${prefix}/${attachment[1]}`;
      }
      for (const child of node.children ?? []) visit(child);
    }
    visit(tree);
  };
}
