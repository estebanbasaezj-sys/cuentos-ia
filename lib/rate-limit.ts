import db from './db';
import { getOrCreateWallet, totalCredits } from './wallet';
import { FREE_LIMITS, PREMIUM_LIMITS, isAdminEmail } from './monetization';
import { countStoriesThisMonth, countStoriesThisDay } from './feature-gate';
import type { UsageInfo } from '@/types';

export async function checkUsage(userId: string): Promise<UsageInfo> {
  const wallet = await getOrCreateWallet(userId);
  const user = await db.get<{ email: string }>('SELECT email FROM users WHERE id = ?', userId);
  const admin = !!user && isAdminEmail(user.email);

  const weekResult = await db.get<{ cnt: number }>(
    "SELECT COUNT(*) as cnt FROM stories WHERE user_id = ? AND status != 'failed' AND COALESCE(content_type, 'cuento') != 'invitado' AND created_at >= datetime('now', '-7 days')", userId
  );
  const monthResult = await db.get<{ cnt: number }>(
    "SELECT COUNT(*) as cnt FROM stories WHERE user_id = ? AND status != 'failed' AND COALESCE(content_type, 'cuento') != 'invitado' AND created_at >= datetime('now', 'start of month')", userId
  );
  const libraryResult = await db.get<{ cnt: number }>(
    "SELECT COUNT(*) as cnt FROM stories WHERE user_id = ? AND status = 'ready'", userId
  );

  const storiesThisWeek = weekResult?.cnt || 0;
  const storiesThisMonth = monthResult?.cnt || 0;
  const libraryCount = libraryResult?.cnt || 0;
  const storiesThisDay = admin ? 0 : await countStoriesThisDay(userId);

  const isPremium = wallet.plan_type === 'premium';

  return {
    planType: admin ? 'premium' : wallet.plan_type as 'free' | 'premium',
    storiesThisWeek,
    storiesThisMonth,
    storiesThisDay,
    weeklyLimit: admin ? Infinity : FREE_LIMITS.storiesPerWeek,
    monthlyLimit: admin ? Infinity : (isPremium ? PREMIUM_LIMITS.storiesPerMonth : FREE_LIMITS.storiesPerMonth),
    dailyLimit: admin ? Infinity : (isPremium ? PREMIUM_LIMITS.storiesPerDay : Infinity),
    freeRemaining: admin ? Infinity
      : wallet.plan_type === 'free'
        ? Math.max(0, FREE_LIMITS.storiesPerWeek - storiesThisWeek)
        : Infinity,
    premiumDailyRemaining: admin ? Infinity
      : isPremium
        ? Math.max(0, PREMIUM_LIMITS.storiesPerDay - storiesThisDay)
        : 0,
    premiumMonthlyRemaining: admin ? Infinity
      : isPremium
        ? Math.max(0, PREMIUM_LIMITS.storiesPerMonth - storiesThisMonth)
        : 0,
    libraryCount,
    libraryLimit: admin ? Infinity : (isPremium ? Infinity : FREE_LIMITS.maxLibraryStories),
    monthlyCreditsRemaining: admin ? 9999 : wallet.monthly_credits_remaining,
    purchasedCreditsBalance: admin ? 9999 : wallet.credits_balance,
    totalCreditsAvailable: admin ? 9999 : totalCredits(wallet),
    renewalDate: wallet.renewal_date,
  };
}

// No-op: ya no usamos el contador de stories_today
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function incrementUsage(_userId: string): Promise<void> {
  // El conteo ahora se hace directamente desde la tabla stories
}

// Para compatibilidad: mantener export de countStoriesThisMonth
export { countStoriesThisMonth };
