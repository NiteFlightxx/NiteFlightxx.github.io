import { useEffect, useMemo, useRef, useState } from 'react';
import Fuse from 'fuse.js';
import { ArrowUpRight, BookOpen, Bookmark, Clock3, Grid2X2, List, Network, Search, X } from 'lucide-react';
import type { ContentArticle } from '../types';
import order from '../data/reading-order.json';
import { highlight } from '../lib/highlight';
import { useReaderState } from '../lib/useReaderState';

const BASE = import.meta.env.BASE_URL;
type Scope = 'all' | 'favorites' | 'recents';
type SortMode = 'topic' | 'date' | 'title';
type ViewMode = 'list' | 'cards';
interface Filters { q:string; category:string; chapter:string; scope:Scope; view:ViewMode; sort:SortMode; difficulty:string; type:string; }
const defaults: Filters = {q:'',category:'all',chapter:'all',scope:'all',view:'cards',sort:'topic',difficulty:'all',type:'all'};
const kindLabels:Record<string,string> = {theory:'原理',algorithm:'算法',source:'源码分析',comparison:'方法比较',practice:'工程实践',experiment:'实验'};
const difficultyLabels = [['all','全部难度'],['foundation','基础'],['intermediate','进阶'],['advanced','高级']];
const typeLabels = [['all','全部类型'],...Object.entries(kindLabels)];
const orderedSlugs = order.flatMap(domain=>domain.sections.flatMap(section=>section.articles));
const topicRank = new Map(orderedSlugs.map((slug,index)=>[slug,index]));
const viewPreference = 'nite.library.view';
const scrollKey = () => 'nite.library.scroll:' + location.pathname + location.search;

function readFilters(): Filters {
  const params = new URLSearchParams(location.search);
  const domain = order.find(d=>d.categoryKey===params.get('category') || d.title===params.get('category'));
  const chapter = domain?.sections.find(s=>s.id===params.get('chapter') || s.title===params.get('chapter'));
  const scope=params.get('scope'), sort=params.get('sort');
  let view = params.get('view');
  try { view ??= localStorage.getItem(viewPreference); } catch { /* preference is optional */ }
  return {q:params.get('q')??'',category:domain?.categoryKey??'all',chapter:chapter?.id??'all',
    scope:scope==='favorites'||scope==='recents'?scope:'all',view:view==='list'?'list':'cards',
    sort:sort==='date'||sort==='title'?sort:'topic',
    difficulty:difficultyLabels.some(([v])=>v===params.get('difficulty'))?params.get('difficulty')!:'all',
    type:typeLabels.some(([v])=>v===params.get('type'))?params.get('type')!:'all'};
}
function writeFilters(filters: Filters, replace: boolean) {
  const url = new URL(location.href);
  (Object.keys(defaults) as (keyof Filters)[]).forEach(key=>{
    if(filters[key]===defaults[key] && key!=='view')url.searchParams.delete(key);
    else url.searchParams.set(key,filters[key]);
  });
  if(url.href!==location.href)history[replace?'replaceState':'pushState'](history.state,'',url);
}

interface SearchResult {slug:string; excerpt?:string;}
interface PagefindResult {url:string; excerpt?:string;}
let pagefind: Promise<{search:(query:string)=>Promise<{results:{data:()=>Promise<PagefindResult>}[]}>}>|undefined;
let fallbackIndex: Promise<Record<string,string>>|undefined;

