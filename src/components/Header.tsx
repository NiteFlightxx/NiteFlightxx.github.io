import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Menu, Moon, Search, Sun } from 'lucide-react';
import Logo from './Logo';
import GithubIcon from './GithubIcon';
import GooeyNav from './navigation/GooeyNav';
import { MAIN_NAV_ITEMS, mainNavHref } from '../lib/siteNavigation';

interface HeaderProps {
  activeTab: string;
  setActiveTab?: (tab: string) => void;
}

export default function Header({ activeTab, setActiveTab }: HeaderProps) {
  const menu = useRef<HTMLDetailsElement>(null);
  const [shortcut, setShortcut] = useState('Ctrl K');
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.userAgent)) setShortcut('⌘ K');
    const closeOutside = (event: Event) => {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) menu.current.open = false;
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, []);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  useEffect(() => {
    const sync = () => {
      let stored: string | null = null;
      try { stored = localStorage.getItem('theme'); } catch { /* reading still works */ }
      const light = stored === 'light';
      document.documentElement.classList.toggle('light-theme', light);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#ffffff' : '#120f17');
      setTheme(light ? 'light' : 'dark');
    };
    sync();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('light-theme', next === 'light');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'light' ? '#ffffff' : '#120f17');
    setTheme(next);
    try { localStorage.setItem('theme', next); } catch { /* optional persistence */ }
  };
  const navigation = MAIN_NAV_ITEMS.map((item) => ({ ...item, href: mainNavHref(item.id, import.meta.env.BASE_URL) }));
  const navigate = (event: MouseEvent<HTMLAnchorElement>, tab: string) => {
    if (!setActiveTab || tab === 'knowledge' || tab === 'archive' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    setActiveTab(tab);
    event.currentTarget.closest('details')?.removeAttribute('open');
  };

  return (
    <>
      <a className="skip-link" href="#main-content">跳到主要内容</a>
      <header className="site-header">
        <div className="site-header-inner">
          <a className="site-brand" href={import.meta.env.BASE_URL} onClick={(event) => navigate(event, 'home')} id="nav-logo" aria-label="NITE 首页"><Logo className="h-6 w-6" /><span>NITE<span className="brand-caption">独立研究与实验</span></span></a>
          <GooeyNav
            className="site-gooey-navigation"
            ariaLabel="主导航"
            items={navigation.map(item => ({ id: item.id, label: item.labelZh, href: item.href }))}
            activeIndex={Math.max(0, navigation.findIndex(item => item.id === activeTab))}
            onNavigate={(event, index) => navigate(event as MouseEvent<HTMLAnchorElement>, navigation[index].id)}
            theme={theme}
            size="md" frame rememberNavigation
            particleCount={10} spread={24} animationTime={480} timeVariance={120}
            gooeyness={0.45} wobble={0.35}
          />
          <div className="header-actions">
            <button type="button" className="header-search" onClick={() => window.dispatchEvent(new Event('nite:open-command-palette'))} aria-label="打开全局搜索"><Search size={18} /><span>搜索</span><kbd>{shortcut}</kbd></button>
            <a className="icon-button header-github" href="https://github.com/NiteFlightxx" target="_blank" rel="noopener noreferrer" aria-label="GitHub 主页"><GithubIcon className="h-4 w-4" /></a>
            <button className="icon-button" type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? '切换浅色主题' : '切换深色主题'} id="theme-toggle">{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
            <details className="mobile-navigation" ref={menu} onKeyDown={event => {
              if (event.key === 'Escape' && event.currentTarget.open) {
                event.currentTarget.open = false;
                event.currentTarget.querySelector('summary')?.focus();
              }
            }}>
              <summary aria-label="导航菜单"><Menu size={20} /></summary>
              <nav aria-label="移动端主导航">{navigation.map((item) => <a key={item.id} href={item.href} onClick={(event) => navigate(event, item.id)} aria-current={activeTab === item.id ? 'page' : undefined}>{item.labelZh}</a>)}<a href={import.meta.env.BASE_URL + 'knowledge/graph/'}>知识图谱</a><a href={import.meta.env.BASE_URL + 'knowledge/library/?scope=favorites'}>我的收藏</a></nav>
            </details>
          </div>
        </div>
      </header>
    </>
  );
}
