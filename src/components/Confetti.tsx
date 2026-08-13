import { useEffect, useState, useCallback } from 'react';

interface ConfettiPiece {
  id: number;
  left: number;
  animationDelay: number;
  color: string;
  size: number;
  shape: 'square' | 'circle' | 'strip';
  rotation: number;
  drift: number;
}

interface ConfettiProps {
  onComplete?: () => void;
  duration?: number;
  intensity?: 'low' | 'medium' | 'high';
  playSound?: boolean;
}

const COLORS = [
  '#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1',
  '#FFA07A', '#98D8C8', '#F7DC6F', '#FF85A2',
  '#50C878', '#6CB4EE', '#FF7518', '#E0115F',
];

const SHAPES: ConfettiPiece['shape'][] = ['square', 'circle', 'strip'];

export function Confetti({ onComplete, duration = 4000, intensity = 'high', playSound = false }: ConfettiProps) {
  const [pieces, setPieces] = useState<ConfettiPiece[]>([]);

  const playCompletionSound = useCallback(() => {
    if (!playSound) return;
    try {
      const ctx = new AudioContext();
      const notes = [523.25, 659.25, 783.99, 1046.50];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.15, ctx.currentTime + i * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.12);
        osc.stop(ctx.currentTime + i * 0.12 + 0.5);
      });
    } catch {}
  }, [playSound]);

  useEffect(() => {
    const count = intensity === 'high' ? 100 : intensity === 'medium' ? 60 : 30;
    const newPieces: ConfettiPiece[] = [];

    for (let i = 0; i < count; i++) {
      newPieces.push({
        id: i,
        left: Math.random() * 100,
        animationDelay: Math.random() * 0.8,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        size: Math.random() * 10 + 5,
        shape: SHAPES[Math.floor(Math.random() * SHAPES.length)],
        rotation: Math.random() * 360,
        drift: (Math.random() - 0.5) * 80,
      });
    }

    setPieces(newPieces);
    playCompletionSound();

    const timer = setTimeout(() => {
      onComplete?.();
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, intensity, onComplete, playCompletionSound]);

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {pieces.map((piece) => {
        const borderRadius =
          piece.shape === 'circle' ? '50%' :
          piece.shape === 'strip' ? '2px' : '2px';
        const w = piece.shape === 'strip' ? piece.size * 0.4 : piece.size;
        const h = piece.shape === 'strip' ? piece.size * 1.8 : piece.size;

        return (
          <div
            key={piece.id}
            className="absolute animate-confetti-enhanced"
            style={{
              left: `${piece.left}%`,
              top: '-20px',
              width: `${w}px`,
              height: `${h}px`,
              backgroundColor: piece.color,
              borderRadius,
              animationDelay: `${piece.animationDelay}s`,
              animationDuration: `${2.5 + Math.random() * 1.5}s`,
              transform: `rotate(${piece.rotation}deg)`,
              ['--drift' as string]: `${piece.drift}px`,
            }}
          />
        );
      })}
    </div>
  );
}