async function fullTextSearch(articles:ContentArticle[], query:string):Promise<SearchResult[]> {
  try {
    pagefind ??= import(/* @vite-ignore */ BASE+'pagefind/pagefind.js');
    const index=await pagefind;
    const response=await index.search(query);
    const results=await Promise.all(response.results.map(item=>item.data()));
    return results.flatMap(item=>{
      const path=new URL(item.url,location.origin).pathname;
      const match=path.match(/\/knowledge\/([^/]+)\/?$/);
      if(!match)return [];
      const excerpt=item.excerpt ? new DOMParser().parseFromString(item.excerpt,'text/html').body.textContent?.trim() : undefined;
      return [{slug:decodeURIComponent(match[1]),excerpt}];
    });
  } catch {
    // Astro dev has no Pagefind index; retain the existing local full-text endpoint.
    fallbackIndex ??= fetch(BASE+'knowledge-index.json').then(response=>response.ok?response.json():{});
    const body=await fallbackIndex.catch(()=>({} as Record<string,string>));
    return new Fuse(articles.map(article=>({...article,searchText:body[article.slug]??''})),{
      keys:['searchText'], threshold:.25, ignoreLocation:true
    }).search(query).map(result=>({slug:result.item.slug}));
  }
}
export default function KnowledgeView({articles, directory=true}: {articles:ContentArticle[]; lang:'zh'|'en'; directory?:boolean}) {
  const [filters,setFilters]=useState<Filters>(defaults);
  const [ready,setReady]=useState(false);
  const [serverHits,setServerHits]=useState<{query:string;hits:SearchResult[]}|null>(null);
  const latest=useRef(filters);
  const restoreScroll=useRef(false);
  const reader=useReaderState();
  const query=filters.q.trim();
  const fuse=useMemo(()=>new Fuse(articles,{keys:[{name:'title',weight:.4},{name:'aliases',weight:.25},{name:'tags',weight:.15},{name:'excerpt',weight:.1},{name:'category',weight:.05},{name:'subtopic',weight:.05}],threshold:.35,ignoreLocation:true}),[articles]);
  const metaHits=useMemo(()=>query?fuse.search(query).map(item=>({slug:item.item.slug})):[],[fuse,query]);
  const hits=useMemo(()=>{
    const combined = [...(serverHits?.query===query?serverHits.hits:[]),...metaHits];
    return combined.filter((hit,index)=>combined.findIndex(candidate=>candidate.slug===hit.slug)===index);
  }, [serverHits,query,metaHits]);
  const hitBySlug=useMemo(()=>new Map(hits.map(hit=>[hit.slug,hit])),[hits]);
  const searching=Boolean(query&&serverHits?.query!==query);
  const bySlug=useMemo(()=>new Map(articles.map(a=>[a.slug,a])),[articles]);
  const recentOrder=useMemo(()=>new Map(reader.recents.map((r,i)=>[r.slug,i])),[reader.recents]);
  const dateRank=useMemo(()=>new Map(articles.map((a,i)=>[a.slug,i])),[articles]);

  useEffect(()=>{
    const sync=()=>{const next=readFilters();latest.current=next;setFilters(next);};
    sync();setReady(true);
    restoreScroll.current=(performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined)?.type==='back_forward';
    window.addEventListener('popstate',sync);
    const remember=()=>{try{sessionStorage.setItem(scrollKey(),String(window.scrollY));}catch{/* optional */}};
    window.addEventListener('pagehide',remember);
    return()=>{window.removeEventListener('popstate',sync);window.removeEventListener('pagehide',remember);};
  },[]);
  useEffect(()=>{
    if(!query){setServerHits(null);return;}
    let cancelled=false;
    const timer=window.setTimeout(async()=>{const result=await fullTextSearch(articles,query);if(!cancelled)setServerHits({query,hits:result});},140);
    return()=>{cancelled=true;clearTimeout(timer);};
  },[query,articles]);
  useEffect(()=>{
    if(!ready||searching||!restoreScroll.current)return;
    restoreScroll.current=false;
    try{const y=sessionStorage.getItem(scrollKey());if(y!==null)requestAnimationFrame(()=>window.scrollTo(0,Number(y)));}catch{/* optional */}
  },[ready,searching,filters]);
  function change(patch:Partial<Filters>,replace=false){
    const next={...latest.current,...patch};latest.current=next;setFilters(next);writeFilters(next,replace);
    if(patch.view)try{localStorage.setItem(viewPreference,patch.view);}catch{/* optional */}
  }
  const domain=order.find(d=>d.categoryKey===filters.category);
  const domainCounts=new Map(order.map(d=>[d.categoryKey,d.sections.reduce((sum,s)=>sum+s.articles.filter(slug=>bySlug.has(slug)).length,0)]));
  const rank=new Map(hits.map((hit,index)=>[hit.slug,index]));
  const visible=articles.filter(a=>(!query||hitBySlug.has(a.slug)) &&
    (filters.scope!=='favorites'||reader.favorites.includes(a.slug)) && (filters.scope!=='recents'||recentOrder.has(a.slug)) &&
    (filters.category==='all'||a.categoryKey===filters.category) && (filters.chapter==='all'||a.subtopicKey===filters.chapter) &&
    (filters.difficulty==='all'||a.level===filters.difficulty) && (filters.type==='all'||a.kind===filters.type));
  visible.sort((a,b)=>{
    if(filters.scope==='recents')return recentOrder.get(a.slug)!-recentOrder.get(b.slug)!;
    if(filters.sort==='title')return a.title.localeCompare(b.title,'zh-CN');
    if(filters.sort==='date')return dateRank.get(a.slug)!-dateRank.get(b.slug)!;
    if(query)return (rank.get(a.slug)??999)-(rank.get(b.slug)??999);
    return (topicRank.get(a.slug)??999)-(topicRank.get(b.slug)??999);
  });
  const visibleBySlug=new Map(visible.map(a=>[a.slug,a]));
  const grouped=filters.sort==='topic'&&!query&&filters.scope==='all';
  const activeFilters=query||domain||filters.chapter!=='all'||filters.difficulty!=='all'||filters.type!=='all';
  const scopes=[{id:'all' as const,label:'全部文档',icon:BookOpen,count:articles.length},{id:'favorites' as const,label:'收藏',icon:Bookmark,count:reader.favorites.filter(slug=>bySlug.has(slug)).length},{id:'recents' as const,label:'最近阅读',icon:Clock3,count:reader.recents.filter(r=>bySlug.has(r.slug)).length}];

  function renderArticles(items:ContentArticle[]) {
    return <div className={'browser-results '+(filters.view==='cards'?'browser-card-view':'browser-list-view')}>
      {items.map(article=><a className="browser-article" key={article.slug} href={BASE+'knowledge/'+article.slug+'/'}>
        <div className="browser-article-main">
          <span className="note-meta">{kindLabels[article.kind??'']??'文档'}{!grouped&&' · '+article.category+(article.subtopic?' / '+article.subtopic:'')}</span>
          <h2>{highlight(article.title,query)}</h2>
          <p>{highlight((serverHits?.query===query?serverHits.hits.find(hit=>hit.slug===article.slug)?.excerpt:undefined)||article.excerpt||'',query)}</p>
          {filters.view==='cards'&&<div className="browser-article-tags">{article.tags.slice(0,3).map(tag=><span key={tag}>{tag}</span>)}</div>}
        </div>
        <div className="browser-article-end"><span>{article.readTime}</span>{filters.sort==='date'&&<span>{article.date}</span>}<ArrowUpRight size={16}/></div>
      </a>)}
    </div>;
  }
  return <div className="knowledge-directory">
    <header className="directory-heading"><div><h1>知识库</h1><p>按工程数学、物理模拟、角色动画、控制和引擎工程浏览。</p></div><a href={BASE+'knowledge/graph/'}><Network size={16}/>知识图谱</a></header>
    <div className="browser-search"><Search size={20}/><label className="sr-only" htmlFor="knowledge-query">搜索知识库</label><input id="knowledge-query" value={filters.q} onChange={event=>change({q:event.target.value},true)} placeholder="搜索概念、公式、正文或 UE 类型…"/>{filters.q&&<button type="button" aria-label="清除关键词" onClick={()=>change({q:''},true)}><X size={17}/></button>}</div>
    <nav className="directory-scopes" aria-label="浏览范围">{scopes.map(({id,label,icon:Icon,count})=><button type="button" aria-pressed={filters.scope===id} key={id} onClick={()=>change({scope:id})}><Icon size={16}/>{label}<small>{count}</small></button>)}</nav>
    <div className={'directory-domains '+(!directory?'compact':'')} aria-label="知识领域">
      <button type="button" aria-pressed={filters.category==='all'} onClick={()=>change({category:'all',chapter:'all'})}><strong>全部领域</strong><span>{articles.length} 篇文档</span></button>
      {order.filter(d=>(domainCounts.get(d.categoryKey)??0)>0).map(d=><button type="button" key={d.id} aria-pressed={filters.category===d.categoryKey} onClick={()=>change({category:d.categoryKey,chapter:'all'})}><strong>{d.title}</strong><span>{domainCounts.get(d.categoryKey)} 篇 · {d.sections.length} 个章节</span></button>)}
    </div>
    {domain&&<div className="directory-chapters" aria-label="章节筛选"><button type="button" aria-pressed={filters.chapter==='all'} onClick={()=>change({chapter:'all'})}>全部章节</button>{domain.sections.map(section=><button type="button" key={section.id} aria-pressed={filters.chapter===section.id} onClick={()=>change({chapter:section.id})}>{section.title}</button>)}</div>}
    <div className="directory-toolbar">
      <div className="browser-result-summary"><span role="status">{searching?'正在搜索…':visible.length+' 篇文档'}</span>{activeFilters&&<button type="button" className="browser-reset" onClick={()=>change({...defaults,scope:filters.scope,view:filters.view})}><X size={13}/>清除筛选</button>}</div>
      <div className="directory-controls">
        <details className="directory-filter"><summary>筛选与排序</summary><div className="directory-filter-panel">
          <label>难度<select value={filters.difficulty} onChange={e=>change({difficulty:e.target.value})}>{difficultyLabels.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
          <label>内容类型<select value={filters.type} onChange={e=>change({type:e.target.value})}>{typeLabels.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
          <label>排序<select value={filters.sort} onChange={e=>change({sort:e.target.value as SortMode})}><option value="topic">{query?'相关度优先':'主题顺序'}</option><option value="date">最近收录</option><option value="title">标题排序</option></select></label>
        </div></details>
        <div className="view-toggle" aria-label="显示方式"><button type="button" aria-label="列表视图" aria-pressed={filters.view==='list'} onClick={()=>change({view:'list'})}><List size={17}/></button><button type="button" aria-label="卡片视图" aria-pressed={filters.view==='cards'} onClick={()=>change({view:'cards'})}><Grid2X2 size={17}/></button></div>
      </div>
    </div>
    {visible.length===0?<div className="browser-empty"><BookOpen size={26}/><h2>{searching?'正在查询全文':'没有找到匹配内容'}</h2><button type="button" onClick={()=>change({...defaults,view:filters.view})}>浏览全部知识<ArrowUpRight size={14}/></button></div>:
      grouped?<div className="directory-groups">{order.map(d=>{
        const chapters=d.sections.map(s=>({section:s,items:s.articles.flatMap(slug=>visibleBySlug.has(slug)?[visibleBySlug.get(slug)!]:[])})).filter(c=>c.items.length);
        return chapters.length?<section className="directory-domain" key={d.id}>
          <header><h2>{d.title}</h2>{!domain&&<button type="button" onClick={()=>change({category:d.categoryKey,chapter:'all'})}>查看领域 <ArrowUpRight size={14}/></button>}</header>
          {chapters.map(({section,items})=><section className="directory-section" key={section.id}><h3>{section.title}<span>{items.length} 篇</span></h3>{renderArticles(items)}</section>)}
        </section>:null;
      })}</div>:renderArticles(visible)}
  </div>;
}
