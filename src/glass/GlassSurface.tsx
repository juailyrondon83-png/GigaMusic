import React, { useRef } from 'react';

interface GlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'subtle' | 'strong';
  refract?: boolean;
  children: React.ReactNode;
}

/** Liquid Glass container with zero-rerender pointer-driven specular refraction */
export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  variant = 'default',
  refract = true,
  className = '',
  children,
  onPointerMove,
  ...rest
}) => {
  const ref = useRef<HTMLDivElement>(null);

  const handlePointerMove: React.PointerEventHandler<HTMLDivElement> = (e) => {
    if (refract && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
      const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
      ref.current.style.setProperty('--mx', `${x.toFixed(1)}%`);
      ref.current.style.setProperty('--my', `${y.toFixed(1)}%`);
    }
    onPointerMove?.(e);
  };

  const baseClass =
    variant === 'strong'
      ? 'liquid-glass-strong'
      : variant === 'subtle'
      ? 'liquid-glass-subtle'
      : 'liquid-glass';

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      className={`${baseClass} ${refract ? 'liquid-refract' : ''} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};
