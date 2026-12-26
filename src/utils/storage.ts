import {
  BadgeId,
  GameSaveData,
  RecipeId,
} from '../types/game';

const STORAGE_KEY = 'bep_nho_cua_con_save_v1';

const DEFAULT_SAVE: GameSaveData = {
  unlockedRecipes: [],
  bestStars: {},
  bestScores: {},
  badges: [],
  completedMeals: 0,
  totalDishesCooked: 0,
};

export function loadSaveData(): GameSaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<GameSaveData>;
    return {
      unlockedRecipes: Array.isArray(parsed.unlockedRecipes) ? parsed.unlockedRecipes : [],
      bestStars: parsed.bestStars && typeof parsed.bestStars === 'object' ? parsed.bestStars : {},
      bestScores: parsed.bestScores && typeof parsed.bestScores === 'object' ? parsed.bestScores : {},
      badges: Array.isArray(parsed.badges) ? parsed.badges : [],
      completedMeals: typeof parsed.completedMeals === 'number' ? parsed.completedMeals : 0,
      totalDishesCooked: typeof parsed.totalDishesCooked === 'number' ? parsed.totalDishesCooked : 0,
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function saveGameData(data: GameSaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors in restricted webviews
  }
}

export function recordDishCompletion(
  prev: GameSaveData,
  recipeId: RecipeId,
  score: number,
  stars: number,
  newBadges: BadgeId[],
  isFamilyMealComplete: boolean
): { next: GameSaveData; newlyUnlockedRecipe: boolean; newlyEarnedBadges: BadgeId[] } {
  const newlyUnlockedRecipe = !prev.unlockedRecipes.includes(recipeId);
  const unlockedRecipes = newlyUnlockedRecipe
    ? [...prev.unlockedRecipes, recipeId]
    : prev.unlockedRecipes;

  const prevStars = prev.bestStars[recipeId] ?? 0;
  const prevScore = prev.bestScores[recipeId] ?? 0;

  const newlyEarnedBadges = newBadges.filter((b) => !prev.badges.includes(b));
  const badges = [...prev.badges, ...newlyEarnedBadges];

  const next: GameSaveData = {
    unlockedRecipes,
    bestStars: { ...prev.bestStars, [recipeId]: Math.max(prevStars, stars) },
    bestScores: { ...prev.bestScores, [recipeId]: Math.max(prevScore, score) },
    badges,
    completedMeals: prev.completedMeals + (isFamilyMealComplete ? 1 : 0),
    totalDishesCooked: prev.totalDishesCooked + 1,
  };
  saveGameData(next);
  return { next, newlyUnlockedRecipe, newlyEarnedBadges };
}

export function getTotalStars(save: GameSaveData): number {
  return Object.values(save.bestStars).reduce<number>((sum, n) => sum + (n ?? 0), 0);
}
