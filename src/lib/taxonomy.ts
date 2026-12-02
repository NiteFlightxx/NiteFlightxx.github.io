/**
 * Single source of truth for all category taxonomies.
 * Views import from here instead of re-declaring categories inline.
 */

// ---- Project categories (2) ----
export const PROJECT_CATEGORIES = {
  Simulation: "物理模拟",
  Animation: "动画",
} as const;
export type ProjectCategory = keyof typeof PROJECT_CATEGORIES;

// ---- Project status lifecycle ----
export const PROJECT_STATUSES = {
  completed: "已完成",
  experimental: "实验性",
  archived: "已归档",
} as const;
export type ProjectStatus = keyof typeof PROJECT_STATUSES;

// The ordered directory defines the five active fields and their chapters.
import knowledgeOrder from '../data/reading-order.json';

// Empty legacy fields remain valid for old domain URLs.
export const KNOWLEDGE_CATEGORIES: Record<string, string> = {
  ...Object.fromEntries(knowledgeOrder.map(group => [group.categoryKey, group.title])),
  Rendering: '渲染', Gameplay: '玩法', AI: '智能',
};
export type KnowledgeCategory = keyof typeof KNOWLEDGE_CATEGORIES;
export const KNOWLEDGE_SUBTOPICS: Record<string, Record<string, string>> = Object.fromEntries(knowledgeOrder.map(group => [
  group.categoryKey, Object.fromEntries(group.sections.map(section => [section.id, section.title])),
]));

// ---- Archive skill matrix categories (6) ----
export const SKILL_CATEGORIES = {
  EngineProgramming: "引擎编程",
  PhysicsSimulation: "物理模拟",
  AnimationSystems: "动画系统",
  Rendering: "渲染",
  GameplayArchitecture: "玩法架构",
  AITooling: "AI 工具链",
} as const;

// Display helper used by views (looks up the localized label for any enum value).
export function projectCategoryZh(c: string): string {
  return (PROJECT_CATEGORIES as Record<string, string>)[c] ?? c;
}
export function projectStatusZh(s: string): string {
  return (PROJECT_STATUSES as Record<string, string>)[s] ?? s;
}

export type ProjectDetailPresentation = "flight-lab" | "standard";

export function getProjectDetailPresentation(projectId: string): ProjectDetailPresentation {
  return projectId === "drone-basics-interactive" ? "flight-lab" : "standard";
}

export function knowledgeCategoryZh(c: string): string {
  return (KNOWLEDGE_CATEGORIES as Record<string, string>)[c] ?? c;
}
// Look up the localized subtopic label for a (category, subtopic) pair.
// Returns the subtopic key itself if no mapping is found (graceful fallback).
export function knowledgeSubtopicZh(category: string, subtopic: string): string {
  const subtopics = (KNOWLEDGE_SUBTOPICS as Record<string, Record<string, string>>)[category];
  if (!subtopics) return subtopic;
  return subtopics[subtopic] ?? subtopic;
}
// Return the subtopic map for a given category (used by the filter UI to render
// the cascading second row of chips). Empty object if the category is unknown.
export function knowledgeSubtopicsFor(category: string): Record<string, string> {
  return (KNOWLEDGE_SUBTOPICS as Record<string, Record<string, string>>)[category] ?? {};
}
