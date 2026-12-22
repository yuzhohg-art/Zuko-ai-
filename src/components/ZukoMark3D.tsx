import { useState } from 'react';

const APP_LOGO_SRC = '/assets/aistudio/file_00000000a918820baf9c486502730f54__1__2abcf82a.png';

interface ZukoMark3DProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  processing?: boolean;
  float?: boolean;
  interactive?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: { box: 'w-8 h-8', radius: 'rounded-lg', imgPad: 'p-0.5', orbit: false },
  sm: { box: 'w-11 h-11', radius: 'rounded-xl', imgPad: 'p-1', orbit: false },
  md: { box: 'w-16 h-16', radius: 'rounded-2xl', imgPad: 'p-1', orbit: true },
  lg: { box: 'w-22 h-22', radius: 'rounded-[24px]', imgPad: 'p-1.5', orbit: true },
  xl: { box: 'w-26 h-26', radius: 'rounded-[28px]', imgPad: 'p-1.5', orbit: true },
};

export function ZukoMark3D({
  size = 'md',
  processing = false,
  float = false,
  interactive = false,
  className = '',
}: ZukoMark3DProps) {
  const s = SIZE_MAP[size];
  const [burstKey, setBurstKey] = useState(0);
  const [spinning, setSpinning] = useState(false);

  const handleTap = () => {
    if (!interactive) return;
    setBurstKey((k) => k + 1);
    setSpinning(true);
    window.setTimeout(() => setSpinning(false), 600);
  };

  const innerContent = (
    <>
      {/* Ambient Champagne & Bronze Radial Halo */}
      {(size === 'md' || size === 'lg' || size === 'xl' || processing) && (
        <div
          className={`absolute -inset-6 rounded-full pointer-events-none transition-opacity duration-500 ${
            processing ? 'opacity-95' : 'opacity-65 group-hover/logo:opacity-95'
          }`}
          style={{
            background:
              'radial-gradient(circle, rgba(215,180,114,0.28) 0%, rgba(157,106,59,0.12) 44%, transparent 72%)',
          }}
        />
      )}

      {/* Tap Pulse Burst Ring */}
      {burstKey > 0 && (
        <div
          key={burstKey}
          className={`absolute -inset-1 ${s.radius} border border-[#F4DFB0]/75 pointer-events-none animate-zuko-tap-burst`}
          style={{
            boxShadow: '0 0 24px rgba(215,180,114,0.55)',
          }}
        />
      )}

      {/* Primary Champagne Orbital Ring */}
      {s.orbit && (
        <div
          className={`absolute -inset-3.5 rounded-full border pointer-events-none ${
            processing
              ? 'animate-zuko-orbit-fast border-[#F4DFB0]/60'
              : 'animate-zuko-orbit border-[#D7B472]/35'
          }`}
        />
      )}

      {/* Secondary Bronze Counter-Orbit Ring */}
      {(processing || size === 'lg' || size === 'xl') && (
        <div
          className={`absolute -inset-6 rounded-full border pointer-events-none ${
            processing
              ? 'animate-zuko-orbit-reverse border-[#9D6A3B]/45 opacity-95'
              : 'animate-zuko-orbit-reverse border-[#9D6A3B]/25 opacity-70'
          }`}
        />
      )}

      {/* Sculpted 3D Beveled Obsidian Medallion Housing the User Logo */}
      <div
        className={`relative ${s.box} ${s.radius} preserve-3d flex items-center justify-center overflow-hidden bg-black ${
          size === 'lg' || size === 'xl' ? 'animate-logo-enter' : ''
        } ${
          spinning
            ? 'animate-zuko-tap-spin'
            : float
            ? 'animate-zuko-medallion'
            : ''
        }`}
        style={{
          boxShadow:
            'inset 0 1px 1px rgba(244,223,176,0.5), inset 0 -2px 5px rgba(0,0,0,0.9), 0 18px 36px -14px rgba(0,0,0,0.85), 0 0 0 1px rgba(215,180,114,0.42)',
        }}
      >
        {/* User's Signature App Logo Asset (Seamless Pure-Black Blend) */}
        <img
          src={APP_LOGO_SRC}
          alt="ZUKO AI"
          draggable={false}
          className={`relative z-10 w-full h-full object-contain ${s.imgPad} select-none`}
        />

        {/* Metallic Champagne Rim Reflection */}
        <div
          className="absolute inset-0 pointer-events-none z-20"
          style={{
            background:
              'linear-gradient(135deg, rgba(244,223,176,0.22) 0%, transparent 38%, transparent 78%, rgba(157,106,59,0.16) 100%)',
          }}
        />

        {/* Subtle Moving Champagne Sheen Sweep */}
        {(processing || size === 'lg' || size === 'xl') && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-20">
            <div
              className="w-1/2 h-full animate-zuko-shimmer"
              style={{
                background:
                  'linear-gradient(90deg, transparent, rgba(244,223,176,0.28), transparent)',
                animationDuration: processing ? '1.6s' : '5.2s',
              }}
            />
          </div>
        )}
      </div>
    </>
  );

  if (interactive) {
    return (
      <button
        type="button"
        onClick={handleTap}
        aria-label="ZUKO AI emblem"
        className={`group/logo relative inline-flex items-center justify-center perspective-1000 select-none active:scale-95 transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7B472] rounded-full ${className}`}
      >
        {innerContent}
      </button>
    );
  }

  return (
    <div
      className={`relative inline-flex items-center justify-center perspective-1000 select-none ${className}`}
      aria-hidden="true"
    >
      {innerContent}
    </div>
  );
}
