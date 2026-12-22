import { useEffect, useRef, useState } from 'react';

interface Particle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
  bronze: boolean;
}

export function AmbientBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        setScrollY(Math.min(window.scrollY, 900));
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let particles: Particle[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = width < 768 ? 16 : 36;
      particles = Array.from({ length: count }, (_, idx) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.7 + Math.random() * 1.45,
        vx: (Math.random() - 0.5) * 0.14,
        vy: -0.07 - Math.random() * 0.14,
        alpha: 0.2 + Math.random() * 0.38,
        phase: Math.random() * Math.PI * 2,
        bronze: idx % 3 === 0,
      }));
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    let t = 0;
    const draw = () => {
      if (document.hidden) {
        rafId = window.requestAnimationFrame(draw);
        return;
      }
      t += 0.011;
      ctx.clearRect(0, 0, width, height);
      const isDark = document.documentElement.classList.contains('dark');

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -12) {
          p.y = height + 12;
          p.x = Math.random() * width;
        }
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;

        const twinkle = 0.6 + 0.4 * Math.sin(t + p.phase);
        const rgb = isDark
          ? p.bronze
            ? '181, 126, 72'
            : '236, 206, 146'
          : p.bronze
          ? '126, 78, 36'
          : '148, 102, 42';

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${(p.alpha * twinkle * (isDark ? 1 : 0.42)).toFixed(3)})`;
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      {/* Primary Champagne Gold Overhead Glow */}
      <div
        className="absolute -top-48 left-1/2 w-[960px] h-[540px] rounded-full opacity-55 dark:opacity-100 animate-ambient-drift"
        style={{
          background:
            'radial-gradient(ellipse at center, var(--zuko-glow) 0%, transparent 66%)',
          transform: `translate3d(-50%, ${scrollY * 0.08}px, 0)`,
        }}
      />

      {/* Secondary Subtle Bronze Atmospheric Side Glow */}
      <div
        className="hidden sm:block absolute top-[32%] -right-48 w-[560px] h-[560px] rounded-full opacity-35 dark:opacity-75"
        style={{
          background:
            'radial-gradient(circle, var(--zuko-bronze-glow) 0%, transparent 68%)',
          transform: `translate3d(0, ${-scrollY * 0.06}px, 0)`,
        }}
      />

      {/* Subtle Counter-Balance Lower-Left Bronze Haze */}
      <div
        className="hidden md:block absolute bottom-[-16%] -left-40 w-[520px] h-[520px] rounded-full opacity-20 dark:opacity-45"
        style={{
          background:
            'radial-gradient(circle, var(--zuko-bronze-glow) 0%, transparent 70%)',
        }}
      />

      {/* 3D Perspective Orbital Ring */}
      <div
        className="hidden md:flex items-center justify-center absolute -top-24 left-1/2 w-[740px] h-[740px] perspective-1000 opacity-30 dark:opacity-45"
        style={{
          transform: `translate3d(-50%, ${scrollY * 0.14}px, 0)`,
        }}
      >
        <div className="w-full h-full rounded-full border border-[#D7B472]/18 animate-zuko-orbit-reverse" />
      </div>

      {/* Subtle Precision Dot Grid */}
      <div
        className="absolute inset-0 opacity-[0.025] dark:opacity-[0.036]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
          backgroundSize: '34px 34px',
        }}
      />

      {/* Lightweight Canvas Floating Champagne & Bronze Particles */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
