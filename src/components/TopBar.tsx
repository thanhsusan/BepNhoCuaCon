import React, { useEffect, useState } from 'react';
import { BookOpen, Home, Star, Volume2, VolumeX } from 'lucide-react';
import { audioManager, VoiceStateSnapshot } from '../utils/audioManager';

interface TopBarProps {
  totalStars: number;
  unlockedCount: number;
  showHomeButton?: boolean;
  onHome?: () => void;
  onOpenCookbook: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  totalStars,
  unlockedCount,
  showHomeButton = false,
  onHome,
  onOpenCookbook,
}) => {
  const [voice, setVoice] = useState<VoiceStateSnapshot>(() => audioManager.getSnapshot());

  useEffect(() => {
    return audioManager.subscribe(setVoice);
  }, []);

  return (
    <header className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-[#7A4A28] border-b-4 border-[#563118] text-[#FFF6E5] shadow-md shrink-0 z-30">
      {/* Left: Brand & optional Home button */}
      <div className="flex items-center gap-2 shrink-0">
        {showHomeButton && onHome && (
          <button
            type="button"
            onClick={onHome}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#9B6339] hover:bg-[#AE7244] text-xs font-extrabold transition active:scale-95"
            title="Về Phòng Ăn"
          >
            <Home className="w-4 h-4" />
            <span className="hidden sm:inline">Phòng Ăn</span>
          </button>
        )}
        <div className="flex items-center gap-1.5">
          <span className="text-xl">🍲</span>
          <span className="font-display font-bold text-base md:text-lg tracking-wide whitespace-nowrap">
            Bếp Nhỏ Của Con
          </span>
        </div>
      </div>

      {/* Center: Live Vietnamese Southern Subtitle & Voice Replay */}
      <button
        type="button"
        onClick={() => audioManager.replayVoice()}
        className="flex-1 max-w-xl flex items-center gap-2 px-3 py-1 rounded-2xl bg-[#FFF6E5]/15 hover:bg-[#FFF6E5]/25 border border-[#E7BC84]/40 text-left transition min-w-0"
        title="Bấm để nghe lại hướng dẫn"
      >
        <span
          className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
            voice.isPlaying ? 'bg-[#F4A236] animate-pulse text-[#4A2E19]' : 'bg-[#FFF6E5]/20 text-[#FFE5B4]'
          }`}
        >
          <Volume2 className="w-4 h-4" />
        </span>
        <span className="text-xs md:text-sm font-semibold truncate text-[#FFF9EE]">
          {voice.text}
        </span>
      </button>

      {/* Right: Stars, Cookbook, Mute toggle */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#5C3419] text-[#FFD86B] text-xs font-extrabold">
          <Star className="w-3.5 h-3.5 fill-[#FFD86B]" />
          {totalStars}
        </div>
        <button
          type="button"
          onClick={onOpenCookbook}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#529463] hover:bg-[#437E52] text-white text-xs font-extrabold shadow-sm transition active:scale-95"
        >
          <BookOpen className="w-4 h-4" />
          <span className="hidden sm:inline">Sổ Tay</span>
          <span className="px-1.5 rounded-md bg-white/20">{unlockedCount}/5</span>
        </button>
        <button
          type="button"
          onClick={() => audioManager.toggleMute()}
          className="p-1.5 rounded-xl bg-[#9B6339] hover:bg-[#AE7244] transition active:scale-95"
          aria-label={voice.muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          title={voice.muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
        >
          {voice.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
