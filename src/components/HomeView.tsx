import { ArrowRight, ChevronRight } from 'lucide-react';
import { mainNavHref } from '../lib/siteNavigation';
import HomeHyperspeed from './backgrounds/HomeHyperspeed';

export default function HomeView() {
  return (
    <div className="studio-shell home-landing" id="home-view-container">
      <section className="home-landing-copy" aria-labelledby="studio-title">
        <span className="home-landing-eyebrow">STAY CURIOUS</span>
        <h1 id="studio-title">保持好奇</h1>
        <p>探索实时物理与动画</p>
        <div className="home-actions">
          <a href={mainNavHref('projects', import.meta.env.BASE_URL)}>探索研究 <ArrowRight size={18} aria-hidden /></a>
          <a href={mainNavHref('knowledge', import.meta.env.BASE_URL)}>浏览知识库 <ChevronRight size={17} aria-hidden /></a>
        </div>
      </section>
      <HomeHyperspeed />
    </div>
  );
}
