import React from 'react';

export type FritzPose = 'idle' | 'happy' | 'encouragement' | 'celebration' | 'sleeping';

interface FritzMascotProps {
  pose?: FritzPose;
  size?: number;
  className?: string;
  decorative?: boolean;
}

const POSE_LABELS: Record<FritzPose, string> = {
  idle: 'Cáo Fritz đang sẵn sàng đồng hành học tiếng Đức',
  happy: 'Cáo Fritz vui vẻ chào đón bạn',
  encouragement: 'Cáo Fritz động viên bạn thử lại',
  celebration: 'Cáo Fritz ăn mừng bạn hoàn thành bài học',
  sleeping: 'Cáo Fritz đang nghỉ ngơi chờ buổi học tiếp theo',
};

/**
 * Original DeutschQuest vector mascot: Fritz the Fox.
 * Created specifically for DeutschQuest (CC0 / project original asset).
 * Five cohesive poses with consistent silhouette, warm orange fur & mint explorer scarf.
 */
export const FritzMascot: React.FC<FritzMascotProps> = ({
  pose = 'idle',
  size = 88,
  className,
  decorative = false,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : POSE_LABELS[pose]}
      data-testid={`fritz-pose-${pose}`}
    >
      {/* Subtle circular journal badge backdrop */}
      <circle cx="60" cy="62" r="52" fill="var(--brand-fox-soft)" stroke="var(--border-subtle)" strokeWidth="2" />

      {/* Celebration sparkles */}
      {pose === 'celebration' && (
        <g>
          <path d="M22 28L25 22L28 28L34 31L28 34L25 40L22 34L16 31L22 28Z" fill="#FFD43B" />
          <path d="M95 22L97 17L99 22L104 24L99 26L97 31L95 26L90 24L95 22Z" fill="#16C79A" />
          <circle cx="101" cy="44" r="3" fill="#4D96FF" />
          <circle cx="18" cy="48" r="2.5" fill="#FF914D" />
        </g>
      )}

      {/* Sleeping Zzz */}
      {pose === 'sleeping' && (
        <g fill="var(--brand-secondary)" fontWeight="700" fontFamily="sans-serif">
          <text x="86" y="34" fontSize="13">Z</text>
          <text x="95" y="24" fontSize="10" opacity="0.75">z</text>
        </g>
      )}

      {/* Left & Right Fox Ears */}
      <path d="M27 52L23 20C22.8 18 25 16.8 26.7 17.9L50 34L27 52Z" fill="#E86A28" />
      <path d="M31 45L28 25L44 36L31 45Z" fill="#2A3A4A" />
      <path d="M33 43L31 30L41 37L33 43Z" fill="#FFE6D5" />

      <path d="M93 52L97 20C97.2 18 95 16.8 93.3 17.9L70 34L93 52Z" fill="#E86A28" />
      <path d="M89 45L92 25L76 36L89 45Z" fill="#2A3A4A" />
      <path d="M87 43L89 30L79 37L87 43Z" fill="#FFE6D5" />

      {/* Explorer Scarf (Mint Adventure Journal accent) */}
      <path d="M32 88C40 97 80 97 88 88L92 100C78 108 42 108 28 100L32 88Z" fill="#0E9F7B" />
      <path d="M72 93L82 108L90 103L81 90L72 93Z" fill="#16C79A" />

      {/* Main Fox Head */}
      <path
        d="M24 58C24 40 39 30 60 30C81 30 96 40 96 58C96 76 80 91 60 91C40 91 24 76 24 58Z"
        fill="#F27935"
      />

      {/* Forehead highlight tuft */}
      <path d="M55 31L60 25L65 31" stroke="#F27935" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />

      {/* Cream Cheek Fur */}
      <path
        d="M25 60C25 75 41 91 60 91C79 91 95 75 95 60C86 60 77 65 71 72C66 77 54 77 49 72C43 65 34 60 25 60Z"
        fill="#FFF6EE"
      />

      {/* Expressions: Eyes & Mouth */}
      {pose === 'idle' && (
        <g>
          <circle cx="45" cy="57" r="4.5" fill="#1B2A3B" />
          <circle cx="46.5" cy="55.5" r="1.5" fill="#FFFFFF" />
          <circle cx="75" cy="57" r="4.5" fill="#1B2A3B" />
          <circle cx="76.5" cy="55.5" r="1.5" fill="#FFFFFF" />
          <path d="M54 77C57 80 63 80 66 77" stroke="#1B2A3B" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}

      {pose === 'happy' && (
        <g>
          <path d="M39 58C41 53 49 53 51 58" stroke="#1B2A3B" strokeWidth="3" strokeLinecap="round" />
          <path d="M69 58C71 53 79 53 81 58" stroke="#1B2A3B" strokeWidth="3" strokeLinecap="round" />
          <circle cx="37" cy="66" r="4" fill="#FF9E8A" opacity="0.55" />
          <circle cx="83" cy="66" r="4" fill="#FF9E8A" opacity="0.55" />
          <path d="M52 76C56 82 64 82 68 76" stroke="#1B2A3B" strokeWidth="2.8" strokeLinecap="round" />
        </g>
      )}

      {pose === 'encouragement' && (
        <g>
          <circle cx="45" cy="58" r="4.5" fill="#1B2A3B" />
          <circle cx="46.5" cy="56.5" r="1.5" fill="#FFFFFF" />
          <circle cx="75" cy="58" r="4.5" fill="#1B2A3B" />
          <circle cx="76.5" cy="56.5" r="1.5" fill="#FFFFFF" />
          <path d="M39 50L50 52" stroke="#8F3B0F" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M81 50L70 52" stroke="#8F3B0F" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M55 78C58 79.5 62 79.5 65 78" stroke="#1B2A3B" strokeWidth="2.5" strokeLinecap="round" />
          {/* Little supportive paw wave */}
          <ellipse cx="98" cy="84" rx="7" ry="9" transform="rotate(18 98 84)" fill="#F27935" stroke="#FFF6EE" strokeWidth="2" />
        </g>
      )}

      {pose === 'celebration' && (
        <g>
          <path d="M38 56C41 50 49 50 52 56" stroke="#1B2A3B" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M68 56C71 50 79 50 82 56" stroke="#1B2A3B" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="36" cy="65" r="4.5" fill="#FF9E8A" opacity="0.6" />
          <circle cx="84" cy="65" r="4.5" fill="#FF9E8A" opacity="0.6" />
          <path d="M51 75C55 84 65 84 69 75Z" fill="#D94854" stroke="#1B2A3B" strokeWidth="2.2" strokeLinejoin="round" />
        </g>
      )}

      {pose === 'sleeping' && (
        <g>
          <path d="M39 58C42 62 48 62 51 58" stroke="#1B2A3B" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M69 58C72 62 78 62 81 58" stroke="#1B2A3B" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="60" cy="79" r="3" fill="#1B2A3B" opacity="0.7" />
        </g>
      )}

      {/* Nose */}
      <ellipse cx="60" cy="69" rx="5.5" ry="4" fill="#1B2A3B" />
      <ellipse cx="58.5" cy="67.8" rx="1.6" ry="1" fill="#FFFFFF" opacity="0.7" />
    </svg>
  );
};
