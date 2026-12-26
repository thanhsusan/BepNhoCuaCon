import React from 'react';
import { motion } from 'framer-motion';
import { FamilyExpression, FamilyMemberProfile } from '../types/game';

interface FamilyAvatarProps {
  member: FamilyMemberProfile;
  expression: FamilyExpression;
  size?: number;
  active?: boolean;
  onClick?: () => void;
}

export const FamilyAvatar: React.FC<FamilyAvatarProps> = ({
  member,
  expression,
  size = 86,
  active = false,
  onClick,
}) => {
  const isHappy = expression === 'delighted';
  const isProud = expression === 'proud_nod';
  const isGrimace = expression === 'grimace_cute';
  const badgeEmoji = isHappy ? '✨' : isProud ? '👍' : isGrimace ? '😅' : null;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ scale: 1.07 }}
      whileTap={{ scale: 0.95 }}
      animate={
        isHappy
          ? { y: [0, -5, 0] }
          : isProud
          ? { rotate: [0, 2.5, -2.5, 0] }
          : isGrimace
          ? { x: [0, -3, 3, -2, 0] }
          : { y: [0, -1.5, 0] }
      }
      transition={{ duration: isHappy ? 0.9 : 1.5, repeat: Infinity, repeatDelay: isHappy ? 0.35 : 1.4 }}
      className={`relative rounded-full focus:outline-none transition shrink-0 ${
        active ? 'ring-4 ring-[#F4A236] shadow-xl' : 'shadow-md'
      }`}
      style={{ width: size, height: size }}
      aria-label={member.name}
    >
      <svg viewBox="0 0 120 120" className="w-full h-full">
        <defs>
          <radialGradient id={`bg-${member.id}`} cx="40%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FFFBF0" />
            <stop offset="100%" stopColor="#F2DFBE" />
          </radialGradient>
          <radialGradient id={`skin-${member.id}`} cx="42%" cy="34%" r="68%">
            <stop offset="0%" stopColor="#FFE8D0" />
            <stop offset="100%" stopColor="#F2C7A2" />
          </radialGradient>
          <clipPath id={`clip-${member.id}`}>
            <circle cx="60" cy="60" r="54" />
          </clipPath>
        </defs>

        <circle
          cx="60"
          cy="60"
          r="56"
          fill={`url(#bg-${member.id})`}
          stroke={active ? '#D97724' : '#7C4F2B'}
          strokeWidth="5"
        />

        <g clipPath={`url(#clip-${member.id})`}>
          {/* Shoulders & outfit with Vietnamese family details */}
          <path
            d="M14 120 C16 88, 36 78, 60 78 C84 78, 104 88, 106 120 Z"
            fill={member.shirtColor}
            stroke="#3E2A1E"
            strokeWidth="3"
          />
          {member.id === 'ba' && (
            <>
              <path d="M44 79 L60 95 L76 79" fill="#E8F1F5" stroke="#3E2A1E" strokeWidth="2.4" />
              <path d="M51 80 L43 92 L55 90" fill="#3D6B89" stroke="#3E2A1E" strokeWidth="2" />
              <path d="M69 80 L77 92 L65 90" fill="#3D6B89" stroke="#3E2A1E" strokeWidth="2" />
            </>
          )}
          {member.id === 'me' && (
            <>
              {/* Sage-green kitchen apron */}
              <path d="M35 84 L85 84 L92 120 L28 120 Z" fill="#5D9969" stroke="#3E2A1E" strokeWidth="2.5" />
              <path d="M42 78 L42 90 M78 78 L78 90" stroke="#5D9969" strokeWidth="6" strokeLinecap="round" />
              <rect x="48" y="99" width="24" height="14" rx="4" fill="#79B483" stroke="#3E2A1E" strokeWidth="1.8" />
            </>
          )}
          {member.id === 'ba_noi' && (
            <>
              {/* Warm áo bà ba collar & buttons */}
              <path d="M46 79 L60 90 L74 79" fill="#F9E5DE" stroke="#3E2A1E" strokeWidth="2" />
              <line x1="60" y1="90" x2="60" y2="120" stroke="#3E2A1E" strokeWidth="2" />
              <circle cx="60" cy="98" r="2.2" fill="#F5E1D4" />
              <circle cx="60" cy="108" r="2.2" fill="#F5E1D4" />
            </>
          )}
          {member.id === 'em_nho' && (
            <>
              <path d="M44 80 Q60 92 76 80" fill="#FFF3D2" stroke="#3E2A1E" strokeWidth="2.2" />
              {/* Cute wooden spoon held excitedly */}
              <g transform="translate(88 94) rotate(-25)">
                <rect x="-3" y="-22" width="6" height="32" rx="3" fill="#B87D45" stroke="#3E2A1E" strokeWidth="1.8" />
                <ellipse cx="0" cy="-26" rx="8" ry="10" fill="#D49B5E" stroke="#3E2A1E" strokeWidth="2" />
              </g>
            </>
          )}

          {/* Neck */}
          <rect x="52" y="68" width="16" height="16" rx="5" fill="#EAC09C" stroke="#3E2A1E" strokeWidth="2.2" />

          {/* Back hair buns */}
          {member.id === 'me' && (
            <circle cx="60" cy="24" r="14" fill={member.hairColor} stroke="#3E2A1E" strokeWidth="2.5" />
          )}
          {member.id === 'ba_noi' && (
            <circle cx="60" cy="21" r="12" fill={member.hairColor} stroke="#5F686E" strokeWidth="2.4" />
          )}

          {/* Ears */}
          <circle cx="34" cy="52" r="6" fill="#F0C7A3" stroke="#3E2A1E" strokeWidth="2.2" />
          <circle cx="86" cy="52" r="6" fill="#F0C7A3" stroke="#3E2A1E" strokeWidth="2.2" />

          {/* Head */}
          <ellipse cx="60" cy="52" rx="27" ry="26" fill={`url(#skin-${member.id})`} stroke="#3E2A1E" strokeWidth="2.8" />

          {/* Hair front sculpted Ghibli bangs */}
          {member.id === 'ba' && (
            <path d="M32 48 C30 22, 90 22, 88 48 C84 35, 72 34, 65 39 C58 32, 46 31, 32 48 Z" fill={member.hairColor} stroke="#3E2A1E" strokeWidth="2.6" />
          )}
          {member.id === 'me' && (
            <path d="M31 50 C31 21, 89 21, 89 50 C81 36, 68 32, 60 36 C50 32, 39 36, 31 50 Z" fill={member.hairColor} stroke="#3E2A1E" strokeWidth="2.6" />
          )}
          {member.id === 'ba_noi' && (
            <path d="M32 50 C31 22, 89 22, 88 50 C78 36, 66 35, 60 39 C52 34, 42 36, 32 50 Z" fill={member.hairColor} stroke="#5F686E" strokeWidth="2.5" />
          )}
          {member.id === 'em_nho' && (
            <path d="M33 48 C33 20, 87 20, 87 48 C81 36, 72 39, 66 33 C59 41, 50 35, 44 41 C39 37, 36 42, 33 48 Z" fill={member.hairColor} stroke="#3E2A1E" strokeWidth="2.6" />
          )}

          {/* Soft rosy cheeks */}
          <ellipse cx="43" cy="59" rx="6" ry="3.5" fill="#F29485" opacity="0.6" />
          <ellipse cx="77" cy="59" rx="6" ry="3.5" fill="#F29485" opacity="0.6" />

          {/* Round glasses for Ba & Bà Nội */}
          {(member.id === 'ba' || member.id === 'ba_noi') && (
            <g fill="rgba(255,255,255,0.22)" stroke={member.id === 'ba' ? '#3D3028' : '#8A6B4A'} strokeWidth="2.2">
              <circle cx="48" cy="52" r="8.5" />
              <circle cx="72" cy="52" r="8.5" />
              <line x1="56.5" y1="52" x2="63.5" y2="52" />
            </g>
          )}

          {/* Eyebrows */}
          <path d="M41 42 Q48 39 54 42" fill="none" stroke="#3E2A1E" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M66 42 Q72 39 79 42" fill="none" stroke="#3E2A1E" strokeWidth="2.2" strokeLinecap="round" />

          {/* Expressive Ghibli eyes */}
          {isHappy ? (
            <g fill="#3E2A1E">
              <circle cx="48" cy="52" r="4.2" />
              <circle cx="72" cy="52" r="4.2" />
              <circle cx="49.5" cy="50.2" r="1.8" fill="#FFFFFF" />
              <circle cx="73.5" cy="50.2" r="1.8" fill="#FFFFFF" />
              <circle cx="46.8" cy="53.5" r="0.9" fill="#FFFFFF" />
              <circle cx="70.8" cy="53.5" r="0.9" fill="#FFFFFF" />
            </g>
          ) : isGrimace ? (
            <g fill="none" stroke="#3E2A1E" strokeWidth="2.8" strokeLinecap="round">
              <path d="M43 49 L52 52 L43 55" />
              <path d="M77 49 L68 52 L77 55" />
            </g>
          ) : (
            <g fill="#3E2A1E">
              <circle cx="48" cy="52" r="3.5" />
              <circle cx="72" cy="52" r="3.5" />
              <circle cx="49" cy="50.8" r="1.3" fill="#FFFFFF" />
              <circle cx="73" cy="50.8" r="1.3" fill="#FFFFFF" />
            </g>
          )}

          {/* Little button nose */}
          <path d="M58 57 Q60 59.5 62 57" fill="none" stroke="#B67E5C" strokeWidth="1.8" strokeLinecap="round" />

          {/* Mouth */}
          {isHappy && (
            <path d="M49 64 Q60 76 71 64 Z" fill="#DE6B5B" stroke="#3E2A1E" strokeWidth="2.2" />
          )}
          {isProud && (
            <path d="M50 65 Q60 73 70 65" fill="none" stroke="#3E2A1E" strokeWidth="2.6" strokeLinecap="round" />
          )}
          {isGrimace && (
            <path d="M49 68 Q54 63 60 68 Q66 73 71 68" fill="none" stroke="#3E2A1E" strokeWidth="2.6" strokeLinecap="round" />
          )}
          {expression === 'waiting' && (
            <path d="M52 65 Q60 71 68 65" fill="none" stroke="#3E2A1E" strokeWidth="2.4" strokeLinecap="round" />
          )}
        </g>
      </svg>

      {badgeEmoji && (
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute -top-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#FFFDF7] border-2 border-[#C89A67] shadow flex items-center justify-center text-sm"
        >
          {badgeEmoji}
        </motion.span>
      )}
    </motion.button>
  );
};
