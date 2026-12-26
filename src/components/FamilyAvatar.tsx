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

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.96 }}
      animate={
        isHappy
          ? { y: [0, -6, 0] }
          : isProud
          ? { rotate: [0, 3, -3, 0] }
          : isGrimace
          ? { x: [0, -3, 3, -2, 0] }
          : { y: [0, -2, 0] }
      }
      transition={{ duration: isHappy ? 0.9 : 1.4, repeat: Infinity, repeatDelay: isHappy ? 0.4 : 1.5 }}
      className={`relative rounded-full focus:outline-none transition ${
        active ? 'ring-4 ring-[#F4A236] shadow-lg' : 'shadow-md'
      }`}
      style={{ width: size, height: size }}
      aria-label={member.name}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {/* Cozy warm background halo */}
        <circle cx="50" cy="50" r="47" fill="#FFF3DA" stroke={active ? '#D97724' : '#C89A67'} strokeWidth="4" />

        {/* Shoulders / Shirt */}
        <path
          d="M20 90 C22 68, 36 62, 50 62 C64 62, 78 68, 80 90 Z"
          fill={member.shirtColor}
          stroke="#5C3A21"
          strokeWidth="2.5"
        />

        {/* Hair back */}
        {member.id === 'me' && (
          <circle cx="50" cy="36" r="26" fill={member.hairColor} />
        )}
        {member.id === 'ba_noi' && (
          <circle cx="50" cy="20" r="10" fill={member.hairColor} stroke="#7A848B" strokeWidth="2" />
        )}

        {/* Face */}
        <circle cx="50" cy="44" r="22" fill="#FDE0C2" stroke="#7A4C2A" strokeWidth="2.2" />

        {/* Hair front */}
        {member.id === 'ba' && (
          <path d="M27 42 C28 20, 72 20, 73 42 C67 31, 35 31, 27 42 Z" fill={member.hairColor} />
        )}
        {member.id === 'me' && (
          <path d="M26 42 C26 18, 74 18, 74 42 C63 29, 44 27, 26 42 Z" fill={member.hairColor} />
        )}
        {member.id === 'ba_noi' && (
          <path d="M27 43 C27 20, 73 20, 73 43 C62 32, 38 32, 27 43 Z" fill={member.hairColor} />
        )}
        {member.id === 'em_nho' && (
          <path d="M29 40 C30 22, 70 22, 71 40 C63 32, 56 36, 50 31 C42 36, 35 32, 29 40 Z" fill={member.hairColor} />
        )}

        {/* Rosy Ghibli cheeks */}
        <ellipse cx="36" cy="49" rx="4.5" ry="2.8" fill="#F59B8C" opacity="0.65" />
        <ellipse cx="64" cy="49" rx="4.5" ry="2.8" fill="#F59B8C" opacity="0.65" />

        {/* Grandma glasses */}
        {member.id === 'ba_noi' && (
          <g fill="none" stroke="#8C6239" strokeWidth="1.8">
            <circle cx="41" cy="43" r="6" />
            <circle cx="59" cy="43" r="6" />
            <line x1="47" y1="43" x2="53" y2="43" />
          </g>
        )}

        {/* Eyes */}
        {isHappy ? (
          <g fill="#4A2E19">
            <circle cx="41" cy="43" r="3.4" />
            <circle cx="59" cy="43" r="3.4" />
            <circle cx="42" cy="41.8" r="1.4" fill="#FFFFFF" />
            <circle cx="60" cy="41.8" r="1.4" fill="#FFFFFF" />
          </g>
        ) : isGrimace ? (
          <g fill="none" stroke="#4A2E19" strokeWidth="2.4" strokeLinecap="round">
            <path d="M37 41 L44 44 L37 47" />
            <path d="M63 41 L56 44 L63 47" />
          </g>
        ) : (
          <g fill="#4A2E19">
            <circle cx="41" cy="43" r="2.8" />
            <circle cx="59" cy="43" r="2.8" />
          </g>
        )}

        {/* Mouth */}
        {isHappy && (
          <path d="M41 53 Q50 63 59 53 Z" fill="#E36E5B" stroke="#6E3323" strokeWidth="1.8" />
        )}
        {isProud && (
          <path d="M42 54 Q50 61 58 54" fill="none" stroke="#6E3323" strokeWidth="2.4" strokeLinecap="round" />
        )}
        {isGrimace && (
          <path d="M42 56 Q46 52 50 56 Q54 60 58 56" fill="none" stroke="#6E3323" strokeWidth="2.3" strokeLinecap="round" />
        )}
        {expression === 'waiting' && (
          <path d="M44 54 Q50 58 56 54" fill="none" stroke="#6E3323" strokeWidth="2.2" strokeLinecap="round" />
        )}

        {/* Sparkle badge when delighted */}
        {isHappy && (
          <text x="74" y="25" fontSize="16">✨</text>
        )}
      </svg>
    </motion.button>
  );
};
