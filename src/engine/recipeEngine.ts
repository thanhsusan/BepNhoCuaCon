import { RECIPE_MAP } from '../data/recipes';
import {
  BadgeId,
  DishScore,
  RecipeId,
  SeasoningId,
  SeasoningSpec,
  StepTelemetry,
} from '../types/game';

export interface ActiveDishSession {
  recipeId: RecipeId;
  stepIndex: number;
  telemetryByStep: Record<string, StepTelemetry>;
}

export function createDishSession(recipeId: RecipeId): ActiveDishSession {
  return {
    recipeId,
    stepIndex: 0,
    telemetryByStep: {},
  };
}

export function evaluateSeasoning(
  specs: SeasoningSpec[],
  added: Partial<Record<SeasoningId, number>>
): {
  score: number;
  balance: 'bland' | 'perfect' | 'salty';
  addedPepper: boolean;
  saltyDiff: number;
} {
  let totalPenalty = 0;
  let saltyDiff = 0;
  let addedPepper = false;

  for (const spec of specs) {
    const qty = added[spec.id] ?? 0;
    const diff = qty - spec.target;
    if (spec.isSpicy && qty > 0) {
      addedPepper = true;
      totalPenalty += 18;
      continue;
    }
    if (spec.id === 'nuoc_mam' || spec.id === 'muoi') {
      saltyDiff += diff;
    }
    const absDiff = Math.abs(diff);
    if (absDiff <= 0.1) {
      // perfect
    } else if (absDiff <= 0.5) {
      totalPenalty += 12;
    } else if (absDiff <= 1.0) {
      totalPenalty += 28;
    } else {
      totalPenalty += 44;
    }
  }

  let balance: 'bland' | 'perfect' | 'salty' = 'perfect';
  if (saltyDiff >= 0.45) balance = 'salty';
  else if (saltyDiff <= -0.45) balance = 'bland';

  const score = Math.max(25, Math.min(100, Math.round(100 - totalPenalty)));
  return { score, balance, addedPepper, saltyDiff };
}

export function computeDishScore(session: ActiveDishSession): DishScore {
  const recipe = RECIPE_MAP[session.recipeId];
  const entries = Object.values(session.telemetryByStep);

  const washEntry = entries.find((e) => typeof e.washCleanliness === 'number');
  const chopEntry = entries.find((e) => typeof e.chopAccuracy === 'number');
  const seasonEntry = entries.find((e) => typeof e.seasoningScore === 'number');
  const cookEntry = entries.find((e) => typeof e.doneness === 'number');
  const plateEntry = entries.find((e) => typeof e.plated === 'boolean');

  const washCleanliness = Math.round(washEntry?.washCleanliness ?? 90);
  const chopAccuracy = Math.round(chopEntry?.chopAccuracy ?? 85);
  const prepScore = Math.round(
    entries.find((e) => typeof e.prepScore === 'number')?.prepScore ?? 88
  );

  // Doneness score (0..100)
  const doneness = cookEntry?.doneness ?? 0.72;
  const overcooked = Boolean(cookEntry?.overcooked || doneness >= 0.96);
  const cookBonus = Math.round(cookEntry?.cookBonus ?? 85);
  let donenessBase = 98;
  if (overcooked) {
    donenessBase = 48;
  } else if (doneness >= 0.58 && doneness <= 0.84) {
    donenessBase = 98;
  } else if (doneness >= 0.45 && doneness < 0.58) {
    donenessBase = 76;
  } else if (doneness > 0.84 && doneness < 0.96) {
    donenessBase = 72;
  } else {
    donenessBase = 55;
  }
  const flipBonus =
    recipe.id === 'trung_chien' ? (cookEntry?.flipped ? 0 : -15) : 0;
  const donenessScore = Math.max(
    30,
    Math.min(100, Math.round(donenessBase * 0.62 + cookBonus * 0.38 + flipBonus))
  );

  // Seasoning score
  const addedPepper = Boolean(seasonEntry?.addedPepper || plateEntry?.addedPepper);
  let seasoningScore = Math.round(seasonEntry?.seasoningScore ?? 90);
  if (plateEntry?.addedPepper && !seasonEntry?.addedPepper) {
    seasoningScore = Math.max(35, seasoningScore - 15);
  }
  const tasteBalance = seasonEntry?.tasteBalance ?? 'perfect';

  // Safety & Cleanliness score
  const turnedOffStove = cookEntry?.turnedOffStove ?? true;
  const forgotStoveOff = !turnedOffStove;
  const stoveSafety = turnedOffStove ? 100 : 45;
  const safetyScore = Math.max(
    30,
    Math.min(100, Math.round(washCleanliness * 0.38 + stoveSafety * 0.42 + prepScore * 0.2))
  );

  const totalScore = Math.round(
    donenessScore * 0.38 + seasoningScore * 0.32 + safetyScore * 0.3
  );

  const stars: 1 | 2 | 3 = totalScore >= 85 ? 3 : totalScore >= 65 ? 2 : 1;
  const unskimmedSoup = recipe.id === 'canh_cai_ngot' && cookBonus < 72;

  let primaryReviewVoiceId = 'review_good';
  if (forgotStoveOff) primaryReviewVoiceId = 'review_forgot_stove';
  else if (addedPepper) primaryReviewVoiceId = 'review_spicy_kid';
  else if (overcooked) primaryReviewVoiceId = 'review_overcooked';
  else if (tasteBalance === 'salty') primaryReviewVoiceId = 'review_salty';
  else if (tasteBalance === 'bland') primaryReviewVoiceId = 'review_bland';
  else if (unskimmedSoup) primaryReviewVoiceId = 'review_unskimmed';
  else if (totalScore >= 88) primaryReviewVoiceId = 'review_perfect';

  return {
    recipeId: session.recipeId,
    donenessScore,
    seasoningScore,
    safetyScore,
    totalScore,
    stars,
    tasteBalance,
    addedPepper,
    overcooked,
    unskimmedSoup,
    forgotStoveOff,
    washCleanliness,
    chopAccuracy,
    cookBonus,
    primaryReviewVoiceId,
  };
}

export function determineEarnedBadges(
  scores: DishScore[],
  isFamilyMealComplete: boolean
): BadgeId[] {
  const badges: BadgeId[] = [];
  if (scores.some((d) => d.donenessScore >= 85)) badges.push('fire_master');
  if (scores.some((d) => d.chopAccuracy >= 85)) badges.push('deft_hands');
  if (scores.some((d) => d.washCleanliness >= 90 && !d.forgotStoveOff)) badges.push('safe_chef');
  if (isFamilyMealComplete && scores.length >= 3) badges.push('family_feast');
  return badges;
}
