import React, { useEffect } from 'react';
import { ShieldCheck } from 'lucide-react';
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
  const stepKey = `${recipe.id}-${step.id}`;

  useEffect(() => {
    audioManager.playVoice(step.voiceId);
    return () => {
      audioManager.stopAllCookingLoops();
    };
  }, [stepKey, step.voiceId]);

  return (
    <main className="flex-1 flex flex-col gap-2 px-3 py-2 max-w-5xl w-full mx-auto overflow-hidden">
      {/* Compact Recipe & Step Progress Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFF8EB]/92 border-2 border-[#C89A67] rounded-2xl px-3 py-1.5 shrink-0">
        <div className="flex items-center gap-2">
          {mealProgressLabel && (
            <span className="px-2 py-0.5 rounded-lg bg-[#4E9B5B] text-white text-[11px] font-extrabold">
              {mealProgressLabel}
            </span>
          )}
          <span className="font-display font-bold text-sm md:text-base text-[#4A2E19]">
            {recipe.name}
          </span>
          <span className="text-xs font-extrabold text-[#A15A24]">
            • Bước {stepIndex + 1}/{recipe.steps.length}: {step.title}
          </span>
        </div>

        {/* Step dots */}
        <div className="flex items-center gap-1">
          {recipe.steps.map((s, idx) => (
            <div
              key={s.id}
              title={s.shortLabel}
              className={`h-2.5 rounded-full transition-all ${
                idx < stepIndex
                  ? 'w-5 bg-[#4E9B5B]'
                  : idx === stepIndex
                  ? 'w-7 bg-[#E59F3C]'
                  : 'w-2.5 bg-[#E0CEB0]'
              }`}
            />
          ))}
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
