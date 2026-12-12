import type { ReadingGroup } from '../lib/readingOrder';
import { articleHref } from '../lib/readingOrder';
import { compactTitle } from '../lib/research';

export default function DocumentNavigation({ groups, current }: { groups: ReadingGroup[]; current: string }) {
  const book = current.startsWith('books/') ? current.split('/')[1] : undefined;
  const mathPhysics = current.startsWith('math-physics/');
  return <nav className="document-navigation" aria-label="知识库文档目录">
    <div className="document-nav-header"><a href={`${import.meta.env.BASE_URL}knowledge/`}>知识库</a><a href={`${import.meta.env.BASE_URL}knowledge/${mathPhysics ? 'math-physics/' : book ? 'books/' + book + '/' : 'library/'}`}>{mathPhysics ? '八卷书架' : book ? '全书目录' : '全部文档 ↗'}</a></div>
    {groups.map(group => <details key={group.id} data-directory-key={'domain:'+group.id} data-directory-current={group.sections.some(section => section.articles.some(article => article.slug === current)) ? 'true' : undefined} open={group.sections.some(section => section.articles.some(article => article.slug === current))}>
      <summary>{group.title}<small>{group.sections.reduce((count, section) => count + section.articles.length, 0)}</small></summary>
      {group.sections.map(section => <details className="document-nav-section" key={section.id ?? section.title} data-reading-mode={section.mode} data-directory-key={'chapter:'+group.id+':'+section.id} data-directory-current={section.articles.some(article => article.slug === current) ? 'true' : undefined} open={section.articles.some(article => article.slug === current)}><summary>{section.title}<small>{section.articles.length}</small></summary><ol>{section.articles.map((article, index) => <li key={article.slug}><a href={articleHref(article.slug)} aria-current={article.slug === current ? 'page' : undefined}>{section.mode === 'sequence' && <i>{index + 1}. </i>}{compactTitle(article.title)}</a></li>)}</ol></details>)}
    </details>)}
    {!book && !mathPhysics && <a className="document-nav-footer" href={`${import.meta.env.BASE_URL}knowledge/graph/`}>知识图谱 ↗</a>}
  </nav>;
}
