import { slug as slugHeading } from 'github-slugger';
import path from 'node:path';
import { parseKnowledgeLink } from '../src/lib/knowledgeLinks.mjs';

/** Convert note-relative links and public attachments into deployed URLs. */
export default function remarkObsidianLinks({ base = '/' } = {}) {
  const prefix = base.replace(/\/$/, '');
  return (tree, file) => {
    const source = String(file.path ?? '').replaceAll('\\', '/');
    const contentPath = source.match(/\/src\/content\/(.+\.md)$/)?.[1];
    const isBook = /\/src\/content\/books\/[^/]+\/[^/]+\.md$/.test(source);
    const isMathPhysics = /\/src\/content\/math-physics\/[^/]+\/[^/]+\.md$/.test(source);
    if (!isBook && !isMathPhysics && !/\/src\/content\/knowledge\/[^/]+\.md$/.test(source)) return;

    function visit(node) {
      if (node.type === 'link' || node.type === 'definition') {
        const [notePath, fragmentText] = node.url.split('#', 2);
        const note = contentPath && /^\.{1,2}\//.test(notePath)
          ? path.posix.normalize(path.posix.join(path.posix.dirname(contentPath), notePath))
          : undefined;
        const chapter = note?.match(/^books\/([a-z0-9_-]+)\/([a-z0-9_-]+)\.md$/i);
        const mathPhysicsChapter = note?.match(/^math-physics\/([a-z0-9_-]+)\/([a-z0-9_-]+)\.md$/i);
        const target = parseKnowledgeLink(isBook ? node.url.replace(/^\.\.\/\.\.\/knowledge\//, '') : node.url);
        if (chapter) {
          const fragment = fragmentText ? `#${slugHeading(decodeURIComponent(fragmentText))}` : '';
          node.url = `${prefix}/knowledge/books/${chapter[1]}/${chapter[2]}/${fragment}`;
        }
        else if (mathPhysicsChapter) {
          const fragment = fragmentText ? `#${slugHeading(decodeURIComponent(fragmentText))}` : '';
          const volume = mathPhysicsChapter[1];
          const document = mathPhysicsChapter[2];
          const route = document === volume ? volume : `${volume}/${document}`;
          node.url = `${prefix}/knowledge/math-physics/${route}/${fragment}`;
        }
        else if (target?.local) {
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
