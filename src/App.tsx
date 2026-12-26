import React, { useCallback, useEffect, useState } from 'react';
import { CookbookModal } from './components/CookbookModal';
import { CookingScreen } from './components/CookingScreen';
import { DiningRoomScreen } from './components/DiningRoomScreen';
import { TastingScreen } from './components/TastingScreen';
import { TopBar } from './components/TopBar';
import { RECIPE_MAP } from './data/recipes';
import {
  ActiveDishSession,
  computeDishScore,
  createDishSession,
  determineEarnedBadges,
} from './engine/recipeEngine';
import {
  AppScreen,
  BadgeId,
  DishScore,
  GameMode,
  GameSaveData,
  RecipeId,
  StepTelemetry,
} from './types/game';
import { audioManager } from './utils/audioManager';
import { getTotalStars, loadSaveData, recordDishCompletion } from './utils/storage';

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('dining');
  const [mode, setMode] = useState<GameMode>('single');
  const [save, setSave] = useState<GameSaveData>(() => loadSaveData());

  const [mealQueue, setMealQueue] = useState<RecipeId[]>([]);
  const [mealIdx, setMealIdx] = useState(0);
  const [activeSession, setActiveSession] = useState<ActiveDishSession | null>(null);
  const [completedScores, setCompletedScores] = useState<DishScore[]>([]);
  const [newlyEarnedBadges, setNewlyEarnedBadges] = useState<BadgeId[]>([]);

  const [cookbookOpen, setCookbookOpen] = useState(false);
  const [cookbookRecipe, setCookbookRecipe] = useState<RecipeId | undefined>(undefined);

  const startSingleRecipe = useCallback((recipeId: RecipeId) => {
    audioManager.unlock();
    setMode('single');
    setMealQueue([recipeId]);
    setMealIdx(0);
    setCompletedScores([]);
    setNewlyEarnedBadges([]);
    setActiveSession(createDishSession(recipeId));
    setScreen('cooking');
  }, []);

  const startFamilyMeal = useCallback((recipeIds: [RecipeId, RecipeId, RecipeId]) => {
    audioManager.unlock();
    setMode('family_meal');
    setMealQueue(recipeIds);
    setMealIdx(0);
    setCompletedScores([]);
    setNewlyEarnedBadges([]);
    setActiveSession(createDishSession(recipeIds[0]));
    setScreen('cooking');
  }, []);

  const handleStepComplete = useCallback(
    (telemetry: StepTelemetry) => {
      if (!activeSession) return;
      const recipe = RECIPE_MAP[activeSession.recipeId];
      const nextTelemetry = {
        ...activeSession.telemetryByStep,
        [telemetry.stepId]: telemetry,
      };

      const nextStepIdx = activeSession.stepIndex + 1;
      if (nextStepIdx < recipe.steps.length) {
        setActiveSession({
          ...activeSession,
          stepIndex: nextStepIdx,
          telemetryByStep: nextTelemetry,
        });
        return;
      }

      // Finished current dish!
      const finalizedSession: ActiveDishSession = {
        ...activeSession,
        telemetryByStep: nextTelemetry,
      };
      const dishScore = computeDishScore(finalizedSession);
      const updatedScores = [...completedScores, dishScore];
      const isLastDish = mealIdx + 1 >= mealQueue.length;
      const earnedNow = determineEarnedBadges(
        updatedScores,
        mode === 'family_meal' && isLastDish
      );

      const { next: nextSave, newlyEarnedBadges: addedBadges } =
        recordDishCompletion(
          save,
          dishScore.recipeId,
          dishScore.totalScore,
          dishScore.stars,
          earnedNow,
          mode === 'family_meal' && isLastDish
        );

      setSave(nextSave);
      setCompletedScores(updatedScores);
      setNewlyEarnedBadges((prev) => Array.from(new Set([...prev, ...addedBadges])));

      if (!isLastDish) {
        const nextIdx = mealIdx + 1;
        setMealIdx(nextIdx);
        setActiveSession(createDishSession(mealQueue[nextIdx]));
      } else {
        setActiveSession(null);
        setCookbookRecipe(dishScore.recipeId);
        setScreen('tasting');
      }
    },
    [activeSession, completedScores, mealIdx, mealQueue, mode, save]
  );

  const handleBackToDining = useCallback(() => {
    audioManager.stopAllCookingLoops();
    setActiveSession(null);
    setScreen('dining');
  }, []);

  const handleCookAgain = useCallback(() => {
    if (mealQueue.length === 0) {
      setScreen('dining');
      return;
    }
    if (mode === 'single') {
      startSingleRecipe(mealQueue[0]);
    } else if (mealQueue.length === 3) {
      startFamilyMeal([mealQueue[0], mealQueue[1], mealQueue[2]]);
    }
  }, [mealQueue, mode, startFamilyMeal, startSingleRecipe]);

  useEffect(() => {
    const win = window as unknown as {
      __handleAndroidBack?: () => 'handled' | 'home';
      __onAppPause?: () => void;
    };
    win.__handleAndroidBack = () => {
      if (cookbookOpen) {
        setCookbookOpen(false);
        return 'handled';
      }
      if (screen === 'cooking' || screen === 'tasting') {
        handleBackToDining();
        return 'handled';
      }
      return 'home';
    };
    win.__onAppPause = () => {
      audioManager.stopAllCookingLoops();
      audioManager.stopVoice();
    };
    return () => {
      delete win.__handleAndroidBack;
      delete win.__onAppPause;
    };
  }, [cookbookOpen, screen, handleBackToDining]);

  return (
    <div className="w-full h-full flex flex-col overflow-hidden relative">
      <TopBar
        totalStars={getTotalStars(save)}
        unlockedCount={save.unlockedRecipes.length}
        showHomeButton={screen !== 'dining'}
        onHome={handleBackToDining}
        onOpenCookbook={() => {
          setCookbookRecipe(activeSession?.recipeId ?? completedScores[0]?.recipeId);
          setCookbookOpen(true);
        }}
      />

      {/* Gentle landscape tip for portrait phones */}
      <div className="landscape-tip hidden items-center justify-center gap-2 bg-[#FFE7B3] text-[#6E3D15] text-xs font-bold px-3 py-1.5 border-b border-[#D8A85B]">
        <span>📱</span>
        <span>Xoay ngang màn hình để gian bếp rộng rãi và dễ nấu hơn nha con!</span>
      </div>

      {screen === 'dining' && (
        <DiningRoomScreen
          save={save}
          onStartSingle={startSingleRecipe}
          onStartFamilyMeal={startFamilyMeal}
        />
      )}

      {screen === 'cooking' && activeSession && (
        <CookingScreen
          recipe={RECIPE_MAP[activeSession.recipeId]}
          stepIndex={activeSession.stepIndex}
          mealProgressLabel={
            mode === 'family_meal'
              ? `Món ${mealIdx + 1}/${mealQueue.length}`
              : undefined
          }
          onStepComplete={handleStepComplete}
        />
      )}

      {screen === 'tasting' && (
        <TastingScreen
          scores={completedScores}
          newlyEarnedBadges={newlyEarnedBadges}
          onOpenCookbook={() => {
            audioManager.playVoice('cookbook_unlock');
            setCookbookRecipe(completedScores[0]?.recipeId);
            setCookbookOpen(true);
          }}
          onCookAgain={handleCookAgain}
          onBackToDining={handleBackToDining}
        />
      )}

      {cookbookOpen && (
        <CookbookModal
          save={save}
          initialRecipeId={cookbookRecipe}
          onClose={() => setCookbookOpen(false)}
        />
      )}
    </div>
  );
}
