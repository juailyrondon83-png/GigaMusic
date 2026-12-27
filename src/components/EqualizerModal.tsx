import React from 'react';
import { Moon, SlidersHorizontal, Volume2, X } from 'lucide-react';
import { EQ_LABELS, EQ_PRESETS, MASTERING_PROFILES } from '../audio/eqConfig';
import type {
  AudioPalette,
  EqualizerPresetId,
  MasteringMode,
  SleepTimerOption,
  UserPreferences,
} from '../types/music';
import { SpectrumVisualizer } from './SpectrumVisualizer';

interface EqualizerModalProps {
  open: boolean;
  onClose: () => void;
  preset: EqualizerPresetId;
  gains: [number, number, number, number, number];
  isPlaying: boolean;
  palette: AudioPalette;
  preferences: UserPreferences;
  sleepTimer: SleepTimerOption;
  sleepRemainingSec: number | null;
  onSelectPreset: (preset: EqualizerPresetId) => void;
  onChangeGain: (index: number, value: number) => void;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onSelectSleepTimer: (opt: SleepTimerOption) => void;
}

const SLEEP_OPTIONS: Array<{ value: SleepTimerOption; label: string }> = [
  { value: 'off', label: 'Off' },
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 45, label: '45 min' },
  { value: 60, label: '60 min' },
  { value: 'end', label: 'Fin de pista' },
];

/** Studio HD Mastering Engine, 5-band graphic Equalizer, Crossfade, Normalization & Sleep Timer */
export const EqualizerModal: React.FC<EqualizerModalProps> = ({
  open,
  onClose,
  preset,
  gains,
  isPlaying,
  palette,
  preferences,
  sleepTimer,
  sleepRemainingSec,
  onSelectPreset,
  onChangeGain,
  onUpdatePrefs,
  onSelectSleepTimer,
}) => {
  if (!open) return null;
  const activeMastering: MasteringMode = preferences.masteringMode ?? 'studio';
  const activeProfile = MASTERING_PROFILES.find((m) => m.id === activeMastering) ?? MASTERING_PROFILES[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ecualizador y motor de masterización"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="liquid-glass-strong max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl p-6 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-5 w-5 text-cyan-300" />
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Masterización HD & Ecualizador
              </h2>
              <p className="text-[11px] text-slate-300/80">
                Realce vocal, corte de frecuencias opacas y limitador sin distorsión
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ecualizador"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/8 text-slate-200 transition hover:bg-white/16 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Spectrum */}
        <div className="mb-4 rounded-2xl border border-white/12 bg-black/30 p-3">
          <SpectrumVisualizer
            isPlaying={isPlaying}
            palette={palette}
            height={70}
            bars={36}
            reducedMotion={preferences.reducedMotion}
          />
        </div>

        {/* Studio HD Mastering Mode Selector */}
        <div className="mb-5 rounded-2xl border border-white/12 bg-white/[0.04] p-3.5">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <p className="text-xs font-semibold text-white">Motor de audio & voces</p>
            <span className="text-[11px] text-cyan-300/90">{activeProfile.desc}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MASTERING_PROFILES.map((mode) => {
              const active = activeMastering === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdatePrefs({ masteringMode: mode.id })}
                  className={`min-h-[34px] whitespace-nowrap rounded-full px-3 text-xs font-medium transition ${
                    active
                      ? 'bg-gradient-to-r from-cyan-300 to-violet-300 text-slate-950 font-semibold shadow-[0_6px_18px_-4px_rgba(34,211,238,0.5)]'
                      : 'bg-white/8 text-slate-200 hover:bg-white/16'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Presets */}
        <div className="mb-4 flex flex-wrap gap-1.5">
          {EQ_PRESETS.map((p) => {
            const active = preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPreset(p.id)}
                className={`min-h-[36px] whitespace-nowrap rounded-full px-3.5 text-xs font-medium transition ${
                  active
                    ? 'bg-white text-slate-950 shadow'
                    : 'bg-white/8 text-slate-200 hover:bg-white/16'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* 5-Band EQ sliders */}
        <div className="mb-6 grid grid-cols-5 gap-3 rounded-2xl border border-white/10 bg-white/4 p-4">
          {EQ_LABELS.map((label, idx) => (
            <div key={label} className="flex flex-col items-center gap-2">
              <span className="font-mono-num text-[11px] text-slate-200">
                {gains[idx] > 0 ? `+${gains[idx].toFixed(1)}` : gains[idx].toFixed(1)}
              </span>
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={gains[idx]}
                aria-label={`Banda de ${label}`}
                onChange={(e) => onChangeGain(idx, Number(e.target.value))}
                className="aura-slider-vertical"
              />
              <span className="font-mono-num text-[10px] text-slate-400">{label}</span>
            </div>
          ))}
        </div>

        {/* Crossfade & Normalization */}
        <div className="space-y-4 border-t border-white/10 pt-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-white">Crossfade suave</p>
              <p className="text-xs text-slate-400">Transición continua entre pistas</p>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={12}
                step={1}
                value={preferences.crossfadeSec}
                aria-label="Duración de crossfade en segundos"
                onChange={(e) => onUpdatePrefs({ crossfadeSec: Number(e.target.value) })}
                className="aura-slider w-24"
              />
              <span className="font-mono-num w-10 text-right text-xs text-white">
                {preferences.crossfadeSec}s
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Volume2 className="h-4 w-4 text-slate-300" />
              <div>
                <p className="text-sm font-medium text-white">Normalización de volumen</p>
                <p className="text-xs text-slate-400">Compresor dinámico para nivel uniforme</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.normalizeVolume}
              aria-label="Activar normalización de volumen"
              onClick={() => onUpdatePrefs({ normalizeVolume: !preferences.normalizeVolume })}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                preferences.normalizeVolume ? 'bg-cyan-400' : 'bg-white/15'
              }`}
            >
              <span
                className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  preferences.normalizeVolume ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Sleep Timer */}
        <div className="mt-5 border-t border-white/10 pt-4">
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-white">
              <Moon className="h-4 w-4 text-slate-300" />
              <span>Temporizador de apagado</span>
            </div>
            {sleepRemainingSec !== null && sleepRemainingSec > 0 && (
              <span className="font-mono-num text-xs text-cyan-300">
                {Math.floor(sleepRemainingSec / 60)}:{String(sleepRemainingSec % 60).padStart(2, '0')}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SLEEP_OPTIONS.map((opt) => {
              const active = sleepTimer === opt.value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => onSelectSleepTimer(opt.value)}
                  className={`min-h-[36px] whitespace-nowrap rounded-full px-3 text-xs font-medium transition ${
                    active
                      ? 'bg-white text-slate-950'
                      : 'bg-white/8 text-slate-200 hover:bg-white/16'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
