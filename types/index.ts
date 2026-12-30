export interface User {
  id: string;
  email: string;
  name: string | null;
  password_hash: string | null;
  image: string | null;
  provider: 'credentials' | 'google';
  is_subscribed: number;
  stories_today: number;
  last_story_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Story {
  id: string;
  user_id: string;
  title: string | null;
  child_name: string;
  child_age_group: string;
  theme: string;
  tone: string;
  length: string;
  traits: string | null;
  status: 'queued' | 'generating_text' | 'generating_images' | 'ready' | 'failed';
  generation_progress: number;
  error_message: string | null;
  flagged_count: number;
  credit_cost: number;
  image_quality: string;
  narration_voice: string | null;
  content_type?: string | null;
  /** Primera ilustración; solo viene en el listado de la biblioteca. */
  cover_url?: string | null;
  created_at: string;
  updated_at: string;
}

/** Lo que eligió la familia en el creador (dentro de `traits`). */
export interface StoryCast {
  heroId: number;
  worldId: number;
  giftId: number;
  spell?: string;
  idea?: string;
  /** Protagonista creado con una foto; reemplaza al personaje de la casa. */
  avatar?: AvatarSheet;
}

/** Lo que la IA necesita para dibujar y nombrar a un protagonista creado con una foto. */
export interface AvatarSheet {
  id: string;
  image_url: string;
  /** Aspecto, en inglés, para quien dibuja. */
  look: string;
  /** Quién es, en español, para quien escribe. Sin nombre. */
  quien: string;
}

/** Protagonista propio tal como lo ve la familia. */
export interface Avatar {
  id: string;
  name: string;
  image_url: string;
}

export interface Page {
  id: string;
  story_id: string;
  page_number: number;
  text: string;
  image_url: string | null;
  image_prompt: string | null;
  audio_url: string | null;
  created_at: string;
  updated_at: string;
}

/** Lo mínimo que necesita el lector; es lo único que se envía en un enlace compartido. */
export type ReaderPage = Pick<Page, 'id' | 'page_number' | 'text' | 'image_url' | 'audio_url'>;

export interface Share {
  id: string;
  story_id: string;
  share_token: string;
  expires_at: string;
  revoked: number;
  created_at: string;
}

export interface Report {
  id: string;
  story_id: string;
  user_id: string;
  reason: string;
  status: 'pending' | 'reviewed' | 'dismissed';
  created_at: string;
}

export interface StoryWithPages extends Story {
  pages: Page[];
}

export interface GenerationStatus {
  status: Story['status'];
  progress: number;
  title: string | null;
  error: string | null;
}

export interface UsageInfo {
  planType: 'free' | 'premium';
  storiesThisWeek: number;
  storiesThisMonth: number;
  storiesThisDay: number;
  weeklyLimit: number;
  monthlyLimit: number;
  dailyLimit: number;
  freeRemaining: number;
  premiumDailyRemaining: number;
  premiumMonthlyRemaining: number;
  libraryCount: number;
  libraryLimit: number;
  monthlyCreditsRemaining: number;
  purchasedCreditsBalance: number;
  totalCreditsAvailable: number;
  renewalDate: string | null;
}

export interface Wallet {
  id: string;
  user_id: string;
  plan_type: 'free' | 'premium';
  credits_balance: number;
  monthly_credits_remaining: number;
  monthly_credits_total: number;
  renewal_date: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  subscription_status: 'none' | 'active' | 'canceled' | 'past_due';
  created_at: string;
  updated_at: string;
}

export interface CreditLedgerEntry {
  id: string;
  user_id: string;
  amount: number;
  balance_after: number;
  source: string;
  reference_id: string | null;
  description: string | null;
  created_at: string;
}

export interface GateResult {
  allowed: boolean;
  reason?: string;
  paywallType?: 'upgrade' | 'topup' | 'info' | 'account';
}
