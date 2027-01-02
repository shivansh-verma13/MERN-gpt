export type User = { id: string; name: string; email: string; demo: boolean };
export type Config = {
  demoEnabled: boolean;
  mode: "demo" | "live";
  // Missing from older API deployments, which means false.
  regionBlocked?: boolean;
  dailyLimit: number;
  provider: string;
};
export type Profile = {
  role: string;
  level: "early-career" | "mid-level" | "senior";
  focus: "frontend" | "backend" | "full-stack";
  resume: string;
  job: string;
};
export type Review = {
  summary: string;
  strengths: string[];
  improvements: string[];
  evidence: { quote: string; observation: string }[];
  followUp: string | null;
};
export type Turn = {
  requestId: string;
  question: string;
  answer: string;
  kind: "primary" | "follow-up";
  review: Review;
  createdAt: string;
  latencyMs: number;
  tokens: number;
};
export type SessionFormat = "text" | "audio" | "video" | "simulation";
export type IntegrityEvent = { id: string; type: string; at: string };
export type Interview = {
  format?: SessionFormat;
  integrity?: IntegrityEvent[];
  id: string;
  profile: Profile;
  questions: { text: string; category: string; contextQuote: string }[];
  cursor: number;
  pendingFollowUp: string | null;
  followUpUsed: boolean;
  turns: Turn[];
  status: "active" | "completed";
  version: number;
  mode: "demo" | "live";
  createdAt: string;
  updatedAt: string;
  currentQuestion: string | null;
  report: {
    completed: boolean;
    answered: number;
    primaryAnswered: number;
    strengths: string[];
    nextSteps: string[];
    disclaimer: string;
  };
};
export type InterviewSummary = {
  id: string;
  role: string;
  focus: string;
  level: string;
  status: "active" | "completed";
  mode: "demo" | "live";
  answered: number;
  createdAt: string;
  updatedAt: string;
};
export type Page<T> = { items: T[]; hasMore: boolean };
// What the first page hands over when a person presses Start.
export type StartInput = {
  role: string;
  job: string;
  resume: string;
  repo: string;
  format: SessionFormat;
};
// The rounds of `/code-rounds`.
export type RoundStatus =
  "reading" | "writing" | "planning" | "ready" | "completed" | "stopped";
export type StopReason =
  | "interrupted"
  | "error"
  | "too_slow"
  | "ai_busy"
  | "writer_busy"
  | "ai_quota"
  | "ai_unusable"
  | "budget"
  | "too_few_questions"
  | "account_limit"
  | "site_limit"
  | "writer_limit"
  | "github_unavailable"
  | "bad_url"
  | "not_found"
  | "branch_not_found"
  | "folder_not_found"
  | "too_big"
  | "too_much_text"
  | "too_little_code";
export type Lines = { path: string; from: number; to: number; quote: string };
export type Claim = {
  id: number;
  text: string;
  result: "supported" | "contradicted" | "unsettled";
  evidence: Lines[];
  note: string | null;
  wouldSettle: string | null;
};
export type Coaching = {
  worked: { quote: string; why: string }[];
  missing: string[];
  stronger: string | null;
};
export type RoundQuestion = {
  n: number;
  kind: "role" | "resume" | "code" | "connect";
  text: string;
  about: { from: "resume" | "job"; quote: string } | null;
  topic: string | null;
  code: Lines[];
};
export type RoundAnswer = {
  n: number;
  answer: string;
  at: string;
  // One of the two is set, never both.
  checked: { claims: Claim[]; stronger: string | null } | null;
  coaching: Coaching | null;
};
export type Round = {
  id: string;
  version: number;
  mode: "demo" | "live";
  format: SessionFormat;
  status: RoundStatus;
  stopReason: StopReason | null;
  retries: number;
  role: string;
  repo: { owner: string; name: string; sha: string; folder: string } | null;
  steps: { text: string; at: string }[];
  currentQuestion: number | null;
  questions: RoundQuestion[];
  answers: RoundAnswer[];
  ratings: { n: number; good: boolean; reason: string | null }[];
  integrity: IntegrityEvent[];
  createdAt: string;
  updatedAt: string;
};
export type RoundSummary = {
  id: string;
  role: string;
  status: RoundStatus;
  mode: "demo" | "live";
  format: SessionFormat;
  answered: number;
  createdAt: string;
  updatedAt: string;
};
