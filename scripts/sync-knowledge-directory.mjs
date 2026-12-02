import fs from 'node:fs';
import matter from 'gray-matter';

const directory = 'src/content/knowledge';
const orderPath = 'src/data/reading-order.json';
const basePath = '网站知识库.base';
const check = process.argv.includes('--check');
const order = JSON.parse(fs.readFileSync(orderPath, 'utf8'));
const records = fs.readdirSync(directory)
  .filter(file => file.endsWith('.md') && !file.startsWith('_'))
  .map(file => ({file, slug:file.slice(0,-3), parsed:matter(fs.readFileSync(directory+'/'+file,'utf8'))}));
const published = records.filter(({parsed}) => !parsed.data.draft && !parsed.data.redirectTo);
const chapters = new Map(order.flatMap(group => group.sections.map(section => [
  section.id, {group,section},
])));
const updates = [];
let nextOrder = Math.max(0, ...published.map(({parsed}) => Number(parsed.data.readingOrder)||0)) + 10;

for (const record of published) {
  const data=record.parsed.data;
  const placement=chapters.get(data.subtopic);
  if (!placement || placement.group.categoryKey!==data.category) {
    throw new Error(record.slug + ': category / subtopic 必须对应知识目录中的领域与章节');
  }
  if (!Number.isInteger(data.readingOrder) || data.readingOrder<=0) {
    if (check) throw new Error(record.slug + ': 缺少 readingOrder，请执行 npm run sync:knowledge');
    data.readingOrder=nextOrder;
    nextOrder+=10;
    updates.push(record);
  }
}
for (const {group,section} of chapters.values()) {
  const items=published.filter(({parsed}) => parsed.data.category===group.categoryKey && parsed.data.subtopic===section.id)
    .sort((a,b)=>a.parsed.data.readingOrder-b.parsed.data.readingOrder || a.slug.localeCompare(b.slug));
  if (new Set(items.map(item=>item.parsed.data.readingOrder)).size!==items.length) {
    throw new Error(section.id + ': 同一章节中的 readingOrder 必须唯一');
  }
  section.articles=items.map(item=>item.slug);
}
const output=JSON.stringify(order,null,2)+'\n';
const choice=(property, pairs, otherwise)=>pairs.reduceRight((expression,[key,value])=>
  'if(note.'+property+' == '+JSON.stringify(key)+', '+JSON.stringify(value)+', '+expression+')',otherwise);
const baseText=fs.readFileSync(basePath,'utf8');
const base=matter('---\n'+baseText.trimEnd()+'\n---\n').data;
const expected={
  domain:choice('category',order.map(group=>[group.categoryKey,group.title]),'note.category'),
  chapter:choice('subtopic',order.flatMap(group=>group.sections.map(section=>[section.id,section.title])),'note.subtopic'),
  chapterOrder:choice('subtopic',order.flatMap(group=>group.sections.map((section,index)=>[section.id,index+1])),'999'),
};
const formulasChanged=Object.entries(expected).some(([key,value])=>base.formulas?.[key]!==value);
if (check) {
  if (output!==fs.readFileSync(orderPath,'utf8').replace(/\r\n/g,'\n') || formulasChanged)
    throw new Error('知识目录与 Markdown / Bases 属性不同步，请先执行 npm run sync:knowledge');
} else {
  for (const record of updates) fs.writeFileSync(directory+'/'+record.file,matter.stringify(record.parsed.content,record.parsed.data));
  if (output!==fs.readFileSync(orderPath,'utf8').replace(/\r\n/g,'\n')) fs.writeFileSync(orderPath,output);
  if (formulasChanged) {
    base.formulas={...base.formulas,...expected};
    for (const view of base.views??[]) {
      if (view.groupBy?.property==='formula.domain' && view.groupOrder)
        view.groupOrder=order.map(group=>group.title);
    }
    fs.writeFileSync(basePath,matter.stringify('',base).replace(/^---\r?\n/,'').replace(/\r?\n---\s*$/,'')+'\n');
  }
}
console.log('Knowledge directory synchronized: '+published.length+' public articles, '+order.length+' domains.');

