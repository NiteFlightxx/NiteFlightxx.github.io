import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMath from 'remark-math';
import katex from 'katex';
import GithubSlugger from 'github-slugger';

const root = 'src/content/math-physics';
const parser = unified().use(remarkParse).use(remarkMath);
const plan = fs.readFileSync('docs/knowledge-system-v2-plan.md', 'utf8');
const volumes = JSON.parse(fs.readFileSync('src/data/math-physics-volumes.json', 'utf8'));
const expected = new Map();
let current;
for (const line of plan.split(/\r?\n/)) {
  const chapter = line.match(/^#### 第 (\d+) 章 · (.*?)（原编号 (\d+)）$/);
  if (chapter) {
    current = { order: Number(chapter[1]), title: chapter[2], lectures: [] };
    expected.set(chapter[3], current);
  } else if (line.startsWith('### ')) {
    current = undefined;
  }
  const lecture = line.match(/^- \*\*(\d+\.\d+ .+?)\*\*$/);
  if (current && lecture) current.lectures.push(lecture[1]);
}

const entries = new Set();
let lectures = 0;
let formulas = 0;
const built = process.argv.includes('--html');
const readHtml = route => fs.readFileSync(path.join('dist', route, 'index.html'), 'utf8');
const base = matter('---\n' + fs.readFileSync('网站知识库.base', 'utf8').trimEnd() + '\n---\n').data;
const volumeRoute = id => 'knowledge/math-physics/' + id;
const notes = new Map(volumes.map(volume => [
  path.resolve(root, volume.id, volume.id + '.md'), volume,
]));

function validateLinks(tree, file, html) {
  function visit(node) {
    if (node.type === 'math' || node.type === 'inlineMath') {
      katex.renderToString(node.value, { throwOnError: true, displayMode: node.type === 'math' });
      formulas++;
    }
    if (node.type === 'link' && /^\.\.?\//.test(node.url)) {
      const [notePath, fragment] = node.url.split('#', 2);
      const target = path.resolve(path.dirname(file), notePath);
      assert.ok(fs.existsSync(target), file + ': ' + node.url);
      const volume = notes.get(target);
      assert.ok(volume, file + ': invalid target document ' + node.url);
      assert.ok(fragment, file + ': missing chapter anchor ' + node.url);
      const chapter = volume.chapters.find(chapter => chapter.heading === decodeURIComponent(fragment));
      assert.ok(chapter, file + ': missing target chapter ' + node.url);
      if (html) {
        const route = volumeRoute(volume.id);
        const links = Array.from(html.matchAll(/href="([^"]+)"/g), match => decodeURIComponent(match[1]));
        assert.ok(links.includes('/' + route + '/#' + chapter.anchor), file + ': missing rendered link ' + route);
        assert.ok(readHtml(route).includes('id="' + chapter.anchor + '"'), route + ': missing chapter anchor');
      }
    }
    for (const child of node.children ?? []) visit(child);
  }
  visit(tree);
}

for (const volume of volumes) {
  assert.ok(base.filters.and[0].or.includes('file.folder == "' + root + '/' + volume.id + '"'), volume.id);
  const directory = path.join(root, volume.id);
  const filename = volume.id + '.md';
  assert.deepEqual(fs.readdirSync(directory).filter(file => file.endsWith('.md')), [filename]);
  const file = path.join(directory, filename);
  const { data, content } = matter(fs.readFileSync(file, 'utf8'));
  assert.equal(data.volume, volume.id, file);
  assert.equal(data.volumeOrder, volume.number, file);
  assert.equal(data.chapterCount, volume.chapters.length, file);
  const tree = parser.parse(content);
  const headingNodes = tree.children.filter(node => node.type === 'heading');
  const headingText = node => node.children.map(child => child.value ?? child.children?.map(part => part.value ?? '').join('') ?? '').join('');
  const sections = [];
  const slugger = new GithubSlugger();
  for (const node of headingNodes) {
    const text = headingText(node);
    const anchor = slugger.slug(text);
    if (node.depth === 2) sections.push({ text, anchor, headings: [] });
    else {
      assert.ok(sections.length, file + ': section before chapter');
      sections.at(-1).headings.push({ depth: node.depth, text, anchor });
    }
  }
  assert.equal(sections.length, volume.chapters.length, file);
  const route = volumeRoute(volume.id);
  const html = built ? readHtml(route) : '';
  if (built) {
    assert.doesNotMatch(html, /class="katex-error"/, route);
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1, route);
    const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), match => match[1]);
    assert.equal(new Set(ids).size, ids.length, route + ': duplicate rendered IDs');
    if (data.draft) assert.doesNotMatch(html, /data-pagefind-body/, route);
  }
  for (const [index, chapter] of volume.chapters.entries()) {
    const section = sections[index];
    assert.equal(section.text, chapter.heading, file);
    assert.equal(section.anchor, chapter.anchor, file);
    assert.equal(chapter.chapterOrder, index + 1, file);
    assert.ok(!entries.has(chapter.chapterId), 'Duplicate chapter ID ' + chapter.chapterId);
    entries.add(chapter.chapterId);
    const lectureTitles = section.headings.filter(h => h.depth === 3).map(h => h.text);
    assert.deepEqual(lectureTitles, chapter.lectures, file);
    if (volume.number < 8) {
      const chapterPlan = expected.get(chapter.chapterId);
      assert.ok(chapterPlan, 'Unknown chapter ID ' + chapter.chapterId);
      assert.equal(chapter.title, chapterPlan.title, file);
      assert.equal(chapter.chapterOrder, chapterPlan.order, file);
      assert.deepEqual(lectureTitles, chapterPlan.lectures, file);
      assert.ok(section.headings.some(h => h.text === '章末计算与自我测试'), file);
      lectures += lectureTitles.length;
    }
    const currentAnchors = new Set(section.headings.map(h => h.anchor));
    for (const anchor of Object.values(chapter.legacyFragments)) {
      assert.ok(currentAnchors.has(anchor), file + ': missing legacy anchor ' + anchor);
    }
    if (built) {
      for (const h of [section, ...section.headings]) {
        assert.ok(html.includes('id="' + h.anchor + '"'), route + ': missing anchor ' + h.anchor);
      }
      const legacy = readHtml(route + '/' + chapter.slug);
      assert.match(legacy, /location\.replace/);
      assert.ok(legacy.includes('/' + route + '/#' + chapter.anchor), route + ': missing legacy redirect');
    }
  }
  if (volume.number < 8) {
    assert.equal(data.lectureCount, volume.chapters.reduce((count, chapter) => count + chapter.lectures.length, 0), file);
  }
  validateLinks(tree, file, html);
}
const guideFile = path.join(root, '00-guide', 'README.md');
validateLinks(parser.parse(matter(fs.readFileSync(guideFile, 'utf8')).content), guideFile, '');
assert.equal(volumes.length, 8);
assert.equal(entries.size, expected.size + 8);
assert.equal(lectures, [...expected.values()].reduce((total, chapter) => total + chapter.lectures.length, 0));
for (const id of expected.keys()) assert.ok(entries.has(id), 'Missing chapter ' + id);
const docs = fs.readdirSync(root, { recursive: true }).filter(file => file.endsWith('.md'));
assert.equal(docs.length, 9, 'Expected eight volume documents and guide');
console.log('Math/physics audit passed: 8 volume documents, ' + expected.size + ' chapters, ' + lectures + ' lecture groups, 8 research topics, ' + formulas + ' formulas' + (built ? ', preview HTML verified' : '') + '.');
