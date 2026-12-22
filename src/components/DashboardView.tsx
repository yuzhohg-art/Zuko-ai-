import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent, type MouseEvent } from 'react';
import {
  ArrowRight,
  Compass,
  History,
  Loader2,
  Paperclip,
  ScanLine,
  Sparkles,
  X,
} from 'lucide-react';
import { compressImageFile } from '../lib/api';
import { getCopy } from '../lib/i18n';
import { ZukoMark3D } from './ZukoMark3D';
import { TiltCard } from './TiltCard';
import { ScrollReveal } from './ScrollReveal';
import {
  REPLY_STYLES,
  type AppView,
  type ChatLanguage,
  type ReplyStyle,
  type UiLanguage,
  type UploadedScreenshot,
} from '../types/zuko';

interface DashboardViewProps {
  uiLanguage: UiLanguage;
  defaultLanguage: ChatLanguage;
  onNavigate: (view: AppView) => void;
  onQuickGenerate: (payload: {
    text: string;
    style: ReplyStyle;
    language: ChatLanguage;
    screenshots: UploadedScreenshot[];
  }) => void;
}

function FeatureArtwork({ kind }: { kind: 'new-girl' | 'screenshot' | 'coach' | 'history' }) {
  if (kind === 'new-girl') {
    return (
      <div className="relative w-14 h-14 flex items-center justify-center shrink-0" aria-hidden="true">
        <div
          className="absolute inset-0 rounded-2xl rotate-[-8deg] border border-[#D7B472]/28 transition-transform duration-300 group-hover:rotate-[-12deg]"
          style={{
            background: 'linear-gradient(145deg, rgba(215,180,114,0.18), rgba(157,106,59,0.04))',
          }}
        />
        <div
          className="absolute inset-1 rounded-xl rotate-[5deg] bg-white/80 dark:bg-[#101016]/95 border border-[#D7B472]/42 flex items-center justify-center animate-zuko-float-soft transition-transform duration-300 group-hover:scale-105"
          style={{ boxShadow: '0 12px 26px -10px rgba(215,180,114,0.45)' }}
        >
          <Sparkles className="w-5 h-5 text-[#8F6226] dark:text-[#F4DFB0]" />
        </div>
      </div>
    );
  }
  if (kind === 'screenshot') {
    return (
      <div
        className="relative w-14 h-14 flex items-center justify-center shrink-0 overflow-hidden rounded-2xl border border-[#D7B472]/35 bg-white/80 dark:bg-[#0D0D13]/95 transition-transform duration-300 group-hover:scale-105"
        aria-hidden="true"
        style={{ boxShadow: 'inset 0 1px 0 rgba(244,223,176,0.22)' }}
      >
        <div
          className="absolute inset-x-1 h-[2px] animate-zuko-scanline"
          style={{
            background: 'linear-gradient(90deg, transparent, #F4DFB0, transparent)',
            boxShadow: '0 0 12px rgba(244,223,176,0.85)',
          }}
        />
        <ScanLine className="relative z-10 w-5 h-5 text-[#8F6226] dark:text-[#F4DFB0]" />
      </div>
    );
  }
  if (kind === 'coach') {
    return (
      <div className="relative w-14 h-14 flex items-center justify-center shrink-0 perspective-1000" aria-hidden="true">
        <div
          className="absolute inset-0.5 rounded-full border border-[#D7B472]/38 animate-zuko-orbit"
          style={{ animationDuration: '12s' }}
        />
        <div
          className="absolute inset-2 rounded-full border border-[#9D6A3B]/32 animate-zuko-orbit-reverse"
          style={{ animationDuration: '16s' }}
        />
        <div className="w-10 h-10 rounded-full bg-white/85 dark:bg-[#101017]/95 border border-[#D7B472]/40 flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
          <Compass className="w-5 h-5 text-[#8F6226] dark:text-[#F4DFB0]" />
        </div>
      </div>
    );
  }
  return (
    <div className="relative w-14 h-14 flex items-center justify-center shrink-0" aria-hidden="true">
      <div className="absolute right-0.5 top-0.5 w-10 h-11 rounded-xl border border-[#9D6A3B]/28 bg-[#9D6A3B]/8 rotate-[6deg] transition-transform duration-300 group-hover:rotate-[10deg]" />
      <div
        className="relative w-11 h-11 rounded-xl bg-white/85 dark:bg-[#101017]/95 border border-[#D7B472]/38 flex items-center justify-center animate-zuko-float-soft"
        style={{ animationDelay: '0.5s' }}
      >
        <History className="w-5 h-5 text-[#8F6226] dark:text-[#F4DFB0]" />
      </div>
    </div>
  );
}

