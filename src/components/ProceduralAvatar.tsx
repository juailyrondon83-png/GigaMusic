import React, { useState } from 'react';
import { buildProceduralPalette } from '../audio/colorPalette';

interface ProceduralAvatarProps {
  name: string;
  seed: string;
  size?: number;
  photoUrl?: string | null;
}

/** Custom profile photo avatar with deterministic Liquid Glass SVG monogram fallback */
export const ProceduralAvatar: React.FC<ProceduralAvatarProps> = ({
  name,
  seed,
  size = 64,
  photoUrl,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const palette = buildProceduralPalette(seed, name);
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'G';

  const showPhoto = Boolean(photoUrl && !imgFailed);

  return (
    <div
      className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/28 shadow-lg"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 30% 25%, ${palette.accent} 0%, ${palette.primary} 48%, ${palette.secondary} 100%)`,
      }}
      aria-label={`Avatar de ${name}`}
    >
      {showPhoto ? (
        <img
          src={photoUrl!}
          alt={`Foto de perfil de ${name}`}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <>
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(155deg, rgba(255,255,255,0.34) 0%, transparent 45%, rgba(0,0,0,0.28) 100%)',
            }}
          />
          <span
            className="font-display relative z-10 font-semibold tracking-tight text-white drop-shadow"
            style={{ fontSize: Math.round(size * 0.36) }}
          >
            {initials}
          </span>
        </>
      )}
    </div>
  );
};
