import { useEffect, useRef, useState } from 'react';
import { Settings, Bot, Flame, Sparkles, Star as Stars, X } from 'lucide-react';

export type CursorEffect = 'robots' | 'sparks' | 'neon' | 'galaxy' | 'none';

interface Particle {
  x: number;
  y: number;
  alpha: number;
  size: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  rotation?: number;
  rotationSpeed?: number;
}

const ROBOT_COLORS = [
  'rgba(56, 189, 248,',
  'rgba(34, 211, 238,',
  'rgba(16, 185, 129,',
  'rgba(245, 158, 11,',
  'rgba(99, 202, 243,',
];

const SPARK_COLORS = [
  'rgba(251, 146, 60,',
  'rgba(245, 158, 11,',
  'rgba(239, 68, 68,',
  'rgba(252, 211, 77,',
];

const NEON_COLORS = [
  'rgba(56, 189, 248,',
  'rgba(34, 211, 238,',
  'rgba(99, 202, 243,',
  'rgba(147, 230, 255,',
];

const GALAXY_COLORS = [
  'rgba(192, 132, 252,',
  'rgba(56, 189, 248,',
  'rgba(251, 191, 36,',
  'rgba(244, 114, 182,',
  'rgba(167, 139, 250,',
];

function createRobotParticle(x: number, y: number): Particle {
  const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.5;
  const speed = Math.random() * 3 + 2;
  return {
    x: x + (Math.random() - 0.5) * 6,
    y: y + (Math.random() - 0.5) * 6,
    alpha: 0.9 + Math.random() * 0.1,
    size: Math.random() * 8 + 10,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    color: ROBOT_COLORS[Math.floor(Math.random() * ROBOT_COLORS.length)],
    life: 0,
    maxLife: 70 + Math.random() * 40,
    rotation: Math.random() * Math.PI * 2,
    rotationSpeed: (Math.random() - 0.5) * 0.12,
  };
}

function createSparkParticle(x: number, y: number): Particle {
  const angle = Math.random() * Math.PI * 2;
  const speed = Math.random() * 3 + 1.5;
  return {
    x: x + (Math.random() - 0.5) * 4,
    y: y + (Math.random() - 0.5) * 4,
    alpha: 0.9 + Math.random() * 0.1,
    size: Math.random() * 2 + 0.5,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
    life: 0,
    maxLife: 30 + Math.random() * 20,
  };
}

function createNeonParticle(x: number, y: number): Particle {
  return {
    x,
    y,
    alpha: 0.8,
    size: Math.random() * 3 + 2,
    vx: 0,
    vy: 0,
    color: NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)],
    life: 0,
    maxLife: 25 + Math.random() * 15,
  };
}

function createGalaxyParticle(x: number, y: number): Particle {
  const angle = Math.random() * Math.PI * 2;
  const dist = Math.random() * 20;
  const orbitSpeed = (Math.random() - 0.5) * 0.04;
  return {
    x: x + Math.cos(angle) * dist,
    y: y + Math.sin(angle) * dist,
    alpha: 0.7 + Math.random() * 0.3,
    size: Math.random() * 2 + 0.5,
    vx: Math.cos(angle + Math.PI / 2) * 0.5,
    vy: Math.sin(angle + Math.PI / 2) * 0.5,
    color: GALAXY_COLORS[Math.floor(Math.random() * GALAXY_COLORS.length)],
    life: 0,
    maxLife: 50 + Math.random() * 30,
    rotation: angle,
    rotationSpeed: orbitSpeed,
  };
}

function updateRobot(p: Particle): boolean {
  p.life++;
  p.x += p.vx;
  p.y += p.vy;
  p.vy += 0.08;
  p.vx *= 0.99;
  p.alpha = Math.max(0, 1 - (p.life / p.maxLife));
  p.size *= 0.997;
  if (p.rotation !== undefined && p.rotationSpeed !== undefined) {
    p.rotation += p.rotationSpeed;
  }
  return p.life < p.maxLife;
}

function updateSpark(p: Particle): boolean {
  p.life++;
  p.x += p.vx;
  p.y += p.vy;
  p.vy += 0.15;
  p.vx *= 0.97;
  p.alpha = (1 - p.life / p.maxLife);
  p.size *= 0.98;
  return p.life < p.maxLife;
}

