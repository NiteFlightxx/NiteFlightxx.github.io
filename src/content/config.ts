import { defineCollection, z } from 'astro:content';

import { KNOWLEDGE_CATEGORIES, KNOWLEDGE_SUBTOPICS } from '../lib/taxonomy';

const categoryKeys = Object.keys(KNOWLEDGE_CATEGORIES) as [string, ...string[]];
const subtopicKeys = Object.values(KNOWLEDGE_SUBTOPICS).flatMap(sections => Object.keys(sections)) as [string, ...string[]];

const ARTICLE_TOPIC_ROLES = [
  'theory',
  'source',
  'algorithm',
  'comparison',
  'practice',
  'experiment',
] as const;

const ARTICLE_KINDS = ['theory', 'source', 'algorithm', 'comparison', 'practice', 'experiment'] as const;
const ARTICLE_LEVELS = ['foundation', 'intermediate', 'advanced'] as const;
const ARTICLE_PAGE_TYPES = ['guide', 'concept', 'source-analysis', 'project', 'interactive'] as const;

const knowledgeSource = z.object({
  title: z.string().min(1),
  url: z.string().url(),
});

const articleTopic = z.object({
  id: z.string().min(1),
  stage: z.string().min(1),
  role: z.enum(ARTICLE_TOPIC_ROLES),
  order: z.number().int().nonnegative(),
});

const topicStage = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  order: z.number().int().nonnegative(),
});

// 知识库 — 知识沉淀 / 技术分析 / 经验总结 / 教学内容
const knowledge = defineCollection({
  type: 'content',
  schema: z
    .object({
      title: z.string().min(1),
      contentRole: z.enum(['reference', 'lesson']).default('reference'),
      excerpt: z.string().min(1),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must use YYYY-MM-DD'),
      category: z.enum(categoryKeys),
      subtopic: z.enum(subtopicKeys),
      tags: z.array(z.string().min(1)).min(3).max(6),
      readTime: z.string().regex(/^阅读约\d+分钟$/, 'readTime must use 阅读约N分钟'),
      draft: z.boolean().optional().default(false),
      redirectTo: z.string().min(1).optional(),
      topics: z.array(articleTopic).default([]),
      kind: z.enum(ARTICLE_KINDS).default('theory'),
      level: z.enum(ARTICLE_LEVELS).default('intermediate'),
      prerequisites: z.array(z.string().min(1)).default([]),
      nextArticles: z.array(z.string().min(1)).default([]),
      aliases: z.array(z.string().min(1)).default([]),
      pageType: z.enum(ARTICLE_PAGE_TYPES).default('guide'),
      sources: z.array(knowledgeSource).default([]),
      related: z.array(z.string().min(1)).default([]),
      featured: z.boolean().default(false),
      reviewStatus: z.enum(['restructure', 'review', 'reviewed']).default('review'),
      readingOrder: z.number().int().positive().optional(),
    })
    .superRefine((value, ctx) => {
      const allowed = Object.keys(KNOWLEDGE_SUBTOPICS[value.category] ?? {});
      if (!allowed.includes(value.subtopic)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['subtopic'],
          message: `subtopic ${value.subtopic} is not valid for category ${value.category}`,
        });
      }
    }),
});

const topics = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string().min(1),
    excerpt: z.string().min(1),
    category: z.enum(categoryKeys),
    status: z.enum(['active', 'planned', 'archived']).default('active'),
    engine: z.string().optional(),
    engineVersion: z.string().optional(),
    sourceRoot: z.string().optional(),
    stages: z.array(topicStage).min(1),
    tags: z.array(z.string().min(1)).min(1),
  }),
});

const knowledgePath = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  articles: z.array(z.string().min(1)).min(1),
});

const knowledgeDomains = defineCollection({
  type: 'content',
  schema: z.object({
    category: z.enum(categoryKeys),
    title: z.string().min(1),
    excerpt: z.string().min(1),
    featured: z.array(z.string().min(1)).default([]),
    learningPaths: z.array(knowledgePath).default([]),
  }),
});

const books = defineCollection({
  type: 'content',
  schema: z.object({
    book: z.enum(['mathematics', 'physics', 'animation', 'control', 'engine']),
    chapter: z.number().int().positive(),
    title: z.string().min(1),
    excerpt: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    readTime: z.string().regex(/^阅读约\d+分钟$/),
    reviewStatus: z.enum(['review', 'reviewed']).default('review'),
    draft: z.boolean().default(false),
  }),
});

const mathPhysics = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string().min(1),
    volume: z.string().min(1),
    volumeName: z.string().min(1),
    chapterId: z.string().min(1).optional(),
    chapterOrder: z.number().int().nonnegative().optional(),
    volumeOrder: z.number().int().positive().optional(),
    chapterCount: z.number().int().positive().optional(),
    lectureCount: z.number().int().nonnegative().optional(),
    excerpt: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    prerequisites: z.string().optional(),
    priority: z.string().optional(),
    documentStatus: z.enum(['planned', 'writing', 'self-review', 'technical-review', 'published']),
    reviewStatus: z.enum(['review', 'reviewed']),
    draft: z.boolean(),
  }),
});

export const collections = { knowledge, topics, knowledgeDomains, books, 'math-physics': mathPhysics };
