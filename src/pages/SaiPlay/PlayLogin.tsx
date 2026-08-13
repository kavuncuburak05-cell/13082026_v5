import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Mail, Lock, Loader2, AlertCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { CursorTrail, CursorEffectSelector, type CursorEffect } from '../../components/CursorTrail';

interface TenantInfo {
  id: string;
  tenant_name: string;
  logo_url: string | null;
  client_logo_url: string | null;
  play_background_url: string | null;
  play_logo_url: string | null;
  play_video_url: string | null;
}

function ParticleCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);
  const particlesRef = useRef<{ x: number; y: number; vx: number; vy: number; r: number; o: number }[]>([]);

  const init = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = canvas.width = window.innerWidth;
    const h = canvas.height = window.innerHeight;
    const count = Math.floor((w * h) / 18000);
    particlesRef.current = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      r: Math.random() * 1.5 + 0.5,
      o: Math.random() * 0.4 + 0.1,
    }));
  }, []);

  useEffect(() => {
    init();
    const onResize = () => init();
    window.addEventListener('resize', onResize);

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      const particles = particlesRef.current;

      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = w;
        if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h;
        if (p.y > h) p.y = 0;
      }

      const maxDist = 120;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * 0.15;
            ctx.beginPath();
            ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
            ctx.lineWidth = 0.5;
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }

      for (const p of particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(56, 189, 248, ${p.o})`;
        ctx.fill();
      }

      animationRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(animationRef.current);
    };
  }, [init]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full"
      style={{ opacity: 0.7 }}
    />
  );
}

function VideoBackground({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="absolute inset-0">
      <video
        autoPlay
        muted
        loop
        playsInline
        onCanPlay={() => setLoaded(true)}
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      >
        <source src={src} />
      </video>
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[1px]" />
    </div>
  );
}

function AnimatedGradient() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-slate-950" />
      <div className="login-gradient-orb login-gradient-orb-1" />
      <div className="login-gradient-orb login-gradient-orb-2" />
      <div className="login-gradient-orb login-gradient-orb-3" />
      <ParticleCanvas />
      <style>{`
        .login-gradient-orb {
          position: absolute;
          border-radius: 50%;
          filter: blur(80px);
          will-change: transform;
        }
        .login-gradient-orb-1 {
          top: -10%;
          left: 20%;
          width: 600px;
          height: 600px;
          background: radial-gradient(circle, rgba(14, 165, 233, 0.12) 0%, transparent 70%);
          animation: loginOrb1 20s ease-in-out infinite;
        }
        .login-gradient-orb-2 {
          bottom: -15%;
          right: 10%;
          width: 500px;
          height: 500px;
          background: radial-gradient(circle, rgba(20, 184, 166, 0.10) 0%, transparent 70%);
          animation: loginOrb2 25s ease-in-out infinite;
        }
        .login-gradient-orb-3 {
          top: 40%;
          left: -10%;
          width: 400px;
          height: 400px;
          background: radial-gradient(circle, rgba(6, 182, 212, 0.08) 0%, transparent 70%);
          animation: loginOrb3 18s ease-in-out infinite;
        }
        @keyframes loginOrb1 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(80px, 60px) scale(1.1); }
          66% { transform: translate(-40px, 30px) scale(0.95); }
        }
        @keyframes loginOrb2 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(-60px, -40px) scale(1.05); }
          66% { transform: translate(50px, -20px) scale(0.9); }
        }
        @keyframes loginOrb3 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(100px, -50px) scale(1.15); }
        }
      `}</style>
    </div>
  );
}

function GateTransition() {
  return (
    <div className="fixed inset-0 z-50 pointer-events-none">
      {/* Left gate panel */}
      <div className="gate-panel-left absolute top-0 left-0 w-1/2 h-full bg-slate-950 border-r border-sky-500/30">
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950 to-slate-900" />
        <div className="absolute top-0 right-0 w-px h-full bg-gradient-to-b from-transparent via-sky-400/60 to-transparent" />
        <div className="absolute top-1/2 right-4 -translate-y-1/2">
          <div className="w-1 h-32 bg-gradient-to-b from-transparent via-sky-400/40 to-transparent rounded-full" />
        </div>
        <div className="absolute top-1/2 right-8 -translate-y-1/2">
          <div className="w-0.5 h-20 bg-gradient-to-b from-transparent via-teal-400/30 to-transparent rounded-full" />
        </div>
      </div>

      {/* Right gate panel */}
      <div className="gate-panel-right absolute top-0 right-0 w-1/2 h-full bg-slate-950 border-l border-sky-500/30">
        <div className="absolute inset-0 bg-gradient-to-l from-slate-950 to-slate-900" />
        <div className="absolute top-0 left-0 w-px h-full bg-gradient-to-b from-transparent via-sky-400/60 to-transparent" />
        <div className="absolute top-1/2 left-4 -translate-y-1/2">
          <div className="w-1 h-32 bg-gradient-to-b from-transparent via-sky-400/40 to-transparent rounded-full" />
        </div>
        <div className="absolute top-1/2 left-8 -translate-y-1/2">
          <div className="w-0.5 h-20 bg-gradient-to-b from-transparent via-teal-400/30 to-transparent rounded-full" />
        </div>
      </div>

      {/* Center light burst */}
      <div className="gate-center-light absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="w-2 h-screen bg-gradient-to-b from-transparent via-sky-400/80 to-transparent" />
      </div>

      <style>{`
        .gate-panel-left {
          animation: gateSlideLeft 1.2s cubic-bezier(0.65, 0, 0.35, 1) forwards;
        }
        .gate-panel-right {
          animation: gateSlideRight 1.2s cubic-bezier(0.65, 0, 0.35, 1) forwards;
        }
        .gate-center-light {
          animation: gateLightBurst 1.2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        @keyframes gateSlideLeft {
          0% { transform: translateX(0); }
          30% { transform: translateX(0); }
          100% { transform: translateX(-105%); }
        }
        @keyframes gateSlideRight {
          0% { transform: translateX(0); }
          30% { transform: translateX(0); }
          100% { transform: translateX(105%); }
        }
        @keyframes gateLightBurst {
          0% { opacity: 0; transform: translate(-50%, -50%) scaleX(0.1); }
          20% { opacity: 1; transform: translate(-50%, -50%) scaleX(1); }
          50% { opacity: 1; transform: translate(-50%, -50%) scaleX(3); }
          100% { opacity: 0; transform: translate(-50%, -50%) scaleX(60); }
        }
      `}</style>
    </div>
  );
}

export default function PlayLogin() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const navigate = useNavigate();
  const { user, userProfile, loading: authLoading } = useAuth();

  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [tenantLoading, setTenantLoading] = useState(true);
  const [tenantError, setTenantError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [cursorEffect, setCursorEffect] = useState<CursorEffect>(() => {
    return (localStorage.getItem('playLoginCursorEffect') as CursorEffect) || 'robots';
  });

  const handleCursorChange = (effect: CursorEffect) => {
    setCursorEffect(effect);
    localStorage.setItem('playLoginCursorEffect', effect);
  };

  useEffect(() => {
    document.title = 'ixPlay';
    return () => { document.title = 'SAIPATH'; };
  }, []);

  useEffect(() => {
    loadTenant();
  }, [tenantSlug]);

  useEffect(() => {
    if (!authLoading && user && userProfile && tenant && !gateOpen) {
      // If user belongs to a DIFFERENT tenant, sign them out so they can log in fresh
      if (userProfile.tenant_id !== tenant.id) {
        supabase.auth.signOut();
        return;
      }
      checkMFAAndNavigate();
    }
  }, [authLoading, user, userProfile, tenant]);

  const checkMFAAndNavigate = async () => {
    const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

    let destination = `play/${tenantSlug}/overview`;

    if (aalData) {
      if (aalData.currentLevel !== 'aal2') {
        const { data: factorsData } = await supabase.auth.mfa.listFactors();
        const verifiedFactors = factorsData?.totp?.filter(f => f.status === 'verified') ?? [];

        if (verifiedFactors.length > 0) {
          destination = `play/${tenantSlug}/mfa/verify`;
        } else {
          destination = `play/${tenantSlug}/mfa/setup`;
        }
      }
    }

    setGateOpen(true);
    setTimeout(() => {
      navigate(`/${destination}`, { replace: true });
    }, 1400);
  };

  const loadTenant = async () => {
    if (!tenantSlug) return;
    setTenantLoading(true);
    setTenantError('');

    const { data, error: err } = await supabase
      .from('tenant_public_info')
      .select('id, tenant_name, logo_url, client_logo_url, play_background_url, play_logo_url, play_video_url')
      .eq('tenant_code', tenantSlug)
      .maybeSingle();

    if (err || !data) {
      setTenantError('Bu firma kodu bulunamadi veya aktif degil.');
    } else {
      setTenant(data);
    }
    setTenantLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant) return;
    setError('');
    setLoading(true);

    try {
      const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({ email, password });
      if (authErr) throw authErr;

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', authData.user.id)
        .maybeSingle();

      if (!profile || profile.tenant_id !== tenant.id) {
        await supabase.auth.signOut();
        throw new Error('Bu kullanici bu firmaya ait degil.');
      }

      const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      let destination = `play/${tenantSlug}/overview`;

      if (aalData) {
        if (aalData.currentLevel !== 'aal2') {
          const { data: factorsData } = await supabase.auth.mfa.listFactors();
          const verifiedFactors = factorsData?.totp?.filter(f => f.status === 'verified') ?? [];

          if (verifiedFactors.length > 0) {
            destination = `play/${tenantSlug}/mfa/verify`;
          } else {
            destination = `play/${tenantSlug}/mfa/setup`;
          }
        }
      }

      setGateOpen(true);
      setTimeout(() => {
        navigate(`/${destination}`, { replace: true });
      }, 1400);
      return;
    } catch (err: any) {
      setError(err.message || 'Giris basarisiz');
      setLoading(false);
    }
  };

  if (tenantLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-sky-400 animate-spin" />
      </div>
    );
  }

  if (tenantError) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center">
          <div className="w-16 h-16 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Firma Bulunamadi</h2>
          <p className="text-slate-400 text-sm">{tenantError}</p>
        </div>
      </div>
    );
  }

  const hasVideo = !!tenant?.play_video_url;
  const hasStaticBg = !!tenant?.play_background_url;

  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative overflow-hidden bg-slate-950">
      {gateOpen && <GateTransition />}

      {hasVideo ? (
        <VideoBackground src={tenant!.play_video_url!} />
      ) : hasStaticBg ? (
        <>
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${tenant!.play_background_url})` }}
          />
          <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" />
        </>
      ) : (
        <AnimatedGradient />
      )}

      <div className={`relative max-w-[420px] w-full z-10 transition-all duration-700 ${gateOpen ? 'opacity-0 scale-95' : 'opacity-100 scale-100'}`}>
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center bg-white/5 backdrop-blur-sm rounded-2xl p-4 border border-white/10 mb-4">
            {tenant?.play_logo_url ? (
              <img
                src={tenant.play_logo_url}
                alt={tenant.tenant_name || 'ixPlay'}
                className="h-14 w-auto max-w-[220px] object-contain"
              />
            ) : tenant?.client_logo_url ? (
              <img
                src={tenant.client_logo_url}
                alt={tenant.tenant_name || 'ixPlay'}
                className="h-14 w-auto max-w-[220px] object-contain"
              />
            ) : (
              <img
                src="/WhatsApp_Image_2026-05-12_at_12.02.39.jpeg"
                alt="ixPlay"
                className="h-14 w-auto max-w-[220px] object-contain"
              />
            )}
          </div>
          <p className="text-slate-400 text-sm mt-1">{tenant?.tenant_name}</p>
        </div>

        <div className="bg-white/[0.03] backdrop-blur-xl border border-white/10 rounded-2xl p-7 shadow-2xl">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-white">Giris Yap</h2>
            <p className="text-slate-500 text-xs mt-0.5">Egitim platformuna erisim icin giris yapin</p>
          </div>

          {error && (
            <div className="mb-5 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-red-300">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {user && userProfile && tenant && userProfile.tenant_id === tenant.id && (
              <div className="mb-2 bg-sky-500/10 border border-sky-500/20 rounded-xl px-4 py-3">
                <p className="text-xs text-sky-300 mb-2">
                  <span className="font-medium">{userProfile.email || user.email}</span> olarak giris yapilmis.
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    await supabase.auth.signOut();
                    setError('');
                  }}
                  className="text-xs text-sky-400 hover:text-sky-300 underline transition-colors"
                >
                  Farkli hesapla giris yap
                </button>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">E-posta</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500/40 outline-none transition-all"
                  placeholder="ornek@firma.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Sifre</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500/40 outline-none transition-all"
                  placeholder="********"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-gradient-to-r from-sky-500 to-teal-400 text-white rounded-xl font-semibold text-sm hover:shadow-lg hover:shadow-sky-500/20 transition-all duration-300 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <><Loader2 className="w-4 h-4 animate-spin" />Giris yapiliyor...</>
              ) : (
                'Giris Yap'
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-slate-600 text-xs mt-6">
          Powered by <span className="text-slate-400 font-medium">SAIPATH</span>
        </p>
      </div>

      <CursorTrail effect={cursorEffect} />
      <CursorEffectSelector value={cursorEffect} onChange={handleCursorChange} />
    </div>
  );
}
