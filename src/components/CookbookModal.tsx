import React, { useState } from 'react';
import { Award, Lock, ShieldAlert, X } from 'lucide-react';
import { BADGES } from '../data/family';
import { RECIPES } from '../data/recipes';
import { GameSaveData, RecipeId } from '../types/game';

interface CookbookModalProps {
  save: GameSaveData;
  initialRecipeId?: RecipeId;
  onClose: () => void;
}

export const CookbookModal: React.FC<CookbookModalProps> = ({
  save,
  initialRecipeId,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<RecipeId>(
    initialRecipeId ?? save.unlockedRecipes[0] ?? 'trung_chien'
  );
  const selected = RECIPES.find((r) => r.id === selectedId) ?? RECIPES[0];
  const isUnlocked = save.unlockedRecipes.includes(selected.id);

  return (
    <div className="fixed inset-0 z-50 bg-[#3B2314]/65 backdrop-blur-[2px] flex items-center justify-center p-3">
      <div className="bg-[#FFF8EA] border-4 border-[#9E6B40] rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Book Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#7A4A28] text-[#FFF6E5]">
          <div>
            <h2 className="font-display font-bold text-lg md:text-xl">
              📖 Sổ Tay Đầu Bếp Nhí — Công Thức Bếp Thật
            </h2>
            <p className="text-xs text-[#F3D7B3]">
              Đã mở khóa {save.unlockedRecipes.length}/5 công thức • {save.badges.length}/{BADGES.length} huy hiệu
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-[#9B6339] hover:bg-[#B27446]"
            aria-label="Đóng sổ tay"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 md:p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Left Page: Recipe tabs + Badges */}
          <div className="flex flex-col gap-3">
            <div className="bg-[#F6E8CC] rounded-2xl p-2.5 border-2 border-[#D4B483]">
              <div className="text-xs font-extrabold text-[#6E401F] mb-2">
                Danh sách công thức
              </div>
              <div className="flex flex-col gap-1.5">
                {RECIPES.map((r) => {
                  const unlocked = save.unlockedRecipes.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedId(r.id)}
                      className={`flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs font-extrabold transition ${
                        selectedId === r.id
                          ? 'bg-[#8F5328] text-white'
                          : 'bg-white text-[#5A361B] hover:bg-[#FFF3DC]'
                      }`}
                    >
                      <span>{r.shortName}</span>
                      {unlocked ? (
                        <span className="text-[11px] opacity-90">
                          ⭐{save.bestStars[r.id] ?? 0}
                        </span>
                      ) : (
                        <Lock className="w-3.5 h-3.5 opacity-60" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-[#F6E8CC] rounded-2xl p-2.5 border-2 border-[#D4B483]">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#6E401F] mb-2">
                <Award className="w-4 h-4 text-[#C9820B]" />
                Bộ sưu tập Huy hiệu
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {BADGES.map((b) => {
                  const earned = save.badges.includes(b.id);
                  return (
                    <div
                      key={b.id}
                      className={`rounded-xl p-2 text-center border text-[11px] ${
                        earned
                          ? 'bg-white border-[#D9A441] text-[#4A2E19]'
                          : 'bg-[#EDE0C6] border-transparent text-[#8B755E] opacity-65'
                      }`}
                    >
                      <div className="text-lg">{b.emoji}</div>
                      <div className="font-extrabold leading-tight">{b.title}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Page: Real-life Recipe Details */}
          <div className="md:col-span-2 bg-white rounded-2xl p-4 border-2 border-[#D4B483]">
            {isUnlocked ? (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAD9BC] pb-2">
                  <h3 className="font-display font-bold text-xl text-[#4A2E19]">
                    {selected.name}
                  </h3>
                  <div className="text-xs font-bold text-[#7A4A28] bg-[#F5E4C3] px-3 py-1 rounded-full">
                    {selected.cookbook.servings} • {selected.cookbook.prepTime}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <h4 className="font-extrabold text-sm text-[#7A421D] mb-1">
                      Nguyên liệu thật ngoài đời
                    </h4>
                    <ul className="list-disc pl-5 text-xs text-[#4A2E19] space-y-1 font-semibold">
                      {selected.cookbook.realIngredients.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-sm text-[#3E8B4A] mb-1">
                      Cách làm cùng Ba Mẹ
                    </h4>
                    <ol className="list-decimal pl-5 text-xs text-[#4A2E19] space-y-1 font-semibold">
                      {selected.cookbook.realSteps.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ol>
                  </div>
                </div>

                <div className="bg-[#FFF0EC] border-2 border-[#E3A08E] rounded-2xl p-3">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#A43820] mb-1">
                    <ShieldAlert className="w-4 h-4" />
                    Lưu ý an toàn khi nấu cùng Ba Mẹ ngoài đời
                  </div>
                  <ul className="list-disc pl-5 text-xs text-[#6B2C1B] space-y-1 font-semibold">
                    {selected.cookbook.safetyNotes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-[#ECF7EE] border border-[#96C79B] rounded-xl px-3 py-2 text-xs text-[#2B5F34] font-bold">
                  💡 Mẹo khoa học vui: {selected.cookbook.funFact}
                </div>
              </div>
            ) : (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center text-[#8B6A4A] gap-2">
                <Lock className="w-10 h-10 opacity-60" />
                <h3 className="font-display font-bold text-lg text-[#5A361B]">
                  Trang công thức “{selected.name}” đang khóa
                </h3>
                <p className="text-xs max-w-xs font-semibold">
                  Con hãy hoàn thành món ăn này trong Bếp Nhỏ Của Con để mở khóa công thức thật và lưu ý an toàn nha!
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