export function DashboardView({
  uiLanguage,
  defaultLanguage,
  onNavigate,
  onQuickGenerate,
}: DashboardViewProps) {
  const t = getCopy(uiLanguage);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [quickText, setQuickText] = useState('');
  const [quickStyle, setQuickStyle] = useState<ReplyStyle>('natural');
  const [quickLang, setQuickLang] = useState<ChatLanguage>(defaultLanguage);
  const [expanded, setExpanded] = useState(false);
  const [focused, setFocused] = useState(false);
  const [screenshots, setScreenshots] = useState<UploadedScreenshot[]>([]);
  const [processingShots, setProcessingShots] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [heroTilt, setHeroTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    setQuickLang(defaultLanguage);
  }, [defaultLanguage]);

  const showControls = expanded || quickText.length > 0 || screenshots.length > 0;
  const isTyping = quickText.trim().length > 0;

  const handleHeroPointer = (e: MouseEvent<HTMLElement>) => {
    if (window.matchMedia('(hover: none), (prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setHeroTilt({ x: nx * 10, y: ny * 8 });
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    setExpanded(true);
    const remaining = 5 - screenshots.length;
    if (remaining <= 0) {
      setUploadError(uiLanguage === 'so' ? 'Ugu badnaan 5 sawir.' : 'Up to 5 screenshots max.');
      return;
    }
    setProcessingShots(true);
    try {
      const additions: UploadedScreenshot[] = [];
      for (const file of Array.from(fileList).slice(0, remaining)) {
        const compressed = await compressImageFile(file);
        additions.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          mimeType: compressed.mimeType,
          base64Data: compressed.base64Data,
          previewUrl: compressed.previewUrl,
          sizeBytes: compressed.sizeBytes,
        });
      }
      setScreenshots((prev) => [...prev, ...additions]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not read image.');
    } finally {
      setProcessingShots(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleDrop = (e: DragEvent<HTMLFormElement>) => {
    e.preventDefault();
    setDragging(false);
    void handleFiles(e.dataTransfer.files);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!quickText.trim() && screenshots.length === 0) return;
    onQuickGenerate({
      text: quickText.trim(),
      style: quickStyle,
      language: quickLang,
      screenshots,
    });
    setQuickText('');
    setScreenshots([]);
    setExpanded(false);
  };

  const headlineWords =
    uiLanguage === 'so'
      ? [
          { text: 'Mar', gold: false },
          { text: 'Walba', gold: false },
          { text: 'Ogow', gold: false },
          { text: 'Waxaad', gold: true },
          { text: 'Dhahdo', gold: true },
        ]
      : [
          { text: 'Always', gold: false },
          { text: 'Know', gold: false },
          { text: 'What', gold: true },
          { text: 'to', gold: true },
          { text: 'Say', gold: true },
        ];

  const features: Array<{
    view: AppView;
    kind: 'new-girl' | 'screenshot' | 'coach' | 'history';
    title: string;
    description: string;
    accentBg: string;
  }> = [
    {
      view: 'new-girl',
      kind: 'new-girl',
      title: uiLanguage === 'so' ? 'Gabadh Cusub' : 'New Girl',
      description:
        uiLanguage === 'so'
          ? 'Bilow wadahadal, si dabiici ah u shukaanso, oo sii wad sheekada.'
          : 'Start naturally, flirt cleanly, and keep conversations flowing.',
      accentBg: 'from-[#D7B472]/12 via-transparent to-transparent',
    },
    {
      view: 'screenshot',
      kind: 'screenshot',
      title: uiLanguage === 'so' ? 'Sawirrada' : 'Screenshots',
      description:
        uiLanguage === 'so'
          ? 'Soo geli sawirro chat ah oo hel jawaabo ku habboon xaaladda.'
          : 'Upload chat screenshots for instant context-aware replies.',
      accentBg: 'from-[#9D6A3B]/14 via-transparent to-transparent',
    },
    {
      view: 'coach',
      kind: 'coach',
      title: uiLanguage === 'so' ? 'La-taliyaha' : 'Coach',
      description:
        uiLanguage === 'so'
          ? 'Hel talo daacad ah iyo hagitaan ku saabsan wadahadalkaaga.'
          : 'Direct communication advice and relationship guidance.',
      accentBg: 'from-[#C89D5A]/12 via-transparent to-transparent',
    },
    {
      view: 'history',
      kind: 'history',
      title: uiLanguage === 'so' ? 'Taariikhda' : 'History',
      description:
        uiLanguage === 'so'
          ? 'Dib ugu noqo wadahadalladii hore iyo jawaabihii aad keydisay.'
          : 'Return to saved conversations and bookmarked replies.',
      accentBg: 'from-[#B58145]/12 via-transparent to-transparent',
    },
  ];

  return (
    <div className="max-w-3xl mx-auto pt-4 sm:pt-8 pb-8 space-y-11 sm:space-y-12">
      {/* Cinematic Hero with Interactive 3D Logo & Pointer-Reactive Astrolabe */}
      <section
        onMouseMove={handleHeroPointer}
        onMouseLeave={() => setHeroTilt({ x: 0, y: 0 })}
        className="relative text-center space-y-6 px-2"
      >
        {/* Subtle 3D Astrolabe Orbit behind the Logo */}
        <div className="relative flex items-center justify-center pt-2 pb-2">
          <div
            className="hidden sm:block pointer-events-none absolute w-56 h-56 perspective-1000 transition-transform duration-500 ease-out"
            style={{
              transform: `translate3d(${heroTilt.x}px, ${heroTilt.y}px, 0)`,
            }}
            aria-hidden="true"
          >
            <div className="absolute inset-0 rounded-full border border-[#D7B472]/15 animate-zuko-orbit-reverse" />
            <div
              className="absolute inset-7 rounded-full border border-[#9D6A3B]/20 animate-zuko-orbit"
              style={{ animationDuration: '19s' }}
            />
          </div>

          <ZukoMark3D size="lg" float interactive />
        </div>

        <div className="space-y-3.5 perspective-1000">
          <h1 className="font-display text-[38px] sm:text-5xl md:text-[56px] font-semibold tracking-tight text-balance leading-[1.06] text-[#141311] dark:text-[#F6F2E9]">
            {headlineWords.map((word, idx) => (
              <span
                key={`${word.text}-${idx}`}
                className={`animate-stagger-word mr-[0.26em] last:mr-0 ${
                  word.gold ? 'zuko-gold-text' : ''
                }`}
                style={{ animationDelay: `${80 + idx * 65}ms` }}
              >
                {word.text}
              </span>
            ))}
          </h1>
          <p
            className="text-sm sm:text-base text-[#5E5A52] dark:text-[#A8A092] max-w-xl mx-auto leading-relaxed animate-fade-up"
            style={{ animationDelay: '340ms' }}
          >
            {t.heroSub}
          </p>
        </div>
      </section>

      {/* Advanced Floating Glass AI Composer with Animated Focus Border */}
      <section className="animate-fade-up" style={{ animationDelay: '220ms' }}>
        <form
          onSubmit={handleSubmit}
          onFocus={() => {
            setExpanded(true);
            setFocused(true);
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setFocused(false);
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
            setExpanded(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`zuko-glass zuko-animated-border relative rounded-[26px] p-4 sm:p-6 transition-all duration-300 ${
            focused || dragging || isTyping ? 'is-active' : ''
          } ${
            dragging
              ? 'ring-2 ring-[#D7B472]/40'
              : showControls
              ? 'shadow-[0_30px_68px_-28px_rgba(0,0,0,0.82),0_0_48px_-24px_rgba(215,180,114,0.3)]'
              : ''
          }`}
        >
          {/* Active Typing Subtle Champagne Light Bar */}
          <div
            className={`pointer-events-none absolute top-0 left-8 right-8 h-[1.5px] transition-opacity duration-300 ${
              isTyping ? 'opacity-100 animate-typing-pulse' : focused ? 'opacity-70' : 'opacity-35'
            }`}
            style={{
              background:
                'linear-gradient(90deg, transparent, #9D6A3B, #F4DFB0, #9D6A3B, transparent)',
            }}
            aria-hidden="true"
          />

          <textarea
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            rows={showControls ? 4 : 2}
            maxLength={4000}
            placeholder={t.quickPlaceholder}
            aria-label="Message or situation"
            className="w-full bg-transparent text-[15px] sm:text-base text-[#141311] dark:text-[#F6F2E9] placeholder:text-[#868178] focus:outline-none resize-none leading-relaxed transition-all duration-200"
          />

          {screenshots.length > 0 && (
            <div className="flex flex-wrap items-center gap-2.5 pt-3">
              {screenshots.map((shot) => (
                <div
                  key={shot.id}
                  className="relative w-14 h-16 rounded-xl overflow-hidden border border-[#D7B472]/40 bg-black animate-pop-in"
                >
                  <img
                    src={shot.previewUrl}
                    alt={shot.name}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setScreenshots((prev) => prev.filter((item) => item.id !== shot.id))
                    }
                    aria-label={`Remove ${shot.name}`}
                    className="absolute top-0.5 right-0.5 w-6 h-6 rounded-md bg-black/80 text-white flex items-center justify-center hover:bg-black cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {uploadError && <p className="text-xs text-red-500 pt-2">{uploadError}</p>}

          <div className="mt-4 pt-3.5 border-t border-black/[0.07] dark:border-[#EBD4A8]/[0.09] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                onChange={(e: ChangeEvent<HTMLInputElement>) => void handleFiles(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                disabled={processingShots}
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] rounded-xl text-xs font-medium text-[#141311] dark:text-[#ECE5D7] bg-black/[0.05] dark:bg-white/[0.06] hover:bg-black/[0.09] dark:hover:bg-[#D7B472]/[0.12] border border-transparent hover:border-[#D7B472]/30 active:scale-[0.97] transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                {processingShots ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#8F6226] dark:text-[#D7B472]" />
                ) : (
                  <Paperclip className="w-4 h-4 text-[#8F6226] dark:text-[#D7B472]" />
                )}
                <span>{uiLanguage === 'so' ? 'Sawir' : 'Attach'}</span>
              </button>

              {showControls && (
                <div className="flex items-center gap-2 animate-fade-up">
                  <label htmlFor="home-style" className="sr-only">
                    Response style
                  </label>
                  <select
                    id="home-style"
                    value={quickStyle}
                    onChange={(e) => setQuickStyle(e.target.value as ReplyStyle)}
                    className="px-3 py-2 min-h-[42px] rounded-xl text-xs font-medium bg-black/[0.05] dark:bg-white/[0.06] text-[#141311] dark:text-[#F6F2E9] border border-transparent hover:border-[#D7B472]/35 focus:outline-none focus:ring-2 focus:ring-[#D7B472] cursor-pointer"
                  >
                    {REPLY_STYLES.map((s) => (
                      <option key={s.id} value={s.id} className="bg-white dark:bg-[#0E0E14]">
                        {uiLanguage === 'so' ? s.labelSo : s.label}
                      </option>
                    ))}
                  </select>

                  <label htmlFor="home-lang" className="sr-only">
                    Language
                  </label>
                  <select
                    id="home-lang"
                    value={quickLang}
                    onChange={(e) => setQuickLang(e.target.value as ChatLanguage)}
                    className="px-3 py-2 min-h-[42px] rounded-xl text-xs font-medium bg-black/[0.05] dark:bg-white/[0.06] text-[#141311] dark:text-[#F6F2E9] border border-transparent hover:border-[#D7B472]/35 focus:outline-none focus:ring-2 focus:ring-[#D7B472] cursor-pointer"
                  >
                    <option value="en" className="bg-white dark:bg-[#0E0E14]">
                      English
                    </option>
                    <option value="so" className="bg-white dark:bg-[#0E0E14]">
                      Somali
                    </option>
                    <option value="mixed" className="bg-white dark:bg-[#0E0E14]">
                      Mix
                    </option>
                  </select>

                  {isTyping && (
                    <span className="hidden md:inline text-[11px] font-mono tabular-nums text-[#8F6226]/80 dark:text-[#D7B472]/75 pl-1">
                      {quickText.length}
                    </span>
                  )}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={(!quickText.trim() && screenshots.length === 0) || processingShots}
              className="zuko-btn-gold inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[46px] w-full sm:w-auto rounded-xl text-sm font-semibold disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{screenshots.length > 0 ? t.analyzeBtn : t.quickAction}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </section>

      {/* 4 Signature Interactive 3D Feature Cards: NEW GIRL, SCREENSHOTS, COACH, HISTORY */}
      <section aria-label="Core workspaces" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {features.map((item, idx) => (
          <ScrollReveal key={item.view} delayMs={idx * 75}>
            <TiltCard
              asButton
              ariaLabel={item.title}
              onClick={() => onNavigate(item.view)}
              className="group zuko-glass zuko-animated-border h-full rounded-[22px] p-5 sm:p-6 overflow-hidden"
            >
              <div
                className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${item.accentBg}`}
                aria-hidden="true"
              />
              <div className="relative z-10 flex items-start gap-4">
                <FeatureArtwork kind={item.kind} />
                <div className="min-w-0 flex-1 space-y-1.5 pt-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-semibold tracking-tight text-[#141311] dark:text-[#F6F2E9]">
                      {item.title}
                    </h2>
                    <ArrowRight className="w-4 h-4 text-[#868178] group-hover:text-[#8F6226] dark:group-hover:text-[#F4DFB0] group-hover:translate-x-1 transition-all shrink-0" />
                  </div>
                  <p className="text-xs sm:text-[13px] text-[#5E5A52] dark:text-[#A8A092] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            </TiltCard>
          </ScrollReveal>
        ))}
      </section>
    </div>
  );
}
