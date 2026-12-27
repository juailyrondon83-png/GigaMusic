import React, { useEffect, useRef, useState } from 'react';
import { Bookmark, Disc3, Home, Search, User } from 'lucide-react';
import type { AppTab } from '../types/music';

interface NavItem {
  id: AppTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Inicio', icon: Home },
  { id: 'search', label: 'Buscar', icon: Search },
  { id: 'music', label: 'Música', icon: Disc3 },
  { id: 'saved', label: 'Guardados', icon: Bookmark },
  { id: 'profile', label: 'Perfil', icon: User },
];

interface GlassNavBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  isScrolled: boolean;
  isPlaying: boolean;
}

/** Floating Liquid Glass pill navigation bar with glossy convex lens active indicator */
export const GlassNavBar: React.FC<GlassNavBarProps> = ({
  activeTab,
  onSelectTab,
  isScrolled,
  isPlaying,
}) => {
  const navRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });

  useEffect(() => {
    const update = () => {
      const activeEl = btnRefs.current[activeTab];
      const container = navRef.current;
      if (!activeEl || !container) return;
      const cRect = container.getBoundingClientRect();
      const bRect = activeEl.getBoundingClientRect();
      setIndicator({
        left: bRect.left - cRect.left + container.scrollLeft,
        width: bRect.width,
        ready: true,
      });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [activeTab, isScrolled]);

  const handleKeyDown: React.KeyboardEventHandler<HTMLDivElement> = (e) => {
    const idx = NAV_ITEMS.findIndex((i) => i.id === activeTab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = NAV_ITEMS[(idx + 1) % NAV_ITEMS.length];
      onSelectTab(next.id);
      btnRefs.current[next.id]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = NAV_ITEMS[(idx - 1 + NAV_ITEMS.length) % NAV_ITEMS.length];
      onSelectTab(prev.id);
      btnRefs.current[prev.id]?.focus();
    }
  };

  return (
    <div className="fixed bottom-3 left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-[548px] -translate-x-1/2 transition-transform duration-200">
      <nav
        aria-label="Navegación principal"
        onKeyDown={handleKeyDown}
        className={`liquid-glass-pill relative mx-auto rounded-full transition-all duration-200 ${
          isScrolled ? 'px-1.5 py-1' : 'px-2 py-1.5'
        }`}
      >
        <div
          ref={navRef}
          role="tablist"
          className="no-scrollbar relative flex items-center justify-between gap-0.5 overflow-x-auto"
        >
          {/* Convex Liquid Glass lens active indicator */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 rounded-full transition-all duration-300"
            style={{
              transform: `translateX(${indicator.left}px)`,
              width: `${indicator.width}px`,
              opacity: indicator.ready ? 1 : 0,
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.42) 0%, color-mix(in srgb, var(--aura-primary) 42%, rgba(255,255,255,0.12)) 55%, rgba(255,255,255,0.18) 100%)',
              boxShadow:
                'inset 0 1.5px 0 rgba(255,255,255,0.72), inset 0 -1px 0 rgba(255,255,255,0.22), 0 4px 20px -2px var(--aura-glow)',
              border: '1px solid rgba(255,255,255,0.42)',
              transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          />

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  btnRefs.current[item.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={item.label}
                onClick={() => onSelectTab(item.id)}
                className={`relative z-10 flex min-h-[44px] flex-1 shrink-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-medium transition-colors sm:flex-row sm:gap-1.5 sm:px-3.5 sm:text-xs ${
                  active
                    ? 'text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.4)]'
                    : 'text-slate-200/75 hover:text-white'
                } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    item.id === 'music' && isPlaying ? 'animate-spin' : ''
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
