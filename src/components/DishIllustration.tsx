import React from 'react';
import { RecipeId } from '../types/game';

interface DishIllustrationProps {
  recipeId: RecipeId;
  className?: string;
}

export const DishIllustration: React.FC<DishIllustrationProps> = ({
  recipeId,
  className = 'w-full h-full',
}) => {
  return (
    <svg viewBox="0 0 220 180" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="plateRimGrad" cx="40%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#FFFDF8" />
          <stop offset="75%" stopColor="#F5EFE3" />
          <stop offset="100%" stopColor="#DDD2BC" />
        </radialGradient>
        <radialGradient id="eggGrad" cx="38%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFE88A" />
          <stop offset="55%" stopColor="#F2B93E" />
          <stop offset="100%" stopColor="#C97F22" />
        </radialGradient>
        <radialGradient id="brothGrad" cx="45%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#F2F8CE" />
          <stop offset="65%" stopColor="#DCE8A8" />
          <stop offset="100%" stopColor="#BCD185" />
        </radialGradient>
        <radialGradient id="tomatoSauceGrad" cx="38%" cy="32%" r="70%">
          <stop offset="0%" stopColor="#F36841" />
          <stop offset="60%" stopColor="#D64329" />
          <stop offset="100%" stopColor="#9A2616" />
        </radialGradient>
        <radialGradient id="caramelGrad" cx="40%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#C96F30" />
          <stop offset="55%" stopColor="#8F3C15" />
          <stop offset="100%" stopColor="#521F09" />
        </radialGradient>
        <radialGradient id="clayPotGrad" cx="32%" cy="25%" r="75%">
          <stop offset="0%" stopColor="#6D4B3B" />
          <stop offset="60%" stopColor="#482F24" />
          <stop offset="100%" stopColor="#2A1B14" />
        </radialGradient>
        <filter id="dishShadow" x="-15%" y="-15%" width="130%" height="140%">
          <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#4A2A14" floodOpacity="0.28" />
        </filter>
      </defs>

      {recipeId === 'trung_chien' && (
        <g filter="url(#dishShadow)">
          {/* Porcelain Bát Tràng Plate */}
          <ellipse cx="110" cy="102" rx="92" ry="62" fill="url(#plateRimGrad)" stroke="#3E2A1E" strokeWidth="3.5" />
          <ellipse cx="110" cy="99" rx="81" ry="52" fill="none" stroke="#4D73A8" strokeWidth="3" strokeDasharray="10 6" opacity="0.72" />
          <ellipse cx="110" cy="98" rx="71" ry="44" fill="#FFF9EE" stroke="#9EB4CE" strokeWidth="1.5" />
          {/* Fluffy Golden Omelette */}
          <path
            d="M44 96 C43 66, 76 52, 112 52 C148 52, 176 68, 176 96 C176 122, 146 138, 109 138 C72 138, 45 123, 44 96 Z"
            fill="url(#eggGrad)"
            stroke="#8B4D17"
            strokeWidth="3"
          />
          {/* Puffy folds & golden brown edges */}
          <path d="M58 98 C72 78, 102 82, 118 96 C134 110, 152 102, 162 88" fill="none" stroke="#FFEFA8" strokeWidth="5" strokeLinecap="round" opacity="0.65" />
          <ellipse cx="88" cy="78" rx="18" ry="8" fill="#FFF5C2" opacity="0.55" transform="rotate(-10 88 78)" />
          {/* Crispy caramelized edge flecks */}
          {[[62, 108], [156, 110], [136, 68], [74, 122], [118, 128]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx="8" ry="4" fill="#9E521A" opacity="0.45" />
          ))}
          {/* Minced pork savory chunks */}
          {[[82, 92], [112, 82], [132, 106], [96, 114], [142, 86], [72, 82], [122, 118]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 2 === 0 ? 5.5 : 4.2} fill="#A35D3A" stroke="#5F321E" strokeWidth="1" />
          ))}
          {/* Bright chopped scallions */}
          {[[95, 72], [120, 96], [84, 104], [138, 92], [108, 122], [68, 94], [148, 104], [126, 74]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx="6" ry="3.2" fill="#3D9A3F" stroke="#245C25" strokeWidth="1" transform={`rotate(${i * 38} ${x} ${y})`} />
          ))}
          {/* Glossy highlight & steam */}
          <path d="M84 44 C80 34, 88 28, 84 18 M112 40 C108 30, 116 24, 112 14 M138 46 C134 36, 142 30, 138 20" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.72" />
        </g>
      )}

      {recipeId === 'rau_muong_xao' && (
        <g filter="url(#dishShadow)">
          <ellipse cx="110" cy="102" rx="92" ry="62" fill="url(#plateRimGrad)" stroke="#3E2A1E" strokeWidth="3.5" />
          <ellipse cx="110" cy="99" rx="81" ry="52" fill="none" stroke="#4D73A8" strokeWidth="3" strokeDasharray="10 6" opacity="0.72" />
          {/* Glossy jade pool underneath */}
          <ellipse cx="110" cy="100" rx="68" ry="40" fill="#BBD99C" opacity="0.55" />
          {/* Vibrant stir-fried morning glory stems & pointed leaves */}
          {[
            'M48 106 C76 70, 126 72, 168 96',
            'M52 88 C84 62, 134 90, 166 78',
            'M56 118 C92 94, 132 128, 164 106',
            'M66 76 C100 108, 136 60, 158 92',
            'M60 98 C98 126, 138 92, 154 122',
            'M46 96 C82 118, 118 68, 170 86',
          ].map((d, i) => (
            <g key={i}>
              <path d={d} fill="none" stroke="#245C2A" strokeWidth="10.5" strokeLinecap="round" />
              <path d={d} fill="none" stroke={i % 2 === 0 ? '#3E9C47' : '#52B454'} strokeWidth="7" strokeLinecap="round" />
              <path d={d} fill="none" stroke="#B7F09F" strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
            </g>
          ))}
          {/* Crispy pointed leaves */}
          {[[76, 78, -25], [140, 74, 20], [150, 108, 35], [70, 114, -18], [116, 84, 12], [98, 118, -32]].map(([x, y, rot], i) => (
            <path
              key={i}
              d="M0 0 C10 -12, 26 -10, 32 0 C26 10, 10 12, 0 0 Z"
              fill={i % 2 === 0 ? '#2F883B' : '#44A34C'}
              stroke="#1E5225"
              strokeWidth="1.8"
              transform={`translate(${x - 14} ${y}) rotate(${rot})`}
            />
          ))}
          {/* Golden fried garlic flakes */}
          {[[88, 92], [118, 76], [134, 102], [96, 112], [74, 96], [122, 118], [144, 86], [108, 96]].map(([x, y], i) => (
            <rect key={i} x={x - 5} y={y - 3.5} width="10" height="7" rx="3" fill={i % 2 === 0 ? '#F4C654' : '#E0A134'} stroke="#8C591A" strokeWidth="1.2" transform={`rotate(${i * 31} ${x} ${y})`} />
          ))}
          <path d="M84 48 C80 38, 88 30, 84 20 M116 42 C112 32, 120 24, 116 14 M144 50 C140 40, 148 32, 144 22" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
        </g>
      )}

      {recipeId === 'canh_cai_ngot' && (
        <g filter="url(#dishShadow)">
          {/* Deep Ceramic Soup Bowl base */}
          <path d="M32 88 C32 142, 66 164, 110 164 C154 164, 188 142, 188 88 Z" fill="#F2E9DA" stroke="#3E2A1E" strokeWidth="3.5" />
          {/* Blue Bát Tràng floral motif band */}
          <path d="M40 116 Q110 144 180 116" fill="none" stroke="#4D73A8" strokeWidth="4" strokeDasharray="10 7" opacity="0.75" />
          {/* Bowl Rim */}
          <ellipse cx="110" cy="86" rx="79" ry="44" fill="url(#plateRimGrad)" stroke="#3E2A1E" strokeWidth="3.5" />
          {/* Crystal-clear golden broth */}
          <ellipse cx="110" cy="89" rx="70" ry="37" fill="url(#brothGrad)" stroke="#8FA564" strokeWidth="2" />
          {/* Floating tender green mustard greens */}
          {[[66, 86, -20], [136, 76, 25], [148, 96, 10], [82, 104, -12], [116, 108, 18]].map(([x, y, r], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
              <rect x="-18" y="-4" width="16" height="8" rx="4" fill="#EEF6DC" stroke="#6E9E56" strokeWidth="1.2" />
              <ellipse cx="6" cy="0" rx="16" ry="9" fill="#46A14D" stroke="#255D2B" strokeWidth="1.6" />
            </g>
          ))}
          {/* 5 plump savory pork meatballs */}
          {[[92, 78], [122, 82], [108, 94], [82, 92], [134, 96]].map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r="10.5" fill="#D48D79" stroke="#7A4236" strokeWidth="1.8" />
              <circle cx={x - 3} cy={y - 3} r="3.2" fill="#F2C7B8" opacity="0.75" />
            </g>
          ))}
          {/* Broth shimmer & steam */}
          <ellipse cx="110" cy="70" rx="34" ry="5" fill="#FFFFFF" opacity="0.38" />
          <path d="M84 42 C78 30, 90 22, 84 10 M112 36 C106 24, 118 16, 112 6 M138 44 C132 32, 144 24, 138 14" fill="none" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" opacity="0.78" />
        </g>
      )}

      {recipeId === 'dau_hu_sot_ca' && (
        <g filter="url(#dishShadow)">
          <ellipse cx="110" cy="102" rx="92" ry="62" fill="url(#plateRimGrad)" stroke="#3E2A1E" strokeWidth="3.5" />
          <ellipse cx="110" cy="99" rx="81" ry="52" fill="none" stroke="#4D73A8" strokeWidth="3" strokeDasharray="10 6" opacity="0.72" />
          {/* Rich red-orange glossy tomato sauce pool */}
          <ellipse cx="110" cy="100" rx="70" ry="42" fill="url(#tomatoSauceGrad)" stroke="#7E1E12" strokeWidth="2.5" />
          {/* Tomato wedges with seeds */}
          {[[66, 98, -28], [148, 86, 22], [116, 124, 10], [82, 74, -12]].map(([x, y, rot], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${rot})`}>
              <path d="M-16 6 A18 14 0 0 1 16 6 Z" fill="#C93320" stroke="#7A1D12" strokeWidth="1.8" />
              <path d="M-11 4 A12 8 0 0 1 11 4 Z" fill="#F27D57" opacity="0.7" />
              <circle cx="-4" cy="2" r="1.4" fill="#FFE07A" />
              <circle cx="4" cy="2" r="1.4" fill="#FFE07A" />
            </g>
          ))}
          {/* Golden pan-seared tofu cubes */}
          {[[82, 92], [118, 80], [100, 108], [134, 104], [74, 114]].map(([x, y], i) => (
            <g key={i}>
              <rect x={x - 16} y={y - 12} width="32" height="24" rx="6" fill="#E3A54B" stroke="#784A1A" strokeWidth="2" />
              <rect x={x - 12} y={y - 9} width="24" height="15" rx="4" fill="#FFF7DC" />
            </g>
          ))}
          {/* Glossy sauce highlights & green scallions */}
          <ellipse cx="128" cy="72" rx="14" ry="4" fill="#FFB89C" opacity="0.55" transform="rotate(-12 128 72)" />
          {[[96, 86], [112, 98], [132, 90], [82, 108], [122, 116]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx="5.5" ry="2.8" fill="#3B9B3F" stroke="#1E5221" strokeWidth="1" transform={`rotate(${i * 42} ${x} ${y})`} />
          ))}
        </g>
      )}

      {recipeId === 'thit_kho' && (
        <g filter="url(#dishShadow)">
          {/* Traditional clay pot ear handles (NO frying pan handle!) */}
          <path d="M36 90 C18 90, 18 114, 38 114" fill="none" stroke="#3E2A1E" strokeWidth="9" strokeLinecap="round" />
          <path d="M184 90 C202 90, 202 114, 182 114" fill="none" stroke="#3E2A1E" strokeWidth="9" strokeLinecap="round" />
          {/* Clay pot body */}
          <path d="M34 90 C32 144, 66 164, 110 164 C154 164, 188 144, 186 90 Z" fill="url(#clayPotGrad)" stroke="#24150E" strokeWidth="3.5" />
          {/* Clay pot rim */}
          <ellipse cx="110" cy="86" rx="77" ry="43" fill="#5A3B2E" stroke="#24150E" strokeWidth="3.5" />
          {/* Amber caramelized sauce */}
          <ellipse cx="110" cy="89" rx="68" ry="36" fill="url(#caramelGrad)" stroke="#3D1707" strokeWidth="2" />
          {/* Layered square pork belly chunks */}
          {[[76, 86], [128, 76], [108, 106], [142, 98]].map(([x, y], i) => (
            <g key={i}>
              <rect x={x - 16} y={y - 13} width="32" height="26" rx="7" fill="#A6481D" stroke="#4D1E09" strokeWidth="2.2" />
              <rect x={x - 14} y={y - 4} width="28" height="7" rx="2" fill="#E8B48A" opacity="0.92" />
              <ellipse cx={x - 5} cy={y - 8} rx="8" ry="2.8" fill="#F7C79C" opacity="0.55" />
            </g>
          ))}
          {/* Amber-soaked quail eggs */}
          {[[100, 74], [82, 104], [136, 114]].map(([x, y], i) => (
            <g key={i}>
              <ellipse cx={x} cy={y} rx="11" ry="13" fill="#EED3AF" stroke="#7A441E" strokeWidth="2" transform={`rotate(${i * 16 - 10} ${x} ${y})`} />
              <ellipse cx={x - 3} cy={y - 4} rx="4" ry="5" fill="#FFF9EE" opacity="0.7" />
            </g>
          ))}
          {/* Scallions & amber sheen */}
          {[[94, 88], [116, 92], [124, 68], [88, 76]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx="5.5" ry="2.8" fill="#44A847" stroke="#1E5221" strokeWidth="1" transform={`rotate(${i * 45} ${x} ${y})`} />
          ))}
          <path d="M84 44 C78 32, 90 24, 84 12 M114 38 C108 26, 120 18, 114 8 M142 46 C136 34, 148 26, 142 16" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.75" />
        </g>
      )}
    </svg>
  );
};
