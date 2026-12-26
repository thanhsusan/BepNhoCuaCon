import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, Home, RotateCcw, Star } from 'lucide-react';
import { BG_IMAGES } from '../data/assets';
import { BADGES, buildFamilyReviews, FAMILY_MEMBERS } from '../data/family';
import { RECIPE_MAP } from '../data/recipes';
import { BadgeId, DishScore } from '../types/game';
import { audioManager } from '../utils/audioManager';
import { DishIllustration } from './DishIllustration';
import { FamilyAvatar } from './FamilyAvatar';

interface TastingScreenProps {
  scores: DishScore[];
  isFamilyMeal: boolean;
  newlyEarnedBadges: BadgeId[];
  onOpenCookbook: () => void;
  onCookAgain: () => void;
  onBackToDining: () => void;
}

export const TastingScreen: React.FC<TastingScreenProps> = ({
  scores,
  isFamilyMeal,
  newlyEarnedBadges,
  onOpenCookbook,
  onCookAgain,
  onBackToDining,
}) => {
  const reviews = buildFamilyReviews(scores);
  const avgDoneness = Math.round(scores.reduce((s, d) => s + d.donenessScore, 0) / scores.length);
  const avgSeasoning = Math.round(scores.reduce((s, d) => s + d.seasoningScore, 0) / scores.length);
  const avgSafety = Math.round(scores.reduce((s, d) => s + d.safetyScore, 0) / scores.length);
  const avgTotal = Math.round(scores.reduce((s, d) => s + d.totalScore, 0) / scores.length);
  const stars: 1 | 2 | 3 = avgTotal >= 85 ? 3 : avgTotal >= 65 ? 2 : 1;

  useEffect(() => {
    audioManager.stopAllCookingLoops();
    const primary = scores[0]?.primaryReviewVoiceId ?? 'review_good';
    audioManager.playVoice(primary);
  }, [scores]);

  return (
    <main
      className="flex-1 overflow-y-auto relative"
      style={{
        backgroundImage: `linear-gradient(to bottom, rgba(255,246,227,0.78), rgba(244,224,188,0.88)), url(${BG_IMAGES.dining})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="px-3 py-3 md:px-5 max-w-6xl mx-auto w-full flex flex-col gap-3">
        {/* Celebration Banner + Real Round Feast Showcase */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border-4 border-[#9E6B40] bg-[#FFF8EB]/95 p-3 md:p-4 shadow-xl flex flex-col lg:flex-row items-center justify-between gap-4"
        >
          <div className="flex flex-col sm:flex-row items-center gap-4">
            {/* Round Bamboo Tray showing actual cooked dishes */}
            <div className="relative w-44 h-44 rounded-full bg-gradient-to-br from-[#F2D399] to-[#C8934F] border-[5px] border-[#6E411E] shadow-lg shrink-0 flex items-center justify-center">
              {scores.length === 1 ? (
                <div className="w-36 h-32">
                  <DishIllustration recipeId={scores[0].recipeId} />
                </div>
              ) : (
                <>
                  {scores[0] && (
                    <div className="absolute bottom-4 left-2 w-20 h-16">
                      <DishIllustration recipeId={scores[0].recipeId} />
                    </div>
                  )}
                  {scores[1] && (
                    <div className="absolute bottom-4 right-2 w-20 h-16">
                      <DishIllustration recipeId={scores[1].recipeId} />
                    </div>
                  )}
                  {scores[2] && (
                    <div className="absolute top-2 left-1/2 -translate-x-1/2 w-20 h-16">
                      <DishIllustration recipeId={scores[2].recipeId} />
                    </div>
                  )}
                  <div className="w-7 h-7 rounded-full bg-[#D97C28] border-3 border-[#FFF9EE] shadow z-10" />
                </>
              )}
            </div>

            <div className="text-center sm:text-left">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#9A5522]">
                {isFamilyMeal ? 'Mâm Cơm Gia Đình Hoàn Thành!' : 'Cả Nhà Cùng Nếm Thử'}
              </span>
              <h2 className="font-display font-bold text-xl md:text-2xl text-[#3E2A1E]">
                {scores.map((s) => RECIPE_MAP[s.recipeId].shortName).join(' • ')}
              </h2>
              <div className="flex items-center justify-center sm:justify-start gap-1 mt-1">
                {[1, 2, 3].map((i) => (
                  <Star
                    key={i}
                    className={`w-6 h-6 ${
                      i <= stars ? 'fill-[#F4B42D] text-[#C9820B]' : 'text-[#D6C2A3]'
                    }`}
                  />
                ))}
                <span className="ml-2 font-display font-bold text-lg text-[#7A421D]">
                  {avgTotal}/100 điểm
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 w-full lg:w-auto min-w-[290px]">
            <ScoreChip label="Độ chín chuẩn" value={avgDoneness} color="#E07A3C" />
            <ScoreChip label="Nêm nếm vừa vị" value={avgSeasoning} color="#4E9B5B" />
            <ScoreChip label="An toàn & Sạch" value={avgSafety} color="#3B8EA5" />
          </div>
        </motion.section>

        {/* Family Tasting Reactions */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {reviews.map((rev) => {
            const member = FAMILY_MEMBERS.find((m) => m.id === rev.memberId)!;
            return (
              <motion.div
                key={rev.memberId}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-3xl border-3 border-[#B98552] bg-[#FFFDF8]/96 p-3 shadow-md flex flex-col items-center text-center gap-2"
              >
                <FamilyAvatar member={member} expression={rev.expression} size={78} />
                <div className="font-display font-bold text-base text-[#5A361B]">
                  {member.name}
                </div>
                <p className="text-xs text-[#3E2A1E] font-bold leading-snug">
                  “{rev.comment}”
                </p>
              </motion.div>
            );
          })}
        </section>

        {newlyEarnedBadges.length > 0 && (
          <section className="rounded-2xl border-2 border-[#E5B85B] bg-[#FFF8E3] px-4 py-2.5 flex flex-wrap items-center justify-center gap-3 shadow-sm">
            <span className="text-xs font-extrabold text-[#8A5410]">
              🏅 Huy hiệu mới mở khóa:
            </span>
            {newlyEarnedBadges.map((id) => {
              const b = BADGES.find((x) => x.id === id);
              if (!b) return null;
              return (
                <span
                  key={b.id}
                  className="px-3 py-1 rounded-full text-xs font-extrabold text-white shadow-sm"
                  style={{ backgroundColor: b.color }}
                >
                  {b.emoji} {b.title}
                </span>
              );
            })}
          </section>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1 pb-2">
          <button
            type="button"
            onClick={onOpenCookbook}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#4E9B5B] hover:bg-[#3F854B] text-white font-display font-bold shadow-md active:scale-95 transition"
          >
            <BookOpen className="w-4 h-4" />
            Xem Công Thức Thật trong Sổ Tay
          </button>
          <button
            type="button"
            onClick={onCookAgain}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#E59F3C] hover:bg-[#CE8B2A] text-white font-display font-bold shadow-md active:scale-95 transition"
          >
            <RotateCcw className="w-4 h-4" />
            {isFamilyMeal ? 'Nấu lại mâm cơm này' : 'Nấu lại món này'}
          </button>
          <button
            type="button"
            onClick={onBackToDining}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#8F5328] hover:bg-[#73411D] text-white font-display font-bold shadow-md active:scale-95 transition"
          >
            <Home className="w-4 h-4" />
            Về Phòng Ăn
          </button>
        </div>
      </div>
    </main>
  );
};

const ScoreChip: React.FC<{ label: string; value: number; color: string }> = ({
  label,
  value,
  color,
}) => (
  <div className="bg-white/95 border-2 border-[#E3CFAF] rounded-2xl px-2.5 py-2 text-center">
    <div className="text-[11px] font-bold text-[#6E4A2C] leading-tight">{label}</div>
    <div className="font-display font-bold text-lg mt-0.5" style={{ color }}>
      {value}
    </div>
    <div className="w-full h-2 bg-[#EFE3CE] rounded-full overflow-hidden mt-1">
      <div
        className="h-full rounded-full transition-all"
        style={{ width: `${value}%`, backgroundColor: color }}
      />
    </div>
  </div>
);
