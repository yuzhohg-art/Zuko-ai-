import { useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  MessageSquare,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { getCopy } from '../lib/i18n';
import { restyleReplyApi } from '../lib/api';
import { playCopySound, playReplySuccessSound } from '../lib/soundFeedback';
import {
  REPLY_STYLES,
  type AnalysisResponse,
  type ChatLanguage,
  type CommunicationStyleProfile,
  type RecipientContext,
  type ReplyOption,
  type ReplyStyle,
  type UiLanguage,
} from '../types/zuko';

interface ResponseCardsProps {
  result: AnalysisResponse;
  contextText: string;
  language: ChatLanguage;
  uiLanguage: UiLanguage;
  styleProfile: CommunicationStyleProfile;
  recipientContext?: RecipientContext;
  onUpdateResult: (next: AnalysisResponse) => void;
  onRegenerateAll: () => void;
  regeneratingAll: boolean;
  onToneFeedback: (tone: ReplyStyle, liked: boolean, messagePreview?: string) => void;
  onSaveIndividualReply?: (option: ReplyOption) => Promise<void>;
  onSaveToHistory?: () => void;
  saved?: boolean;
  saving?: boolean;
  onContinueWithReply?: (replyText: string) => void;
}

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

interface SingleReplyCardProps {
  option: ReplyOption;
  isBest?: boolean;
  revealDelayMs?: number;
  contextText: string;
  language: ChatLanguage;
  uiLanguage: UiLanguage;
  styleProfile: CommunicationStyleProfile;
  recipientContext?: RecipientContext;
  onReplace: (next: ReplyOption) => void;
  onToneFeedback: (tone: ReplyStyle, liked: boolean, messagePreview?: string) => void;
  onSaveIndividualReply?: (option: ReplyOption) => Promise<void>;
  onContinueWithReply?: (text: string) => void;
}

function SingleReplyCard({
  option,
  isBest = false,
  revealDelayMs = 0,
  contextText,
  language,
  uiLanguage,
  styleProfile,
  recipientContext,
  onReplace,
  onToneFeedback,
  onSaveIndividualReply,
  onContinueWithReply,
}: SingleReplyCardProps) {
  const t = getCopy(uiLanguage);
  const [copied, setCopied] = useState(false);
  const [savedReply, setSavedReply] = useState(false);
  const [savingReply, setSavingReply] = useState(false);
  const [showWhy, setShowWhy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null);
  const [cardError, setCardError] = useState<string | null>(null);

  const styleMeta = REPLY_STYLES.find((s) => s.id === option.style);

  const handleCopy = async () => {
    const ok = await copyTextSafely(option.message);
    if (ok) {
      playCopySound();
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleBookmark = async () => {
    if (!onSaveIndividualReply || savingReply || savedReply) return;
    setSavingReply(true);
    try {
      await onSaveIndividualReply(option);
      setSavedReply(true);
    } catch (err) {
      setCardError(err instanceof Error ? err.message : 'Could not save response.');
    } finally {
      setSavingReply(false);
    }
  };

  const handleRestyle = async (targetStyle: ReplyStyle, freshSeed = false) => {
    setBusy(true);
    setCardError(null);
    setSavedReply(false);
    try {
      const updated = await restyleReplyApi({
        originalMessage: option.message,
        conversationContext: contextText,
        targetStyle,
        language,
        styleProfile,
        recipientContext,
        regenerateSeed: freshSeed ? Math.floor(Math.random() * 999999) : undefined,
      });
      onReplace({
        ...option,
        style: targetStyle,
        message: updated.message,
        whyItWorks: updated.whyItWorks,
      });
      playReplySuccessSound();
    } catch (err) {
      setCardError(err instanceof Error ? err.message : 'Could not update tone.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <article
      style={{ animationDelay: `${revealDelayMs}ms` }}
      className={`relative overflow-hidden rounded-[22px] p-4 sm:p-5 transition-all animate-fade-up zuko-glass ${
        isBest
          ? 'zuko-animated-border is-active ring-1 ring-[#D7B472]/20 shadow-[0_24px_54px_-28px_rgba(215,180,114,0.38)]'
          : 'hover:border-[#D7B472]/35'
      }`}
    >
      {/* Subtle Top Metallic Edge Glint on Best Reply */}
      {isBest && (
        <div
          className="pointer-events-none absolute top-0 left-6 right-6 h-[1.5px]"
          style={{
            background:
              'linear-gradient(90deg, transparent, #9D6A3B, #F4DFB0, #9D6A3B, transparent)',
          }}
          aria-hidden="true"
        />
      )}

      {/* Brief Copy-Success Light Flash */}
      {copied && (
        <div
          className="pointer-events-none absolute inset-0 rounded-[22px] border border-[#D7B472]/70 bg-[#D7B472]/8 animate-copy-flash"
          aria-hidden="true"
        />
      )}
      {/* Top Meta Row */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-xs text-[#646058] dark:text-[#A8A092]">
          {isBest && (
            <>
              <span className="font-semibold text-[#8F6226] dark:text-[#F4DFB0]">
                {t.bestReply}
              </span>
              <span aria-hidden="true"> · </span>
            </>
          )}
          <span className="font-medium text-[#141311] dark:text-[#ECE5D7]">
            {uiLanguage === 'so' ? styleMeta?.labelSo || option.style : styleMeta?.label || option.style}
          </span>
        </span>

        <div className="flex items-center gap-0.5">
          {onSaveIndividualReply && (
            <button
              type="button"
              onClick={() => void handleBookmark()}
              disabled={savingReply}
              aria-label={savedReply ? 'Response saved' : 'Save response'}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                savedReply
                  ? 'text-[#9A6630] dark:text-[#C9965A]'
                  : 'text-[#86858A] hover:text-[#141417] dark:hover:text-[#F4F3EF]'
              }`}
            >
              {savedReply ? (
                <BookmarkCheck className="w-3.5 h-3.5" />
              ) : (
                <Bookmark className="w-3.5 h-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setFeedback('up');
              onToneFeedback(option.style, true, option.message);
            }}
            aria-label="Helpful"
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              feedback === 'up'
                ? 'text-[#9A6630] dark:text-[#C9965A]'
                : 'text-[#86858A] hover:text-[#141417] dark:hover:text-[#F4F3EF]'
            }`}
          >
            <ThumbsUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setFeedback('down');
              onToneFeedback(option.style, false, option.message);
            }}
            aria-label="Not helpful"
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              feedback === 'down'
                ? 'text-red-600 dark:text-red-400'
                : 'text-[#86858A] hover:text-[#141417] dark:hover:text-[#F4F3EF]'
            }`}
          >
            <ThumbsDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Visually Isolated Copy-Ready Message */}
      <div className="rounded-xl bg-black/[0.04] dark:bg-[#08080C]/90 border border-black/[0.05] dark:border-[#EBD4A8]/[0.07] px-4 py-3.5">
        <p
          className={`text-[15px] sm:text-base leading-relaxed text-[#141311] dark:text-[#F6F2E9] select-text transition-opacity ${
            busy ? 'opacity-45' : 'opacity-100'
          }`}
        >
          {option.message}
        </p>
      </div>

      {cardError && (
        <p className="text-xs text-red-600 dark:text-red-400 mt-2">{cardError}</p>
      )}

      {/* Action Bar */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold active:scale-[0.95] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              copied
                ? 'zuko-btn-gold animate-pop-in'
                : 'bg-[#141311] dark:bg-[#F6F2E9] text-white dark:text-[#080708] hover:opacity-90'
            }`}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? t.copied : t.copy}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRestyle(option.style, true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-medium text-[#141417] dark:text-[#E8E7E3] bg-[#F2F2EF] dark:bg-[#1A1A22] hover:bg-[#E7E7E2] dark:hover:bg-[#23232D] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            {t.regenerate}
          </button>

          <label className="sr-only" htmlFor={`tone-${option.id}`}>
            Change tone
          </label>
          <select
            id={`tone-${option.id}`}
            disabled={busy}
            value={option.style}
            onChange={(e) => void handleRestyle(e.target.value as ReplyStyle)}
            className="px-2.5 py-2 min-h-[40px] rounded-xl text-xs font-medium text-[#141417] dark:text-[#E8E7E3] bg-[#F2F2EF] dark:bg-[#1A1A22] focus:outline-none focus:ring-2 focus:ring-[#C9965A] cursor-pointer"
          >
            {REPLY_STYLES.map((s) => (
              <option key={s.id} value={s.id} className="bg-white dark:bg-[#15151C]">
                {uiLanguage === 'so' ? s.labelSo : s.label}
              </option>
            ))}
          </select>

          {onContinueWithReply && (
            <button
              type="button"
              onClick={() => onContinueWithReply(option.message)}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-medium text-[#5E5D58] dark:text-[#A4A3AB] hover:text-[#141417] dark:hover:text-[#F4F3EF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              {uiLanguage === 'so' ? 'Sii wad' : 'Use in chat'}
            </button>
          )}
        </div>

        {(option.whyItWorks || option.followUp) && (
          <button
            type="button"
            onClick={() => setShowWhy((v) => !v)}
            className="inline-flex items-center gap-1 py-1.5 text-xs text-[#64636A] dark:text-[#9A99A1] hover:text-[#141417] dark:hover:text-[#F4F3EF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.whyItWorks}
            {showWhy ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {/* Explanation separated via progressive disclosure */}
      {showWhy && (option.whyItWorks || option.followUp) && (
        <div className="mt-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.06] text-xs text-[#5E5D58] dark:text-[#A4A3AB] leading-relaxed space-y-1">
          {option.whyItWorks && <p>{option.whyItWorks}</p>}
          {option.followUp && (
            <p className="text-[#141417] dark:text-[#E8E7E3]">
              <span className="font-medium text-[#9A6630] dark:text-[#C9965A]">
                {uiLanguage === 'so' ? 'Su’aal ku xigta:' : 'Follow-up:'}{' '}
              </span>
              {option.followUp}
            </p>
          )}
        </div>
      )}
    </article>
  );
}

export function ResponseCards({
  result,
  contextText,
  language,
  uiLanguage,
  styleProfile,
  recipientContext,
  onUpdateResult,
  onRegenerateAll,
  regeneratingAll,
  onToneFeedback,
  onSaveIndividualReply,
  onSaveToHistory,
  saved = false,
  saving = false,
  onContinueWithReply,
}: ResponseCardsProps) {
  const t = getCopy(uiLanguage);
  const [showTranscript, setShowTranscript] = useState(false);

  if (!result.isClear) {
    return (
      <div className="rounded-2xl bg-amber-50/75 dark:bg-[#1C1811] border border-amber-400/50 dark:border-amber-600/40 p-5 flex items-start gap-3 animate-fade-up">
        <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h3 className="font-display text-sm font-semibold text-[#141417] dark:text-[#F4F3EF]">
            {uiLanguage === 'so' ? 'Faahfaahin dheeraad ah ayaa loo baahan yahay' : 'Need a bit more context'}
          </h3>
          <p className="text-sm text-[#4B4741] dark:text-[#D2CCC3] leading-relaxed">
            {result.clarificationNeeded || result.conversationUnderstanding}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-base sm:text-lg font-semibold text-[#141417] dark:text-[#F4F3EF]">
          {t.understanding}
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={regeneratingAll}
            onClick={onRegenerateAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl text-xs font-medium text-[#141417] dark:text-[#E8E7E3] bg-[#EFEFEB] dark:bg-[#1A1A22] hover:bg-[#E5E5DF] dark:hover:bg-[#23232D] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${regeneratingAll ? 'animate-spin' : ''}`} />
            {uiLanguage === 'so' ? 'Cusboonaysii' : 'Refresh all'}
          </button>
          {onSaveToHistory && (
            <button
              type="button"
              disabled={saving || saved}
              onClick={onSaveToHistory}
              className="zuko-btn-gold inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold disabled:opacity-65 disabled:pointer-events-none transition-opacity cursor-pointer"
            >
              {saved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
              {saved ? t.saved : saving ? '...' : t.saveToHistory}
            </button>
          )}
        </div>
      </div>

      {/* 1. Conversation Understanding */}
      <section className="zuko-glass rounded-[22px] p-5 space-y-3.5">
        <p className="text-sm sm:text-[15px] leading-relaxed text-[#141311] dark:text-[#EFEAE0]">
          {result.conversationUnderstanding}
        </p>

        {(result.emotionalContext || result.honestAdvice || result.responsibilityNote) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-black/[0.06] dark:border-white/[0.06] text-xs sm:text-sm">
            {result.emotionalContext && (
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-[#64636A] dark:text-[#9A99A1]">
                  {uiLanguage === 'so' ? 'Xaaladda dareenka' : 'Tone & emotion'}
                </p>
                <p className="text-[#141417] dark:text-[#DDDCD7] leading-relaxed">
                  {result.emotionalContext}
                </p>
              </div>
            )}
            {result.honestAdvice && (
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-[#9A6630] dark:text-[#C9965A]">
                  {t.honestAdvice}
                </p>
                <p className="text-[#141417] dark:text-[#DDDCD7] leading-relaxed">
                  {result.honestAdvice}
                </p>
              </div>
            )}
            {result.responsibilityNote && (
              <div className="md:col-span-2 space-y-0.5">
                <p className="text-xs font-medium text-[#64636A] dark:text-[#9A99A1]">
                  {uiLanguage === 'so' ? 'Aragti dheelli-tiran' : 'Balanced perspective'}
                </p>
                <p className="text-[#141417] dark:text-[#DDDCD7] leading-relaxed">
                  {result.responsibilityNote}
                </p>
              </div>
            )}
          </div>
        )}

        {result.signals && result.signals.length > 0 && (
          <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.06] space-y-2">
            <p className="text-xs font-medium text-[#64636A] dark:text-[#9A99A1]">
              {t.signalsTitle}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {result.signals.map((sig, i) => (
                <div key={`${sig.label}-${i}`} className="space-y-0.5">
                  <p className="text-[#64636A] dark:text-[#9A99A1]">
                    <span className="font-semibold text-[#141417] dark:text-[#F4F3EF]">
                      {sig.label}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>{sig.likelihood}</span>
                  </p>
                  <p className="text-[#5E5D58] dark:text-[#B4B3BA] leading-relaxed">
                    {sig.evidence}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {result.extractedTranscript && result.extractedTranscript.length > 0 && (
          <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.06]">
            <button
              type="button"
              onClick={() => setShowTranscript((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64636A] dark:text-[#9A99A1] hover:text-[#141417] dark:hover:text-[#F4F3EF] cursor-pointer"
            >
              <span>
                {t.transcriptTitle} · {result.extractedTranscript.length} messages
              </span>
              {showTranscript ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            {showTranscript && (
              <div className="mt-3 space-y-2 max-h-64 overflow-y-auto">
                {result.extractedTranscript.map((m, i) => (
                  <div
                    key={`${m.speaker}-${i}`}
                    className={`flex flex-col ${m.speaker === 'you' ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-[11px] text-[#86858A] mb-0.5">
                      {m.speaker === 'you'
                        ? uiLanguage === 'so'
                          ? 'Adiga'
                          : 'You'
                        : m.speaker === 'them'
                        ? uiLanguage === 'so'
                          ? recipientContext?.gender === 'boy'
                            ? 'Isaga'
                            : 'Iyada'
                          : 'Them'
                        : 'Speaker'}
                      {m.timestamp ? ` · ${m.timestamp}` : ''}
                    </span>
                    <div
                      className={`max-w-[85%] px-3 py-1.5 rounded-xl text-xs sm:text-sm ${
                        m.speaker === 'you'
                          ? 'bg-[#9A6630]/12 dark:bg-[#C9965A]/15 text-[#141417] dark:text-[#F4F3EF]'
                          : 'bg-[#F2F2EF] dark:bg-[#1A1A22] text-[#141417] dark:text-[#E8E7E3]'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. Best Reply */}
      {result.bestReply && (
        <SingleReplyCard
          option={result.bestReply}
          isBest
          revealDelayMs={60}
          contextText={contextText}
          language={language}
          uiLanguage={uiLanguage}
          styleProfile={styleProfile}
          recipientContext={recipientContext}
          onReplace={(next) => onUpdateResult({ ...result, bestReply: next })}
          onToneFeedback={onToneFeedback}
          onSaveIndividualReply={onSaveIndividualReply}
          onContinueWithReply={onContinueWithReply}
        />
      )}

      {/* 3. Alternative Replies */}
      {result.alternatives && result.alternatives.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display text-sm font-semibold text-[#5E5A52] dark:text-[#A8A092]">
            {t.alternatives}
          </h3>
          <div className="space-y-3">
            {result.alternatives.map((alt, idx) => (
              <SingleReplyCard
                key={alt.id || `alt-${idx}`}
                option={alt}
                revealDelayMs={130 + idx * 65}
                contextText={contextText}
                language={language}
                uiLanguage={uiLanguage}
                styleProfile={styleProfile}
                recipientContext={recipientContext}
                onReplace={(next) => {
                  const updated = [...result.alternatives];
                  updated[idx] = next;
                  onUpdateResult({ ...result, alternatives: updated });
                }}
                onToneFeedback={onToneFeedback}
                onSaveIndividualReply={onSaveIndividualReply}
                onContinueWithReply={onContinueWithReply}
              />
            ))}
          </div>
        </section>
      )}

      {/* 4. Suggested Next Message */}
      {(result.nextStep || result.followUpQuestion) && (
        <section className="zuko-glass rounded-[22px] p-5 space-y-2.5 animate-fade-up" style={{ animationDelay: '220ms' }}>
          <p className="text-xs font-medium text-[#8F6226] dark:text-[#F4DFB0]">
            {t.nextStep}
          </p>
          {result.nextStep && (
            <p className="text-sm text-[#141311] dark:text-[#EFEAE0] leading-relaxed">
              {result.nextStep}
            </p>
          )}
          {result.followUpQuestion && (
            <p className="text-xs sm:text-sm text-[#5E5A52] dark:text-[#B4AB9C] leading-relaxed pt-1">
              {result.followUpQuestion}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
