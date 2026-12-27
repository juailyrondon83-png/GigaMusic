import React, { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  Camera,
  Cloud,
  Loader2,
  LogOut,
  MailCheck,
  ShieldAlert,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase/firebase';
import { formatListeningDuration } from '../offline/offlineUtils';
import { processAvatarImageFile } from '../utils/avatarUtils';
import { GlassSurface } from '../glass/GlassSurface';
import { ProceduralAvatar } from '../components/ProceduralAvatar';
import { PWAInstallButton } from '../components/PWAInstallButton';
import type { UserPreferences, UserStats } from '../types/music';

interface ProfileViewProps {
  user: User | null;
  authReady: boolean;
  preferences: UserPreferences;
  stats: UserStats;
  savedCount: number;
  offlineCount: number;
  isOnline: boolean;
  avatarUrl?: string | null;
  onChangeAvatar: (dataUrl: string) => void;
  onRemoveAvatar: () => void;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onClearLocalData?: () => void;
}

/** User Profile, custom photo avatar, Firebase Auth, stats, and audio/visual preferences */
export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  authReady,
  preferences,
  stats,
  savedCount,
  offlineCount,
  isOnline,
  avatarUrl,
  onChangeAvatar,
  onRemoveAvatar,
  onUpdatePrefs,
}) => {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const dataUrl = await processAvatarImageFile(file, 256);
      onChangeAvatar(dataUrl);
      setInfoMsg('Foto de perfil actualizada.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo cargar la foto.');
    }
  };

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') {
      return 'El inicio con Email/Contraseña aún no está habilitado en Firebase Console. Actívalo en Authentication → Sign-in method o usa Google Sign-In.';
    }
    if (code === 'auth/popup-closed-by-user') return 'Inicio de sesión cancelado.';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
      return 'Correo o contraseña incorrectos.';
    }
    if (code === 'auth/email-already-in-use') return 'Ese correo ya está registrado.';
    if (code === 'auth/weak-password') return 'La contraseña debe tener al menos 6 caracteres.';
    if (code === 'auth/network-request-failed') return 'Sin conexión con Firebase.';
    return err instanceof Error ? err.message : 'No se pudo completar la autenticación.';
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit: React.FormEventHandler = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      if (authMode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() });
        }
        await sendEmailVerification(cred.user).catch(() => {});
        setInfoMsg('Cuenta creada. Revisa tu correo para verificarla y activar la sincronización en la nube.');
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      setPassword('');
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setErrorMsg(null);
    try {
      await sendEmailVerification(user);
      setInfoMsg('Correo de verificación reenviado.');
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOut(auth);
      setInfoMsg(null);
      setErrorMsg(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-white">
            Perfil y ajustes
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Cuenta Firebase, estadísticas y preferencias de audio Liquid Glass
          </p>
        </div>
        <PWAInstallButton />
      </div>

      {/* Hidden Avatar Photo Input */}
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => void handleAvatarFile(e)}
      />

      {/* Auth / Profile Hero Card */}
      {!authReady ? (
        <GlassSurface className="flex items-center justify-center rounded-3xl p-10">
          <Loader2 className="h-5 w-5 animate-spin text-slate-300" />
        </GlassSurface>
      ) : user ? (
        <GlassSurface className="rounded-3xl p-6">
          <div className="flex flex-wrap items-center gap-5">
            <div className="relative">
              <ProceduralAvatar
                name={user.displayName || user.email || 'Giga Music'}
                seed={user.uid}
                size={80}
                photoUrl={avatarUrl || user.photoURL}
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                aria-label="Cambiar foto de perfil"
                className="absolute -right-1 -bottom-1 flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-slate-900/90 text-white shadow-lg transition hover:bg-cyan-400 hover:text-slate-950"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display truncate text-2xl font-semibold text-white">
                {user.displayName || 'Oyente Giga Music'}
              </h2>
              <p className="truncate text-sm text-slate-300">{user.email}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                {isOnline ? (
                  <>
                    <Cloud className="h-3.5 w-3.5 text-cyan-300" />
                    <span>
                      {user.emailVerified
                        ? 'Sincronización en la nube activa'
                        : 'Pendiente de verificación de correo'}
                    </span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3.5 w-3.5 text-amber-300" />
                    <span>Sin conexión · Usando caché local</span>
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={loading}
              className="flex min-h-[42px] items-center gap-2 rounded-full border border-white/15 bg-white/8 px-4 text-xs font-medium text-white transition hover:bg-white/16"
            >
              <LogOut className="h-4 w-4" />
              <span>Cerrar sesión</span>
            </button>
          </div>

          {!user.emailVerified && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              <span className="flex items-center gap-2">
                <MailCheck className="h-4 w-4 shrink-0" />
                Verifica tu correo para sincronizar playlists y guardados en Firestore.
              </span>
              <button
                type="button"
                onClick={handleResendVerification}
                className="rounded-full bg-amber-300/20 px-3 py-1.5 font-medium text-amber-100 hover:bg-amber-300/30"
              >
                Reenviar
              </button>
            </div>
          )}

          {/* Profile Statistics */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Guardadas', value: String(savedCount) },
              { label: 'Offline', value: String(offlineCount) },
              { label: 'Tiempo', value: formatListeningDuration(stats.listeningSeconds) },
              { label: 'Racha', value: `${stats.streakDays} d` },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"
              >
                <p className="text-xs text-slate-400">{stat.label}</p>
                <p className="font-mono-num mt-1 text-2xl font-semibold text-white">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        </GlassSurface>
      ) : (
        <GlassSurface className="rounded-3xl p-6">
          <div className="grid gap-8 md:grid-cols-2">
            <div>
              <div className="mb-4 flex items-center gap-4">
                <div className="relative">
                  <ProceduralAvatar
                    name="Invitado"
                    seed="auraglass-guest"
                    size={68}
                    photoUrl={avatarUrl}
                  />
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    aria-label="Subir foto de perfil"
                    className="absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-slate-900/90 text-white shadow-lg transition hover:bg-cyan-400 hover:text-slate-950"
                  >
                    <Camera className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="liquid-glass-subtle flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-white hover:bg-white/16"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>{avatarUrl ? 'Cambiar foto' : 'Subir foto de perfil'}</span>
                  </button>
                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={onRemoveAvatar}
                      aria-label="Quitar foto de perfil"
                      className="flex min-h-[36px] items-center gap-1 rounded-full border border-rose-400/25 bg-rose-500/12 px-3 text-xs text-rose-200 hover:bg-rose-500/22"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Quitar</span>
                    </button>
                  )}
                </div>
              </div>

              <h2 className="font-display text-2xl font-semibold text-white">
                Sincroniza tu música
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300/85">
                Inicia sesión con Firebase para guardar playlists, favoritos, estadísticas y ajustes en la nube. También puedes seguir usando el reproductor y descargas offline en modo local.
              </p>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="mt-6 flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-full bg-white px-5 text-sm font-semibold text-slate-950 shadow transition hover:bg-slate-200 disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>Continuar con Google</span>
              </button>

              {/* Quick Local Stats Preview */}
              <div className="mt-6 grid grid-cols-3 gap-2.5">
                {[
                  { label: 'Guardadas', value: String(savedCount) },
                  { label: 'Offline', value: String(offlineCount) },
                  { label: 'Escucha', value: formatListeningDuration(stats.listeningSeconds) },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2.5"
                  >
                    <p className="text-[11px] text-slate-400">{s.label}</p>
                    <p className="font-mono-num mt-0.5 text-sm font-semibold text-white">
                      {s.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Email/Password Form */}
            <form onSubmit={handleEmailSubmit} className="space-y-3">
              <div className="mb-2 flex items-center gap-1 rounded-full bg-white/6 p-1">
                <button
                  type="button"
                  onClick={() => setAuthMode('signin')}
                  className={`min-h-[34px] flex-1 rounded-full text-xs font-medium transition ${
                    authMode === 'signin' ? 'bg-white/20 text-white' : 'text-slate-300'
                  }`}
                >
                  Iniciar sesión
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('signup')}
                  className={`min-h-[34px] flex-1 rounded-full text-xs font-medium transition ${
                    authMode === 'signup' ? 'bg-white/20 text-white' : 'text-slate-300'
                  }`}
                >
                  Crear cuenta
                </button>
              </div>

              {authMode === 'signup' && (
                <div>
                  <label htmlFor="auth-name" className="mb-1 block text-xs text-slate-300">
                    Nombre
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Tu nombre"
                    className="min-h-[42px] w-full rounded-xl border border-white/14 bg-white/6 px-3.5 text-sm text-white placeholder-slate-400 focus:border-white/35 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="mb-1 block text-xs text-slate-300">
                  Correo electrónico
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@correo.com"
                  className="min-h-[42px] w-full rounded-xl border border-white/14 bg-white/6 px-3.5 text-sm text-white placeholder-slate-400 focus:border-white/35 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="mb-1 block text-xs text-slate-300">
                  Contraseña
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="min-h-[42px] w-full rounded-xl border border-white/14 bg-white/6 px-3.5 text-sm text-white placeholder-slate-400 focus:border-white/35 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="min-h-[44px] w-full rounded-full border border-white/18 bg-white/12 text-sm font-medium text-white transition hover:bg-white/20 disabled:opacity-60"
              >
                {authMode === 'signin' ? 'Entrar con correo' : 'Registrarme'}
              </button>
            </form>
          </div>
        </GlassSurface>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-400/30 bg-rose-500/12 px-4 py-3 text-xs text-rose-100"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
          <span>{errorMsg}</span>
        </div>
      )}

      {infoMsg && (
        <div className="rounded-2xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-100">
          {infoMsg}
        </div>
      )}

      {/* Audio & Visual Preferences */}
      <GlassSurface className="rounded-3xl p-6">
        <h2 className="font-display mb-4 text-lg font-semibold text-white">
          Preferencias de audio y visual
        </h2>

        <div className="divide-y divide-white/8">
          {[
            {
              key: 'dataSaver' as const,
              title: 'Modo ahorro de datos',
              desc: 'Reduce la tasa de muestreo de descargas offline y evita descargas automáticas.',
              value: preferences.dataSaver,
            },
            {
              key: 'normalizeVolume' as const,
              title: 'Normalización de volumen',
              desc: 'Mantiene niveles equilibrados entre pistas con compresión dinámica.',
              value: preferences.normalizeVolume,
            },
            {
              key: 'showTranslations' as const,
              title: 'Mostrar traducciones en Karaoke',
              desc: 'Añade subtítulos traducidos debajo de la letra sincronizada.',
              value: preferences.showTranslations,
            },
            {
              key: 'reducedMotion' as const,
              title: 'Reducir movimiento',
              desc: 'Desactiva inclinaciones 3D y fondos ambientales en movimiento.',
              value: preferences.reducedMotion,
            },
          ].map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <p className="text-sm font-medium text-white">{item.title}</p>
                <p className="text-xs text-slate-400">{item.desc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={item.value}
                aria-label={item.title}
                onClick={() => onUpdatePrefs({ [item.key]: !item.value })}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  item.value ? 'bg-cyan-400' : 'bg-white/15'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    item.value ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </GlassSurface>
    </div>
  );
};
