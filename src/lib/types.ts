export type AppType = "excel" | "word" | "powerpoint";
export type Difficulty = "beginner" | "intermediate" | "advanced";

export interface OfficeContentItem {
  content_id: string;
  slug: string;
  application_type: AppType;
  category: string;
  title: string;
  description: string;
  syntax: string | null;
  example: string | null;
  example_result: string | null;
  explanation: string;
  what_is_it: string | null;
  why_used: string | null;
  where_to_find: string | null;
  how_to_use: string | null;
  steps: string[];
  common_mistakes: string[];
  shortcuts: string[];
  related_items: string[];
  keywords: string[];
  difficulty: Difficulty;
  supported_versions: string;
  is_popular: boolean;
  is_recent: boolean;
  source_url: string | null;
  last_verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TutorialItem {
  tutorial_id: string;
  slug: string;
  title: string;
  application_type: AppType;
  category: string;
  summary: string;
  steps: { title: string; detail: string; tip?: string }[];
  example: string | null;
  sample_data: string | null;
  estimated_minutes: number;
  difficulty: Difficulty;
  is_recent: boolean;
  source_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface FaqItem {
  faq_id: string;
  application_type: AppType;
  question: string;
  answer: string;
  created_at: string;
}

export interface QuizQuestion {
  quiz_id: string;
  application_type: AppType;
  difficulty: Difficulty;
  question_type: "mcq" | "formula";
  prompt: string;
  context_data: string | null;
  options: string[];
  correct_answer: string;
  accepted_answers: string[];
  explanation: string;
  created_at: string;
}

export interface PendingUpdateItem {
  update_id: string;
  application_type: AppType;
  category: string;
  title: string;
  description: string;
  syntax: string | null;
  example: string | null;
  explanation: string | null;
  difficulty: Difficulty;
  supported_versions: string;
  source_url: string;
  source_name: string;
  change_type: "new" | "modified";
  status: "pending" | "approved" | "rejected";
  detected_at: string;
  verified_at: string | null;
}

export interface StructuredPhotoSolution {
  problem: string;
  reason: string;
  solution_summary: string;
  steps: string[];
  formula_or_method: string;
  practical_example: string;
  prevention: string;
  detected_app?: AppType | "general";
  confidence_note?: string;
}

export interface UserQuestionItem {
  question_id: string;
  owner_id: string;
  user_id: string | null;
  mode: "tutor" | "photo_solver";
  application_type: AppType | "general";
  question: string;
  image_url: string | null;
  ai_response: string;
  structured_response: StructuredPhotoSolution | null;
  interaction_id: string | null;
  language: "en" | "hi";
  is_saved: boolean;
  created_at: string;
}

export interface SafeUser {
  user_id: string;
  name: string;
  email: string;
  role: "user" | "admin";
  preferred_language: "en" | "hi";
  created_at: string;
}

export interface CollectionItemSummary {
  collection_id: string;
  name: string;
  description: string | null;
  color: string;
  created_at: string;
  item_count: number;
}

export interface SearchResult {
  content: (OfficeContentItem & { score: number; match_reason: string })[];
  tutorials: (TutorialItem & { score: number })[];
  faqs: FaqItem[];
  query: string;
  total: number;
  intent_hint: string | null;
}
