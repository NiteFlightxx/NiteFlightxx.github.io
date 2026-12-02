import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { slug } from 'github-slugger';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMath from 'remark-math';
import katex from 'katex';

const books = JSON.parse(fs.readFileSync('src/data/books.json', 'utf8'));
const built = process.argv.includes('--html');
const readHtml = route => fs.readFileSync(path.join('dist', route, 'index.html'), 'utf8');
let chapters = 0;
let lectures = 0;
const expectedFiles = new Set();
const base = matter('---\n' + fs.readFileSync('网站知识库.base', 'utf8').trimEnd() + '\n---\n').data;
assert.deepEqual(base.views.slice(0, 3).map(view => view.name), ['书籍目录', '章节卡片', '讲义审校']);

for (const book of books) {
  const directory = 'src/content/books/' + book.id;
  const bookRoute = 'knowledge/books/' + book.id;
  const contents = built ? readHtml(bookRoute) : '';
  assert.ok(base.filters.and[0].or.includes('file.folder == "' + directory + '"'), 'Missing Bases folder ' + directory);
  for (const [index, chapter] of book.chapters.entries()) {
    const filename = directory + '/' + chapter.slug + '.md';
    expectedFiles.add(path.normalize(filename));
    const parsed = matter(fs.readFileSync(filename, 'utf8'));
    assert.equal(parsed.data.book, book.id, filename);
    assert.equal(parsed.data.chapter, index + 1, filename);
    assert.equal(parsed.data.title, chapter.title, filename);
    assert.equal(parsed.data.draft, false, filename);
    const tree = unified().use(remarkParse).use(remarkMath).parse(parsed.content);
    const sectionTitles = [...parsed.content.matchAll(/^## (.+)$/gm)].map(match => match[1].trim());
    assert.deepEqual(sectionTitles, chapter.lectures, filename);
    const sections = parsed.content.split(/^## .+$/m).slice(1);
    assert.ok(sections.every(section => section.trim().length > 40), filename + ': empty lecture');
    assert.equal((parsed.content.match(/^\*\*贯穿算例｜.+\*\*$/gm) ?? []).length, 1, filename + ': expected a chapter case study');
    const referenceSlugs = [];
    const chapterLinks = [];
    function visit(node) {
      if (node.type === 'math' || node.type === 'inlineMath') {
        katex.renderToString(node.value, { throwOnError: true, displayMode: node.type === 'math' });
      }
      if (node.type === 'link' && /^\.{1,2}\//.test(node.url)) {
        const [notePath, fragment] = node.url.split('#', 2);
        const target = path.resolve(directory, notePath);
        assert.ok(fs.existsSync(target), filename + ': missing reference ' + node.url);
        const reference = node.url.match(/^\.\.\/\.\.\/knowledge\/([^/]+)\.md$/);
        if (reference) referenceSlugs.push(reference[1]);
        const chapterLink = path.relative('src/content/books', target).replaceAll('\\', '/').match(/^([a-z0-9_-]+)\/([a-z0-9_-]+)\.md$/);
        if (chapterLink) {
          const targetChapter = books.find(book => book.id === chapterLink[1])?.chapters.find(chapter => chapter.slug === chapterLink[2]);
          assert.ok(targetChapter, filename + ': missing catalog entry ' + node.url);
          if (fragment) assert.ok(targetChapter.lectures.some(title => slug(title) === slug(decodeURIComponent(fragment))), filename + ': missing chapter heading ' + node.url);
          chapterLinks.push({ route: 'knowledge/books/' + chapterLink[1] + '/' + chapterLink[2], fragment: fragment ? slug(decodeURIComponent(fragment)) : '' });
        }
      }
      for (const child of node.children ?? []) visit(child);
    }
    visit(tree);
    if (built) {
      const route = bookRoute + '/' + chapter.slug;
      const html = readHtml(route);
      assert.equal((html.match(/<h1\b/g) ?? []).length, 1, route);
      assert.match(html, /data-pagefind-body/);
      assert.doesNotMatch(html, /class="katex-error"/);
      const renderedLinks = [...html.matchAll(/href="([^"]+)"/g)].map(match => decodeURIComponent(match[1]));
      for (const reference of referenceSlugs) {
        assert.ok(html.includes('href="/knowledge/' + reference + '/"'), route + ': invalid rendered reference ' + reference);
        assert.ok(fs.existsSync(path.join('dist', 'knowledge', reference, 'index.html')), route + ': missing rendered reference ' + reference);
      }
      for (const link of chapterLinks) {
        const href = '/' + link.route + '/' + (link.fragment ? '#' + link.fragment : '');
        assert.ok(renderedLinks.includes(href), route + ': invalid rendered chapter link ' + link.route);
        const target = readHtml(link.route);
        if (link.fragment) assert.ok(target.includes('id="' + link.fragment + '"'), route + ': missing rendered chapter heading ' + link.fragment);
      }
      for (const [lectureIndex, title] of chapter.lectures.entries()) {
        const fragment = slug(title);
        assert.ok(html.includes('id="' + fragment + '"'), route + ': missing heading ' + title);
        assert.ok(contents.includes('/' + route + '/#' + fragment), route + ': missing directory link');
        assert.ok(html.includes('data-section-number="' + chapter.number + '.' + (lectureIndex + 1) + '"'), route + ': missing section number');
      }
      const adjacent = html.match(/<nav class="document-adjacent"[\s\S]*?<\/nav>/)?.[0];
      for (const neighbor of [book.chapters[index - 1], book.chapters[index + 1]].filter(Boolean)) {
        assert.ok(adjacent?.includes('/' + bookRoute + '/' + neighbor.slug + '/'), route + ': missing adjacent chapter');
      }
    }
    chapters++;
    lectures += chapter.lectures.length;
  }
}
const actualFiles = fs.readdirSync('src/content/books', { recursive: true }).filter(file => file.endsWith('.md'));
assert.equal(actualFiles.length, expectedFiles.size);
assert.equal(chapters, 31);
assert.equal(lectures, 171);
assert.equal(books.length, 5);
if (built) {
  const overview = readHtml('knowledge/physics-simulation-overview');
  for (const chapter of books.find(book => book.id === 'physics').chapters) {
    assert.ok(overview.includes('href="/knowledge/books/physics/' + chapter.slug + '/"'), 'Overview missing book link ' + chapter.slug);
  }
}
console.log(`Book audit passed: ${books.length} books, ${chapters} chapters, ${lectures} lectures.`);
