import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChefHat, Heart, Play, Sparkles, Star, UtensilsCrossed } from 'lucide-react';
import { BG_IMAGES, FAMILY_WISH_QUOTES } from '../data/assets';
import { FAMILY_MEMBERS } from '../data/family';
import { getRecipesByCategory, RECIPE_MAP, RECIPES } from '../data/recipes';
import { FamilyMemberId, GameMode, GameSaveData, RecipeId } from '../types/game';
import { audioManager } from '../utils/audioManager';
import { DishIllustration } from './DishIllustration';
import { FamilyAvatar } from './FamilyAvatar';

interface DiningRoomScreenProps {
  save: GameSaveData;
  onStartSingle: (recipeId: RecipeId) => void;
  onStartFamilyMeal: (recipeIds: [RecipeId, RecipeId, RecipeId]) => void;
}

export const DiningRoomScreen: React.FC<DiningRoomScreenProps> = ({
  save,
  onStartSingle,
  onStartFamilyMeal,
}) => {
  const [mode, setMode] = useState<GameMode>('single');
  const [activeMember, setActiveMember] = useState<FamilyMemberId>('em_nho');

  const [savoryPick, setSavoryPick] = useState<RecipeId>('trung_chien');
  const [stirfryPick, setStirfryPick] = useState<RecipeId>('rau_muong_xao');
  const [soupPick] = useState<RecipeId>('canh_cai_ngot');

  useEffect(() => {
    audioManager.stopAllCookingLoops();
    audioManager.setSubtitle(
      'Chào mừng con đến với Bếp Nhỏ Của Con nha! Hôm nay mình cùng nấu cơm ngon cho cả nhà nào.',
      'intro_welcome'
    );
  }, []);

  const handleSelectMember = (id: FamilyMemberId) => {
    setActiveMember(id);
    const m = FAMILY_MEMBERS.find((x) => x.id === id);
    if (m) audioManager.playVoice(m.wishVoiceId, FAMILY_WISH_QUOTES[id]);
  };

  const handleModeSwitch = (next: GameMode) => {
    setMode(next);
    audioManager.playVoice(next === 'single' ? 'mode_single' : 'mode_meal');
  };

  const currentMember = FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[0];

  return (
    <div
      className="flex-1 overflow-y-auto relative"
      style={{
        backgroundImage: `linear-gradient(to bottom, rgba(255,246,227,0.72), rgba(244,224,188,0.82)), url(${BG_IMAGES.dining})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="px-3 py-3 md:px-5 md:py-3.5 flex flex-col gap-3 max-w-6xl mx-auto w-full">
        {/* Cozy Family Dining Table Banner */}
        <section className="rounded-3xl border-4 border-[#8A5A32] bg-[#FFF8EB]/92 backdrop-blur-[2px] shadow-[0_10px_26px_rgba(62,42,30,0.2)] p-3 md:p-3.5">
          <div className="flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 md:gap-4">
              {FAMILY_MEMBERS.map((member) => (
                <div key={member.id} className="flex flex-col items-center gap-1">
                  <FamilyAvatar
                    member={member}
                    expression={activeMember === member.id ? 'delighted' : 'waiting'}
                    size={68}
                    active={activeMember === member.id}
                    onClick={() => handleSelectMember(member.id)}
                  />
                  <span className="text-xs font-extrabold text-[#4A2E19] bg-[#FFF3D8]/90 px-2 py-0.5 rounded-full">
                    {member.name}
                  </span>
                </div>
              ))}
            </div>

            {/* REAL spoken quote speech bubble */}
            <motion.div
              key={currentMember.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex-1 w-full md:w-auto bg-[#FFFDF8] border-3 border-[#C89A67] rounded-2xl px-4 py-2.5 shadow-sm"
            >
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-sm font-display font-bold text-[#8A461C]">
                  {currentMember.name} nhắn nhủ:
                </span>
                <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[#F7E5C1] text-[#6E401F]">
                  {currentMember.preferenceIcons.join(' ')} {currentMember.preferenceSummary}
                </span>
              </div>
              <p className="text-xs md:text-sm text-[#3E2A1E] font-bold leading-snug">
                “{FAMILY_WISH_QUOTES[currentMember.id]}”
              </p>
            </motion.div>
          </div>
        </section>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => handleModeSwitch('single')}
            className={`flex items-center gap-2 px-5 py-2 rounded-2xl font-display font-bold text-sm md:text-base transition active:scale-95 shadow-md ${
              mode === 'single'
                ? 'bg-[#D96D43] text-white ring-3 ring-[#7A3418]'
                : 'bg-[#FFF7E6]/95 text-[#5A361B] border-2 border-[#B98552]'
            }`}
          >
            <ChefHat className="w-4 h-4" />
            Luyện Tay Nghề (1 Món)
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('family_meal')}
            className={`flex items-center gap-2 px-5 py-2 rounded-2xl font-display font-bold text-sm md:text-base transition active:scale-95 shadow-md ${
              mode === 'family_meal'
                ? 'bg-[#4E9B5B] text-white ring-3 ring-[#2C5E35]'
                : 'bg-[#FFF7E6]/95 text-[#5A361B] border-2 border-[#B98552]'
            }`}
          >
            <UtensilsCrossed className="w-4 h-4" />
            Dọn Mâm Cơm Gia Đình (3 Món)
          </button>
        </div>

        {/* Mode 1: Single Recipe Cards with Full Ghibli Dish Illustrations */}
        {mode === 'single' ? (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {RECIPES.map((recipe) => {
              const stars = save.bestStars[recipe.id] ?? 0;
              const unlocked = save.unlockedRecipes.includes(recipe.id);
              const likedByCurrent = recipe.preferredBy.includes(activeMember);
              return (
                <motion.button
                  key={recipe.id}
                  type="button"
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onStartSingle(recipe.id)}
                  className={`text-left flex flex-col justify-between rounded-3xl border-3 p-2.5 shadow-lg transition backdrop-blur-[1px] ${
                    likedByCurrent
                      ? 'border-[#E06D44] bg-[#FFFDF5]/96 ring-2 ring-[#F4B441]'
                      : 'border-[#A77645] bg-[#FFFBF2]/95 hover:bg-[#FFF5DF]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span
                        className="text-[10px] font-extrabold px-2 py-0.5 rounded-full text-white"
                        style={{ backgroundColor: recipe.accentColor }}
                      >
                        {recipe.categoryLabel}
                      </span>
                      <span className="text-[10px] font-extrabold text-[#7D4F2A]">
                        {recipe.difficultyLabel} • {recipe.steps.length} bước
                      </span>
                    </div>

                    <div
                      className="relative w-full h-28 rounded-2xl flex items-center justify-center mb-2 border-2 border-[#E3CFAF] overflow-hidden"
                      style={{
                        background: `radial-gradient(circle, #FFFDF7 20%, ${recipe.dishColor}2E 100%)`,
                      }}
                    >
                      <DishIllustration recipeId={recipe.id} className="w-full h-full p-1" />
                      {likedByCurrent && (
                        <span className="absolute top-1 left-1 flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#E0533C] text-white text-[10px] font-extrabold shadow">
                          <Heart className="w-2.5 h-2.5 fill-white" />
                          {currentMember.name} thích
                        </span>
                      )}
                    </div>

                    <h3 className="font-display font-bold text-base leading-tight text-[#3E2A1E]">
                      {recipe.name}
                    </h3>
                    <p className="text-[11px] text-[#6E4A2C] mt-1 leading-snug line-clamp-2 font-semibold">
                      {recipe.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-[#EAD8B7]">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3].map((i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i <= stars
                              ? 'fill-[#F4B42D] text-[#C9820B]'
                              : 'text-[#D6C2A3]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#4E9B5B] text-white text-[10px] font-extrabold">
                      <Play className="w-2.5 h-2.5 fill-white" />
                      {unlocked ? 'Nấu lại' : 'Vào bếp'}
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </section>
        ) : (
          /* Mode 2: Interactive 3-Course Family Meal Builder with Visual Round Tray Preview */
          <section className="rounded-3xl border-4 border-[#6B966E] bg-[#F6FCF1]/95 backdrop-blur-[2px] p-4 shadow-xl grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-7 flex flex-col gap-2.5">
              {/* Step 1: Savory */}
              <div className="bg-white rounded-2xl p-2.5 border-2 border-[#E3CFAF]">
                <h4 className="font-display font-bold text-sm text-[#9C4B1F] mb-1.5">
                  ① Chọn Món Mặn (đậm đà ăn cùng cơm nóng)
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {getRecipesByCategory('savory').map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSavoryPick(r.id)}
                      className={`flex items-center gap-2 p-1.5 rounded-xl text-left border-2 transition ${
                        savoryPick === r.id
                          ? 'bg-[#FFF0D1] border-[#D9822B] ring-2 ring-[#F4B441]'
                          : 'bg-[#FBF6EA] border-transparent hover:border-[#D9BA8C]'
                      }`}
                    >
                      <div className="w-12 h-10 shrink-0">
                        <DishIllustration recipeId={r.id} />
                      </div>
                      <span className="text-xs font-extrabold text-[#4A2E19] leading-tight">
                        {r.shortName}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 2: Stirfry / Sauce */}
              <div className="bg-white rounded-2xl p-2.5 border-2 border-[#E3CFAF]">
                <h4 className="font-display font-bold text-sm text-[#3E8B4A] mb-1.5">
                  ② Chọn Món Xào / Sốt (cân bằng bữa cơm)
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {getRecipesByCategory('stirfry').map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setStirfryPick(r.id)}
                      className={`flex items-center gap-2 p-1.5 rounded-xl text-left border-2 transition ${
                        stirfryPick === r.id
                          ? 'bg-[#E5F6E6] border-[#4E9B5B] ring-2 ring-[#76C885]'
                          : 'bg-[#FBF6EA] border-transparent hover:border-[#B2CFAF]'
                      }`}
                    >
                      <div className="w-12 h-10 shrink-0">
                        <DishIllustration recipeId={r.id} />
                      </div>
                      <span className="text-xs font-extrabold text-[#4A2E19] leading-tight">
                        {r.shortName}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 3: Soup */}
              <div className="bg-white rounded-2xl p-2.5 border-2 border-[#E3CFAF] flex items-center gap-3">
                <div className="w-14 h-12 shrink-0">
                  <DishIllustration recipeId={soupPick} />
                </div>
                <div>
                  <h4 className="font-display font-bold text-sm text-[#3D7B82]">
                    ③ Món Canh Nóng Hổi: Canh Cải Ngọt Thịt Bằm ✓
                  </h4>
                  <p className="text-[11px] font-semibold text-[#6E4A2C]">
                    Nước canh trong veo ấm bụng hợp khẩu vị Bà Nội và cả nhà!
                  </p>
                </div>
              </div>
            </div>

            {/* Live Round Wooden Tray Preview */}
            <div className="lg:col-span-5 flex flex-col items-center gap-3">
              <div className="relative w-64 h-64 rounded-full bg-gradient-to-br from-[#F2D399] to-[#C8934F] border-[6px] border-[#6E411E] shadow-xl flex items-center justify-center">
                <div className="absolute top-3 left-1/2 -translate-x-1/2 w-28 h-24">
                  <DishIllustration recipeId={soupPick} />
                </div>
                <div className="absolute bottom-7 left-3 w-28 h-24">
                  <DishIllustration recipeId={savoryPick} />
                </div>
                <div className="absolute bottom-7 right-3 w-28 h-24">
                  <DishIllustration recipeId={stirfryPick} />
                </div>
                {/* Central tiny fish sauce dipping bowl */}
                <div className="w-9 h-9 rounded-full bg-[#D97C28] border-4 border-[#FFF9EE] shadow z-10" />
              </div>

              <div className="text-center text-xs font-extrabold text-[#3E5C3F]">
                Mâm gồm: {RECIPE_MAP[savoryPick].shortName} + {RECIPE_MAP[stirfryPick].shortName} + Canh Cải Ngọt
              </div>

              <button
                type="button"
                onClick={() => onStartFamilyMeal([savoryPick, stirfryPick, soupPick])}
                className="flex items-center gap-2 px-7 py-3 rounded-2xl bg-[#4E9B5B] hover:bg-[#3E854A] text-white font-display font-bold text-base shadow-lg active:scale-95 transition"
              >
                <Sparkles className="w-5 h-5" />
                Vào Bếp Nấu 3 Món!
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
