import type { EqPreset, MasteringMode } from '../types/music';

export const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000] as const;
export const EQ_LABELS = ['60 Hz', '230 Hz', '910 Hz', '3.6 kHz', '14 kHz'] as const;

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', label: 'Flat', gains: [0, 0, 0, 0, 0] },
  { id: 'bass', label: 'Bass Boost', gains: [6.0, 3.8, -0.5, 1.0, 2.2] },
  { id: 'vocal', label: 'Vocal HD', gains: [-1.5, 0.8, 4.2, 4.0, 2.0] },
  { id: 'electronic', label: 'Electronic', gains: [5.0, 2.2, -1.2, 3.2, 5.2] },
  { id: 'custom', label: 'Custom', gains: [0, 0, 0, 0, 0] },
];

export interface MasteringProfile {
  id: MasteringMode;
  label: string;
  desc: string;
  subCutHz: number;
  warmthDb: number;
  mudCutDb: number;
  vocalBoostDb: number;
  airDb: number;
  spatialWidth: number;
  headroomGain: number;
}

export const MASTERING_PROFILES: MasteringProfile[] = [
  {
    id: 'studio',
    label: 'Estudio HD',
    desc: 'Voz nítida, graves limpios y aire brillante',
    subCutHz: 28,
    warmthDb: 2.2,
    mudCutDb: -2.0,
    vocalBoostDb: 3.0,
    airDb: 3.2,
    spatialWidth: 0.14,
    headroomGain: 0.86,
  },
  {
    id: 'vocal',
    label: 'Vocales Cristal',
    desc: 'Presencia vocal al frente sin estridencia',
    subCutHz: 42,
    warmthDb: 0.6,
    mudCutDb: -2.8,
    vocalBoostDb: 4.8,
    airDb: 3.8,
    spatialWidth: 0.1,
    headroomGain: 0.82,
  },
  {
    id: 'bass',
    label: 'Bajos Profundos',
    desc: 'Subgrave cálido y pegada definida',
    subCutHz: 24,
    warmthDb: 4.8,
    mudCutDb: -2.2,
    vocalBoostDb: 1.8,
    airDb: 2.2,
    spatialWidth: 0.12,
    headroomGain: 0.78,
  },
  {
    id: 'spatial',
    label: 'Espacial 3D',
    desc: 'Escena estéreo amplia tipo audífonos hi-fi',
    subCutHz: 28,
    warmthDb: 2.0,
    mudCutDb: -1.8,
    vocalBoostDb: 2.8,
    airDb: 4.0,
    spatialWidth: 0.34,
    headroomGain: 0.82,
  },
  {
    id: 'bypass',
    label: 'Puro',
    desc: 'Señal original sin masterización',
    subCutHz: 10,
    warmthDb: 0,
    mudCutDb: 0,
    vocalBoostDb: 0,
    airDb: 0,
    spatialWidth: 0,
    headroomGain: 1.0,
  },
];

export function getMasteringProfile(mode: MasteringMode = 'studio'): MasteringProfile {
  return MASTERING_PROFILES.find((p) => p.id === mode) ?? MASTERING_PROFILES[0];
}
