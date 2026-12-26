import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChefHat, Sparkles, Star, UtensilsCrossed } from 'lucide-react';
import { FAMILY_MEMBERS } from '../data/family';
import { getRecipesByCategory, RECIPES } from '../data/recipes';
import { FamilyMemberId, GameMode, GameSaveData, RecipeId } from '../types/game';
import { audioManager } from '../utils/audioManager';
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

  // Default 3-course Vietnamese family meal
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
    if (m) audioManager.playVoice(m.wishVoiceId);
  };

  const handleModeSwitch = (next: GameMode) => {
    setMode(next);
    audioManager.playVoice(next === 'single' ? 'mode_single' : 'mode_meal');
  };

  const currentMember = FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[0];

  return (
    <div className="flex-1 overflow-y-auto px-3 py-3 md:px-5 md:py-4 flex flex-col gap-3 max-w-6xl mx-auto w-full">
      {/* Cozy Family Dining Table Banner */}
      <section className="rounded-3xl border-4 border-[#9E6B40] bg-gradient-to-b from-[#FFF4DC] to-[#F3DCBA] shadow-[0_8px_22px_rgba(88,48,20,0.16)] p-3 md:p-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          {/* 4 Family Members */}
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
                <span className="text-xs font-extrabold text-[#5A361B]">
                  {member.name}
                </span>
              </div>
            ))}
          </div>

          {/* Speech Bubble of selected member */}
          <motion.div
            key={currentMember.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex-1 w-full md:w-auto bg-[#FFFDF8] border-2 border-[#C89A67] rounded-2xl px-4 py-2.5 shadow-sm"
          >
            <div className="flex items-center gap-2 mb-0.5">
              <span className="text-sm font-extrabold text-[#7A421D]">
                {currentMember.name} dặn nè:
              </span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#F5E4C3] text-[#6E401F]">
                {currentMember.preferenceIcons.join(' ')} {currentMember.preferenceSummary}
              </span>
            </div>
            <p className="text-xs md:text-sm text-[#4A2E19] font-semibold">
              Bấm vào từng thành viên trong nhà để nghe sở thích riêng trước khi chọn món nha con!
            </p>
          </motion.div>
        </div>
      </section>

      {/* Mode Switcher */}
      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => handleModeSwitch('single')}
          className={`flex items-center gap-2 px-5 py-2 rounded-2xl font-display font-bold text-sm md:text-base transition active:scale-95 ${
            mode === 'single'
              ? 'bg-[#D96D43] text-white shadow-md ring-2 ring-[#7A3418]'
              : 'bg-[#FFF5E2] text-[#6E401F] border-2 border-[#C89A67]'
          }`}
        >
          <ChefHat className="w-4 h-4" />
          Luyện Tay Nghề (1 Món)
        </button>
        <button
          type="button"
          onClick={() => handleModeSwitch('family_meal')}
          className={`flex items-center gap-2 px-5 py-2 rounded-2xl font-display font-bold text-sm md:text-base transition active:scale-95 ${
            mode === 'family_meal'
              ? 'bg-[#4E9B5B] text-white shadow-md ring-2 ring-[#2C5E35]'
              : 'bg-[#FFF5E2] text-[#6E401F] border-2 border-[#C89A67]'
          }`}
        >
          <UtensilsCrossed className="w-4 h-4" />
          Dọn Mâm Cơm Gia Đình (3 Món)
        </button>
      </div>

      {/* Mode 1: Single Recipe Selection (All 5 Vietnamese Home Dishes) */}
      {mode === 'single' ? (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {RECIPES.map((recipe) => {
            const stars = save.bestStars[recipe.id] ?? 0;
            const unlocked = save.unlockedRecipes.includes(recipe.id);
            return (
              <motion.button
                key={recipe.id}
                type="button"
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onStartSingle(recipe.id)}
                className="text-left flex flex-col justify-between rounded-3xl border-3 border-[#B6834D] bg-[#FFFBF2] hover:bg-[#FFF3DB] p-3 shadow-md transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-2">
                    <span
                      className="text-[11px] font-extrabold px-2 py-0.5 rounded-full text-white"
                      style={{ backgroundColor: recipe.accentColor }}
                    >
                      {recipe.categoryLabel}
                    </span>
                    <span className="text-[11px] font-extrabold text-[#7D4F2A]">
                      {recipe.difficultyLabel}
                    </span>
                  </div>
                  <div
                    className="w-full h-20 rounded-2xl flex items-center justify-center mb-2 border-2 border-[#E2C89F]"
                    style={{ backgroundColor: `${recipe.dishColor}30` }}
                  >
                    <span className="text-4xl">
                      {recipe.id === 'trung_chien'
                        ? '🍳'
                        : recipe.id === 'rau_muong_xao'
                        ? '🥬'
                        : recipe.id === 'canh_cai_ngot'
                        ? '🍲'
                        : recipe.id === 'dau_hu_sot_ca'
                        ? '🍅'
                        : '🥘'}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-base leading-tight text-[#4A2E19]">
                    {recipe.name}
                  </h3>
                  <p className="text-xs text-[#6E4A2C] mt-1 line-clamp-2">
                    {recipe.description}
                  </p>
                </div>

                <div className="flex items-center justify-between mt-3 pt-2 border-t border-[#EAD8B7]">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${
                          i <= stars
                            ? 'fill-[#F4B42D] text-[#D18B12]'
                            : 'text-[#D6C2A3]'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-extrabold text-[#4E9B5B]">
                    {unlocked ? '📖 Đã mở' : 'Nấu ngay →'}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </section>
      ) : (
        /* Mode 2: 3-Course Family Meal Builder */
        <section className="rounded-3xl border-3 border-[#79A67D] bg-[#F5FBEF] p-4 shadow-md flex flex-col gap-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Savory */}
            <div className="bg-white rounded-2xl p-3 border-2 border-[#E3CFAF]">
              <h4 className="font-display font-bold text-sm text-[#9C4B1F] mb-2">
                1. Chọn Món Mặn
              </h4>
              <div className="flex flex-col gap-1.5">
                {getRecipesByCategory('savory').map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSavoryPick(r.id)}
                    className={`px-3 py-2 rounded-xl text-left text-xs font-extrabold transition ${
                      savoryPick === r.id
                        ? 'bg-[#E59F3C] text-white'
                        : 'bg-[#FBF3E4] text-[#5A361B]'
                    }`}
                  >
                    {r.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Stirfry / Sauce */}
            <div className="bg-white rounded-2xl p-3 border-2 border-[#E3CFAF]">
              <h4 className="font-display font-bold text-sm text-[#3E8B4A] mb-2">
                2. Chọn Món Xào / Sốt
              </h4>
              <div className="flex flex-col gap-1.5">
                {getRecipesByCategory('stirfry').map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setStirfryPick(r.id)}
                    className={`px-3 py-2 rounded-xl text-left text-xs font-extrabold transition ${
                      stirfryPick === r.id
                        ? 'bg-[#4E9B5B] text-white'
                        : 'bg-[#FBF3E4] text-[#5A361B]'
                    }`}
                  >
                    {r.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Soup */}
            <div className="bg-white rounded-2xl p-3 border-2 border-[#E3CFAF]">
              <h4 className="font-display font-bold text-sm text-[#3D7B82] mb-2">
                3. Món Canh Nóng Hổi
              </h4>
              <div className="px-3 py-2 rounded-xl bg-[#5DA686] text-white text-xs font-extrabold">
                Canh Cải Ngọt Thịt Bằm ✓
              </div>
              <p className="text-[11px] text-[#6E4A2C] mt-2">
                Bà Nội rất thích chén canh trong veo, nóng ấm cho bữa cơm gia đình!
              </p>
            </div>
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => onStartFamilyMeal([savoryPick, stirfryPick, soupPick])}
              className="flex items-center gap-2 px-7 py-3 rounded-2xl bg-[#4E9B5B] hover:bg-[#3E854A] text-white font-display font-bold text-base shadow-lg active:scale-95 transition"
            >
              <Sparkles className="w-5 h-5" />
              Bắt đầu nấu Mâm Cơm 3 Món!
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
