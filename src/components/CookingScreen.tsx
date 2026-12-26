import React, { useEffect, useState } from 'react';
import { RotateCcw, ShieldCheck } from 'lucide-react';
import { RecipeDefinition, StepTelemetry } from '../types/game';
import { audioManager } from '../utils/audioManager';
import { KitchenCanvas } from './KitchenCanvas';

interface CookingScreenProps {
  recipe: RecipeDefinition;
  stepIndex: number;
  mealProgressLabel?: string;
  onStepComplete: (telemetry: StepTelemetry) => void;
}

export const CookingScreen: React.FC<CookingScreenProps> = ({
  recipe,
  stepIndex,
  mealProgressLabel,
  onStepComplete,
}) => {
  const step = recipe.steps[stepIndex];
  const [retryCount, setRetryCount] = useState(0);
  const stepKey = `${recipe.id}-${step.id}-${retryCount}`;

  useEffect(() => {
    audioManager.playVoice(step.voiceId);
    return () => {
      audioManager.stopAllCookingLoops();
    };
  }, [recipe.id, step.id, step.voiceId, retryCount]);

  return (
    <main className="flex-1 flex flex-col gap-2 px-3 py-2 max-w-5xl w-full mx-auto overflow-hidden">
      {/* Clear Numbered Step Header with Always-Available Retry Button */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFF8EB]/95 border-2 border-[#B98552] rounded-2xl px-3 py-1.5 shrink-0 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {mealProgressLabel && (
            <span className="px-2.5 py-0.5 rounded-lg bg-[#4E9B5B] text-white text-[11px] font-extrabold shadow-xs">
              {mealProgressLabel}
            </span>
          )}
          <span className="font-display font-bold text-sm md:text-base text-[#3E2A1E]">
            {recipe.name}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-[#FFE8C2] text-[#8A461C] text-xs font-extrabold">
            Bước {stepIndex + 1}/{recipe.steps.length}: {step.title}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Numbered compact step pills */}
          <div className="hidden sm:flex items-center gap-1">
            {recipe.steps.map((s, idx) => (
              <div
                key={s.id}
                title={`${idx + 1}. ${s.shortLabel}`}
                className={`px-1.5 h-5 rounded-full text-[10px] font-extrabold flex items-center justify-center transition-all ${
                  idx < stepIndex
                    ? 'bg-[#4E9B5B] text-white'
                    : idx === stepIndex
                    ? 'bg-[#E59F3C] text-white ring-2 ring-[#7D441B]'
                    : 'bg-[#E8D8BC] text-[#8A7157]'
                }`}
              >
                {idx < stepIndex ? '✓' : idx + 1}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              audioManager.playVoice('safety_retry_step');
              setRetryCount((c) => c + 1);
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#EFE0C5] hover:bg-[#E4CFA9] text-[#5C361A] text-xs font-extrabold transition active:scale-95"
            title="Làm lại bước này"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Làm lại</span>
          </button>
        </div>
      </div>

      {/* Interactive High-DPI Kitchen Canvas */}
      <div className="flex-1 min-h-0 flex flex-col justify-center">
        <KitchenCanvas
          recipe={recipe}
          step={step}
          stepKey={stepKey}
          onCompleteStep={onStepComplete}
        />
      </div>

      {/* Real-life Kitchen Safety Tip Ribbon */}
      {step.safetyTip && (
        <button
          type="button"
          onClick={() => {
            if (step.safetyVoiceId) audioManager.playVoice(step.safetyVoiceId);
            else audioManager.replayVoice();
          }}
          className="shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#E7F4E8] border border-[#84B88A] text-left text-xs font-bold text-[#2B5F34] hover:bg-[#D9EEDB] transition"
        >
          <ShieldCheck className="w-4 h-4 shrink-0 text-[#3F8D4C]" />
          <span className="truncate">
            <strong>An toàn bếp thật:</strong> {step.safetyTip}
          </span>
        </button>
      )}
    </main>
  );
};
