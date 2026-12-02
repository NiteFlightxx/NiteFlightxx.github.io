import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { buildKnowledgeArtifacts } from '../lib/knowledgeArtifacts';
import order from '../data/reading-order.json';

export const GET: APIRoute = async () => {
  const [knowledge, topics] = await Promise.all([
    getCollection('knowledge'),
    getCollection('topics'),
  ]);
  const learningPathCount = order.reduce((sum, domain) => sum + domain.sections.filter(section => section.articles.length).length, 0);
  const { stats } = buildKnowledgeArtifacts(knowledge, topics, learningPathCount);
  return new Response(JSON.stringify(stats), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
