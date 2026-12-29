import type { AppType, Difficulty } from "@/lib/types";

export interface SeedContentItem {
  slug: string;
  application_type: AppType;
  category: string;
  title: string;
  description: string;
  syntax?: string;
  example?: string;
  example_result?: string;
  explanation: string;
  what_is_it?: string;
  why_used?: string;
  where_to_find?: string;
  how_to_use?: string;
  steps?: string[];
  common_mistakes?: string[];
  shortcuts?: string[];
  related_items?: string[];
  keywords?: string[];
  difficulty: Difficulty;
  supported_versions: string;
  is_popular?: boolean;
  is_recent?: boolean;
  source_url?: string;
  last_verified_at?: string;
}

export interface SeedTutorialItem {
  slug: string;
  title: string;
  application_type: AppType;
  category: string;
  summary: string;
  steps: { title: string; detail: string; tip?: string }[];
  example?: string;
  sample_data?: string;
  estimated_minutes: number;
  difficulty: Difficulty;
  is_recent?: boolean;
  source_url?: string;
}

export interface SeedFaqItem {
  application_type: AppType;
  question: string;
  answer: string;
}

export interface SeedQuizQuestion {
  application_type: AppType;
  difficulty: Difficulty;
  question_type: "mcq" | "formula";
  prompt: string;
  context_data?: string;
  options?: string[];
  correct_answer: string;
  accepted_answers?: string[];
  explanation: string;
}

export interface SeedPendingUpdate {
  application_type: AppType;
  category: string;
  title: string;
  description: string;
  syntax?: string;
  example?: string;
  explanation?: string;
  difficulty: Difficulty;
  supported_versions: string;
  source_url: string;
  source_name: string;
  change_type: "new" | "modified";
}