function updateNeon(p: Particle): boolean {
  p.life++;
  p.alpha = (1 - p.life / p.maxLife) * 0.8;
  p.size *= 0.97;
  return p.life < p.maxLife;
}

function updateGalaxy(p: Particle): boolean {
  p.life++;
  if (p.rotation !== undefined && p.rotationSpeed !== undefined) {
    p.rotation += p.rotationSpeed;
    p.x += Math.cos(p.rotation) * 0.3;
    p.y += Math.sin(p.rotation) * 0.3;
  }
  p.alpha = (1 - p.life / p.maxLife) * 0.8;
  p.size *= 0.99;
  return p.life < p.maxLife;
}

function drawRobot(ctx: CanvasRenderingContext2D, p: Particle) {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.rotation !== undefined) ctx.rotate(p.rotation);
  ctx.globalAlpha = p.alpha;

  const s = p.size * 0.5;

  // body
  ctx.fillStyle = `${p.color} ${p.alpha})`;
  ctx.beginPath();
  ctx.roundRect(-s * 0.6, -s * 0.3, s * 1.2, s * 1.1, s * 0.15);
  ctx.fill();

  // head
  ctx.fillStyle = `${p.color} ${Math.min(1, p.alpha + 0.1)})`;
  ctx.beginPath();
  ctx.roundRect(-s * 0.45, -s * 0.9, s * 0.9, s * 0.65, s * 0.12);
  ctx.fill();

  // eyes
  ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha})`;
  ctx.beginPath();
  ctx.arc(-s * 0.18, -s * 0.6, s * 0.1, 0, Math.PI * 2);
  ctx.arc(s * 0.18, -s * 0.6, s * 0.1, 0, Math.PI * 2);
  ctx.fill();

  // antenna
  ctx.strokeStyle = `${p.color} ${p.alpha})`;
  ctx.lineWidth = s * 0.06;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.9);
  ctx.lineTo(0, -s * 1.2);
  ctx.stroke();
  ctx.fillStyle = `rgba(252, 211, 77, ${p.alpha})`;
  ctx.beginPath();
  ctx.arc(0, -s * 1.25, s * 0.08, 0, Math.PI * 2);
  ctx.fill();

  // arms
  ctx.strokeStyle = `${p.color} ${p.alpha * 0.8})`;
  ctx.lineWidth = s * 0.08;
  ctx.beginPath();
  ctx.moveTo(-s * 0.6, -s * 0.1);
  ctx.lineTo(-s * 0.9, s * 0.2);
  ctx.moveTo(s * 0.6, -s * 0.1);
  ctx.lineTo(s * 0.9, s * 0.2);
  ctx.stroke();

  // glow
  ctx.shadowColor = `${p.color} 0.6)`;
  ctx.shadowBlur = s * 0.5;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawSpark(ctx: CanvasRenderingContext2D, p: Particle) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
  ctx.fillStyle = `${p.color} ${p.alpha})`;
  ctx.fill();
  ctx.shadowColor = `${p.color} 1)`;
  ctx.shadowBlur = 4;
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawNeon(ctx: CanvasRenderingContext2D, p: Particle) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
  ctx.fillStyle = `${p.color} ${p.alpha})`;
  ctx.shadowColor = `${p.color} 1)`;
  ctx.shadowBlur = 12;
  ctx.fill();
  ctx.shadowBlur = 6;
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawGalaxy(ctx: CanvasRenderingContext2D, p: Particle) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
  ctx.fillStyle = `${p.color} ${p.alpha})`;
  ctx.fill();
  if (p.alpha > 0.4) {
    ctx.shadowColor = `${p.color} ${p.alpha * 0.5})`;
    ctx.shadowBlur = 6;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

interface CursorTrailProps {
  effect?: CursorEffect;
}

export function CursorTrail({ effect = 'robots' }: CursorTrailProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Particle[]>([]);
  const mouse = useRef({ x: -100, y: -100 });
  const animationRef = useRef<number>(0);
  const lastSpawn = useRef(0);
  const effectRef = useRef(effect);

  useEffect(() => {
    effectRef.current = effect;
    particles.current = [];
  }, [effect]);

  useEffect(() => {
    if (effect === 'none') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const handleMouseMove = (e: MouseEvent) => {
      mouse.current.x = e.clientX;
      mouse.current.y = e.clientY;
    };
    window.addEventListener('mousemove', handleMouseMove);

    const spawnParticles = (now: number) => {
      const interval = effectRef.current === 'sparks' ? 50 : effectRef.current === 'robots' ? 80 : 16;
      if (now - lastSpawn.current < interval) return;
      lastSpawn.current = now;

      const count = effectRef.current === 'robots' ? 1 : effectRef.current === 'galaxy' ? 3 : effectRef.current === 'neon' ? 3 : 4;
      for (let i = 0; i < count; i++) {
        let p: Particle;
        switch (effectRef.current) {
          case 'robots': p = createRobotParticle(mouse.current.x, mouse.current.y); break;
          case 'sparks': p = createSparkParticle(mouse.current.x, mouse.current.y); break;
          case 'neon': p = createNeonParticle(mouse.current.x, mouse.current.y); break;
          case 'galaxy': p = createGalaxyParticle(mouse.current.x, mouse.current.y); break;
          default: return;
        }
        particles.current.push(p);
      }
    };

    const animate = (now: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (mouse.current.x > 0 && mouse.current.y > 0) {
        spawnParticles(now);
      }

      for (let i = particles.current.length - 1; i >= 0; i--) {
        const p = particles.current[i];
        let alive = false;
        switch (effectRef.current) {
          case 'robots': alive = updateRobot(p); break;
          case 'sparks': alive = updateSpark(p); break;
          case 'neon': alive = updateNeon(p); break;
          case 'galaxy': alive = updateGalaxy(p); break;
        }
        if (!alive) {
          particles.current.splice(i, 1);
          continue;
        }
        switch (effectRef.current) {
          case 'robots': drawRobot(ctx, p); break;
          case 'sparks': drawSpark(ctx, p); break;
          case 'neon': drawNeon(ctx, p); break;
          case 'galaxy': drawGalaxy(ctx, p); break;
        }
      }

      const maxParticles = effectRef.current === 'robots' ? 60 : 200;
      if (particles.current.length > maxParticles) {
        particles.current.splice(0, particles.current.length - maxParticles);
      }

      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationRef.current);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, [effect]);

  if (effect === 'none') return null;

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-[9999]"
    />
  );
}

const EFFECT_OPTIONS: { value: CursorEffect; label: string; icon: typeof Bot }[] = [
  { value: 'robots', label: 'Robotlar', icon: Bot },
  { value: 'sparks', label: 'Kivilcim', icon: Flame },
  { value: 'neon', label: 'Neon Iz', icon: Sparkles },
  { value: 'galaxy', label: 'Galaksi', icon: Stars },
];

export function CursorEffectSelector({ value, onChange }: { value: CursorEffect; onChange: (e: CursorEffect) => void }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-6 right-6 z-[10000]">
      {open && (
        <div className="absolute bottom-14 right-0 bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-xl p-3 shadow-2xl min-w-[180px] animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center justify-between mb-2 px-1">
            <span className="text-xs font-medium text-slate-400">Imleç Efekti</span>
            <button onClick={() => setOpen(false)} className="text-slate-500 hover:text-white transition-colors">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1">
            {EFFECT_OPTIONS.map(opt => {
              const Icon = opt.icon;
              const isActive = value === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => { onChange(opt.value); setOpen(false); }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all ${
                    isActive
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
            <button
              onClick={() => { onChange('none'); setOpen(false); }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all ${
                value === 'none'
                  ? 'bg-slate-700/50 text-slate-200 border border-slate-600/50'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white border border-transparent'
              }`}
            >
              <X className="w-4 h-4" />
              <span>Kapalı</span>
            </button>
          </div>
        </div>
      )}

      <button
        onClick={() => setOpen(!open)}
        className={`w-10 h-10 rounded-full flex items-center justify-center transition-all shadow-lg ${
          open
            ? 'bg-sky-500 text-white shadow-sky-500/30'
            : 'bg-slate-800/90 border border-white/10 text-slate-400 hover:text-white hover:border-sky-500/30'
        }`}
      >
        <Settings className="w-4.5 h-4.5" />
      </button>
    </div>
  );
}
