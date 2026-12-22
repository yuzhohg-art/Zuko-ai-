import { ZukoMark3D } from './ZukoMark3D';

interface ZukoThinkingProps {
  label: string;
  compact?: boolean;
}

export function ZukoThinking({ label, compact = false }: ZukoThinkingProps) {
  if (compact) {
    return (
      <div className="inline-flex items-center gap-3 py-1" aria-live="polite">
        <ZukoMark3D size="xs" processing />
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[#5E5A52] dark:text-[#CFC6B4]">
            {label}
          </span>
          <div className="h-[2px] w-28 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full w-1/2 rounded-full animate-zuko-shimmer"
              style={{
                background:
                  'linear-gradient(90deg, transparent, #9D6A3B, #F4DFB0, #D7B472, transparent)',
                animationDuration: '1.5s',
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="zuko-glass zuko-animated-border is-active rounded-[22px] p-7 flex flex-col items-center text-center space-y-5 animate-fade-up"
      aria-live="polite"
    >
      <ZukoMark3D size="md" processing />
      <div className="space-y-2.5 w-full max-w-xs">
        <p className="font-display text-sm font-medium tracking-wide text-[#141311] dark:text-[#F6F2E9]">
          {label}
        </p>
        <div className="h-[2.5px] w-full rounded-full bg-black/[0.08] dark:bg-white/[0.08] overflow-hidden">
          <div
            className="h-full w-2/5 rounded-full animate-zuko-shimmer"
            style={{
              background:
                'linear-gradient(90deg, transparent, #9D6A3B, #D7B472, #F8E8C2, #D7B472, transparent)',
              animationDuration: '1.6s',
            }}
          />
        </div>
      </div>
    </div>
  );
}
