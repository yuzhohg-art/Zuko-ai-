import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Check, Copy, RotateCcw, Send } from 'lucide-react';
import { askCoachApi } from '../lib/api';
import { getCopy } from '../lib/i18n';
import { playCopySound, playReplySuccessSound } from '../lib/soundFeedback';
import { ZukoMark3D } from './ZukoMark3D';
import { ZukoThinking } from './ZukoThinking';
import type {
  ChatLanguage,
  CoachMessage,
  CommunicationStyleProfile,
  ConversationProfile,
  RecipientContext,
  UiLanguage,
} from '../types/zuko';

interface CoachViewProps {
  uiLanguage: UiLanguage;
  styleProfile: CommunicationStyleProfile;
  recipientContext?: RecipientContext;
  activeConversation: ConversationProfile | null;
}

async function copyText(text: string): Promise<boolean> {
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

export function CoachView({
  uiLanguage,
  styleProfile,
  recipientContext,
  activeConversation,
}: CoachViewProps) {
  const t = getCopy(uiLanguage);
  const [language, setLanguage] = useState<ChatLanguage>(styleProfile.preferredLanguage);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setLanguage(styleProfile.preferredLanguage);
  }, [styleProfile.preferredLanguage]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const userMsg: CoachMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      createdAt: Date.now(),
    };
    const nextThread = [...messages, userMsg];
    setMessages(nextThread);
    setInput('');
    setLoading(true);
    setError(null);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await askCoachApi(
        {
          messages: nextThread.map((m) => ({ role: m.role, text: m.text })),
          language,
          styleProfile,
          recipientContext,
          conversationSummary: activeConversation
            ? `Talking about ${activeConversation.personName} (${activeConversation.mode}): ${activeConversation.summary || activeConversation.lastMessagePreview}`
            : undefined,
        },
        controller.signal
      );

      if (controller.signal.aborted) return;

      const zukoMsg: CoachMessage = {
        id: `z-${Date.now()}`,
        role: 'zuko',
        text: response.reply,
        suggestedRewrite: response.suggestedRewrite || undefined,
        boundaryNote: response.boundaryNote || undefined,
        createdAt: Date.now(),
      };
      setMessages((prev) => [...prev, zukoMsg]);
      playReplySuccessSound();
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Could not reach your coach.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const handleCopyRewrite = async (id: string, text: string) => {
    const ok = await copyText(text);
    if (ok) {
      playCopySound();
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    }
  };

  return (
    <div className="max-w-3xl mx-auto flex flex-col h-[calc(100vh-168px)] md:h-[calc(100vh-140px)] min-h-[480px] max-h-[780px] space-y-4 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#141311] dark:text-[#F6F2E9]">
            {uiLanguage === 'so' ? 'La-taliyaha' : 'Coach'}
          </h1>
          <p className="text-sm text-[#5E5A52] dark:text-[#A8A092]">
            {uiLanguage === 'so'
              ? 'Talo daacad ah oo toos ah wadahadalka iyo xiriirka.'
              : 'Direct communication advice and relationship guidance.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.05] border border-black/[0.06] dark:border-[#EBD4A8]/[0.08]">
            {(['en', 'so', 'mixed'] as ChatLanguage[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setLanguage(opt)}
                className={`px-2.5 py-1.5 min-h-[34px] text-xs font-medium rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                  language === opt
                    ? 'zuko-btn-gold'
                    : 'text-[#646058] dark:text-[#A8A092] hover:text-[#141311] dark:hover:text-[#F6F2E9]'
                }`}
              >
                {opt === 'en' ? 'EN' : opt === 'so' ? 'SO' : 'Mix'}
              </button>
            ))}
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              aria-label={uiLanguage === 'so' ? 'Bilow cusub' : 'New chat'}
              className="zuko-glass inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-medium text-[#5E5A52] dark:text-[#A8A092] hover:text-[#141311] dark:hover:text-[#F6F2E9] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{uiLanguage === 'so' ? 'Cusub' : 'New'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Conversation Thread */}
      <div className="zuko-glass flex-1 overflow-y-auto rounded-[22px] p-4 sm:p-6 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-5">
            <ZukoMark3D size="md" float interactive />
            <div className="space-y-1.5">
              <p className="font-display text-lg font-medium text-[#141311] dark:text-[#F6F2E9]">
                {uiLanguage === 'so'
                  ? 'Maxaad rabtaa inaad kala tashato ZUKO?'
                  : 'What situation are you working through?'}
              </p>
              <p className="text-xs sm:text-sm text-[#5E5D58] dark:text-[#A39F97] max-w-md leading-relaxed">
                {activeConversation
                  ? uiLanguage === 'so'
                    ? `Waxaa ku xiran wadahadalka ${activeConversation.personName}.`
                    : `Continuing with context from ${activeConversation.personName}.`
                  : uiLanguage === 'so'
                  ? 'Sharax waxa dhacay ama qor su’aashaada hoose.'
                  : 'Describe what happened, paste a message, or ask how to respond.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col animate-fade-up ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <span className="text-[11px] text-[#86858A] mb-1">
                  {msg.role === 'user' ? (uiLanguage === 'so' ? 'Adiga' : 'You') : 'ZUKO'}
                </span>
                <div
                  className={`max-w-[90%] sm:max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-3 ${
                    msg.role === 'user'
                      ? 'zuko-btn-gold'
                      : 'bg-black/[0.04] dark:bg-[#12121A] border border-black/[0.06] dark:border-[#EBD4A8]/[0.09] text-[#141311] dark:text-[#EFEAE0]'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>

                  {msg.suggestedRewrite && (
                    <div className="pt-2.5 border-t border-black/10 dark:border-[#EBD4A8]/12 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#8F6226] dark:text-[#F4DFB0]">
                          {uiLanguage === 'so' ? 'Fariin diyaar ah' : 'Suggested message'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyRewrite(msg.id, msg.suggestedRewrite!)}
                          className="inline-flex items-center gap-1 text-xs text-[#5E5A52] dark:text-[#B4AB9C] hover:text-[#141311] dark:hover:text-[#F6F2E9] cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#8F6226] dark:text-[#F4DFB0]" />
                              {t.copied}
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              {t.copy}
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-sm font-medium text-[#141417] dark:text-[#F4F3EF]">
                        {msg.suggestedRewrite}
                      </p>
                    </div>
                  )}

                  {msg.boundaryNote && (
                    <p className="pt-2 border-t border-black/10 dark:border-white/10 text-xs text-[#5E5D58] dark:text-[#A4A3AB]">
                      {msg.boundaryNote}
                    </p>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <ZukoThinking
                compact
                label={uiLanguage === 'so' ? 'Waa ka fikirayaa...' : 'Thinking...'}
              />
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 text-xs text-red-600 dark:text-red-400">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="zuko-glass zuko-animated-border rounded-2xl p-1.5 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            uiLanguage === 'so'
              ? 'Weydii ZUKO talo...'
              : 'Ask ZUKO for advice...'
          }
          className="flex-1 min-h-[46px] px-3.5 bg-transparent text-sm text-[#141311] dark:text-[#F6F2E9] placeholder:text-[#868178] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          aria-label="Send message"
          className="zuko-btn-gold inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl text-sm font-semibold disabled:opacity-45 disabled:pointer-events-none shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">{uiLanguage === 'so' ? 'Dir' : 'Send'}</span>
        </button>
      </form>
    </div>
  );
}
