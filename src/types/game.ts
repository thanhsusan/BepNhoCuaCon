export type DishCategory = 'savory' | 'stirfry' | 'soup';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type HeatLevel = 0 | 1 | 2 | 3;

export type SeasoningId = 'nuoc_mam' | 'duong' | 'muoi' | 'nuoc_mau' | 'tieu';

export type MechanicKind =
  | 'wash'
  | 'chop'
  | 'crack_egg'
  | 'whisk_egg'
  | 'roll_meat'
  | 'peel_quail'
  | 'season'
  | 'cook'
  | 'plate';

export type CookSubType =
  | 'omelette'
  | 'morning_glory'
  | 'sweet_soup'
  | 'tofu_tomato'
  | 'braised_pork';

export type IngredientArt =
  | 'scallion'
  | 'morning_glory'
  | 'gai_choy'
  | 'garlic'
  | 'tomato'
  | 'tofu'
  | 'pork_belly'
  | 'minced_pork'
  | 'egg'
  | 'quail_egg';

export interface SeasoningSpec {
  id: SeasoningId;
  label: string;
  target: number; // đơn vị: muỗng (có thể 0.5)
  isSpicy?: boolean;
  optionalForKid?: boolean;
}

export interface StepDefinition {
  id: string;
  title: string;
  shortLabel: string;
  mechanic: MechanicKind;
  voiceId: string;
  safetyTip?: string;
  safetyVoiceId?: string;
  ingredientArt?: IngredientArt;
  chopCount?: number;
  secondaryChopArt?: IngredientArt;
  seasoningSpecs?: SeasoningSpec[];
  seasonVessel?: 'bowl' | 'pan' | 'soup_pot' | 'clay_pot';
  cookSubType?: CookSubType;
  targetHeat?: HeatLevel;
  plateGarnish?: 'scallion' | 'coriander';
  supportsPepperGarnish?: boolean;
  realTip?: string;
}

export interface RealCookbookPage {
  servings: string;
  prepTime: string;
  realIngredients: string[];
  realSteps: string[];
  safetyNotes: string[];
  funFact: string;
}

export interface RecipeDefinition {
  id: RecipeId;
  name: string;
  shortName: string;
  category: DishCategory;
  categoryLabel: string;
  difficulty: DifficultyLevel;
  difficultyLabel: string;
  description: string;
  accentColor: string;
  dishColor: string;
  preferredBy: FamilyMemberId[];
  steps: StepDefinition[];
  cookbook: RealCookbookPage;
}

export type RecipeId =
  | 'trung_chien'
  | 'rau_muong_xao'
  | 'canh_cai_ngot'
  | 'dau_hu_sot_ca'
  | 'thit_kho';

export type FamilyMemberId = 'ba' | 'me' | 'ba_noi' | 'em_nho';
export type FamilyExpression = 'waiting' | 'delighted' | 'proud_nod' | 'grimace_cute';

export interface FamilyMemberProfile {
  id: FamilyMemberId;
  name: string;
  roleLabel: string;
  preferenceSummary: string;
  preferenceIcons: string[];
  wishVoiceId: string;
  shirtColor: string;
  hairColor: string;
  accentColor: string;
}

export interface StepTelemetry {
  stepId: string;
  washCleanliness?: number;       // 0..100
  chopAccuracy?: number;          // 0..100
  prepScore?: number;             // 0..100
  seasoningAdded?: Record<SeasoningId, number>;
  seasoningScore?: number;        // 0..100
  tasteBalance?: 'bland' | 'perfect' | 'salty';
  addedPepper?: boolean;
  doneness?: number;              // 0..1.2 (ideal ~0.58..0.82)
  cookBonus?: number;             // 0..100 (crispness / foam clarity / tenderness)
  flipped?: boolean;
  turnedOffStove?: boolean;
  overcooked?: boolean;
  garnished?: boolean;
  plated?: boolean;
}

export interface DishScore {
  recipeId: RecipeId;
  donenessScore: number;      // 0..100
  seasoningScore: number;     // 0..100
  safetyScore: number;        // 0..100
  totalScore: number;         // 0..100
  stars: 1 | 2 | 3;
  tasteBalance: 'bland' | 'perfect' | 'salty';
  addedPepper: boolean;
  overcooked: boolean;
  unskimmedSoup: boolean;
  forgotStoveOff: boolean;
  washCleanliness: number;
  chopAccuracy: number;
  cookBonus: number;
  primaryReviewVoiceId: string;
}

export interface FamilyReview {
  memberId: FamilyMemberId;
  expression: FamilyExpression;
  comment: string;
}

export type BadgeId =
  | 'fire_master'
  | 'deft_hands'
  | 'safe_chef'
  | 'family_feast';

export interface BadgeDefinition {
  id: BadgeId;
  title: string;
  description: string;
  color: string;
  emoji: string;
}

export interface GameSaveData {
  unlockedRecipes: RecipeId[];
  bestStars: Partial<Record<RecipeId, number>>;
  bestScores: Partial<Record<RecipeId, number>>;
  badges: BadgeId[];
  completedMeals: number;
  totalDishesCooked: number;
}

export type GameMode = 'single' | 'family_meal';
export type AppScreen = 'dining' | 'cooking' | 'tasting';
