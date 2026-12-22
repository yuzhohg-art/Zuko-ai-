import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  Plus,
  Send,
  SlidersHorizontal,
  UserRound,
} from 'lucide-react';
import {
  analyzeScreenshotsApi,
  generateRepliesApi,
  type PriorTurnInput,
} from '../lib/api';
import { getCopy } from '../lib/i18n';
import { playReplySuccessSound } from '../lib/soundFeedback';
import { ScreenshotUploader } from './ScreenshotUploader';
import { ToneBar } from './ToneBar';
import { ResponseCards } from './ResponseCards';
import { RecipientSelector } from './RecipientSelector';
import { ZukoThinking } from './ZukoThinking';
import {
  RELATIONSHIP_SITUATIONS,
  REPLY_STYLES,
  type AnalysisResponse,
  type ChatLanguage,
  type CommunicationStyleProfile,
  type ConversationProfile,
  type ConversationTurn,
  type MessagingPlatform,
  type NewGirlSubMode,
  type RecipientContext,
  type RelationshipSituation,
  type ReplyOption,
  type ReplyStyle,
  type UiLanguage,
  type UploadedScreenshot,
} from '../types/zuko';

type WorkspaceMode =
  | 'new-girl'
  | 'relationship'
  | 'screenshot'
  | 'smart-reply'
  | 'generator';

interface ConversationWorkspaceProps {
  mode: WorkspaceMode;
  uiLanguage: UiLanguage;
  styleProfile: CommunicationStyleProfile;
  recipientContext: RecipientContext;
  onRecipientContextChange: (next: RecipientContext) => void;
  initialPrompt?: string;
  initialStyle?: ReplyStyle;
  initialLanguage?: ChatLanguage;
  initialScreenshots?: UploadedScreenshot[];
  onConsumeInitial?: () => void;
  activeConversation: ConversationProfile | null;
  activeMessages: ConversationTurn[];
  onStartNewProfile: () => void;
  onBackHome: () => void;
  onSwitchMode?: (mode: WorkspaceMode) => void;
  onSaveResult: (payload: {
    mode: WorkspaceMode;
    userText: string;
    transcriptText: string;
    platform: MessagingPlatform;
    language: ChatLanguage;
    style: ReplyStyle;
    result: AnalysisResponse;
  }) => Promise<void>;
  onSaveIndividualReply: (
    option: ReplyOption,
    language: ChatLanguage,
    contextPreview: string
  ) => Promise<void>;
  onToneFeedback: (
    tone: ReplyStyle,
    liked: boolean,
    language: ChatLanguage,
    mode: string,
    messagePreview?: string
  ) => void;
}

const NEW_GIRL_TABS: Array<{
  id: NewGirlSubMode;
  label: string;
  labelSo: string;
  placeholder: string;
  placeholderSo: string;
}> = [
  {
    id: 'start',
    label: 'Start',
    labelSo: 'Bilow',
    placeholder: 'Where did you meet or what do you want to say first?',
    placeholderSo: 'Xaggee ku kulanteen ama maxaad rabtaa inaad ku bilowdo?',
  },
  {
    id: 'flirt',
    label: 'Flirt',
    labelSo: 'Shukaansi',
    placeholder: 'Paste their message or describe the moment...',
    placeholderSo: 'Ku dheji fariinta ama sharax sida sheekadu u socoto...',
  },
  {
    id: 'continue',
    label: 'Continue',
    labelSo: 'Sii wad',
    placeholder: 'Paste their last message here...',
    placeholderSo: 'Halkan ku dheji fariintii ugu dambaysay...',
  },
  {
    id: 'read',
    label: 'Read',
    labelSo: 'Faham',
    placeholder: 'Paste what they texted and any timing context...',
    placeholderSo: 'Ku dheji waxay soo qortay iyo goorta ay soo dirtay...',
  },
  {
    id: 'rejection',
    label: 'Decline',
    labelSo: 'Diidmo',
    placeholder: 'Paste what they said when pulling back or saying no...',
    placeholderSo: 'Ku dheji waxay ku jawaabtay marka ay dib u guratay...',
  },
];

export function ConversationWorkspace({
  mode,
  uiLanguage,
  styleProfile,
  recipientContext,
  onRecipientContextChange,
  initialPrompt,
  initialStyle,
  initialLanguage,
  initialScreenshots,
  onConsumeInitial,
  activeConversation,
  activeMessages,
  onStartNewProfile,
  onBackHome,
  onSwitchMode,
  onSaveResult,
  onSaveIndividualReply,
  onToneFeedback,
}: ConversationWorkspaceProps) {
  const t = getCopy(uiLanguage);
  const [newGirlSub, setNewGirlSub] = useState<NewGirlSubMode>('continue');
  const [relationshipSit, setRelationshipSit] =
    useState<RelationshipSituation>('argument');
  const [inputText, setInputText] = useState('');
  const [platform, setPlatform] = useState<MessagingPlatform>(
    activeConversation?.platform || 'whatsapp'
  );
  const [language, setLanguage] = useState<ChatLanguage>(
    initialLanguage || activeConversation?.language || styleProfile.preferredLanguage
  );
  const [preferredStyle, setPreferredStyle] = useState<ReplyStyle>(
    initialStyle || 'natural'
  );
  const [showOptions, setShowOptions] = useState(false);
  const [screenshots, setScreenshots] = useState<UploadedScreenshot[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [lastContextText, setLastContextText] = useState('');
  const [recipientWarning, setRecipientWarning] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const hasRecipient = Boolean(recipientContext.gender && recipientContext.relationship);

  useEffect(() => {
    if (hasRecipient && recipientWarning) {
      setRecipientWarning(false);
      setError(null);
    }
  }, [hasRecipient, recipientWarning]);

  useEffect(() => {
    setLanguage(initialLanguage || activeConversation?.language || styleProfile.preferredLanguage);
    if (activeConversation?.platform) setPlatform(activeConversation.platform);
  }, [activeConversation?.id, styleProfile.preferredLanguage]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!initialPrompt && (!initialScreenshots || initialScreenshots.length === 0)) {
      setResult(null);
      setError(null);
      setSaved(false);
      setScreenshots([]);
    }
  }, [mode]);

  useEffect(() => {
    const hasShots = Boolean(initialScreenshots && initialScreenshots.length > 0);
    if (!initialPrompt && !hasShots) return;

    const text = initialPrompt || '';
    const styleToUse = initialStyle || 'natural';
    const langToUse = initialLanguage || language;
    const shotsToUse = initialScreenshots || [];

    setInputText(text);
    setPreferredStyle(styleToUse);
    setLanguage(langToUse);
    setScreenshots(shotsToUse);
    onConsumeInitial?.();

    if (!recipientContext.gender || !recipientContext.relationship) {
      setRecipientWarning(true);
      setError(
        uiLanguage === 'so'
          ? 'Marka hore dooro "Yaa kula hadlaya?" iyo "Qofkaasi waa kuma?", kadibna taabo badhanka.'
          : 'Select who you are talking to and the relationship above, then generate.'
      );
      return;
    }

    void runAnalysis(text, styleToUse, shotsToUse, undefined, langToUse);
  }, [initialPrompt, initialScreenshots]);

  const buildPriorContext = (): PriorTurnInput[] => {
    return activeMessages.slice(-10).map((m) => ({
      role: m.role,
      text: m.transcriptText
        ? `${m.text}\n[Extracted chat]\n${m.transcriptText}`
        : m.text,
    }));
  };

  const runAnalysis = async (
    overrideText?: string,
    overrideStyle?: ReplyStyle,
    overrideShots?: UploadedScreenshot[],
    regenerateSeed?: number,
    overrideLang?: ChatLanguage
  ) => {
    const textToUse = (overrideText ?? inputText).trim();
    const styleToUse = overrideStyle ?? preferredStyle;
    const shotsToUse = overrideShots ?? screenshots;
    const langToUse = overrideLang ?? language;

    if (!recipientContext.gender || !recipientContext.relationship) {
      setRecipientWarning(true);
      setError(
        uiLanguage === 'so'
          ? 'Marka hore dooro "Yaa kula hadlaya?" iyo "Qofkaasi waa kuma?".'
          : 'Please answer who you are talking to and the relationship first.'
      );
      return;
    }

    if (mode === 'screenshot' && shotsToUse.length === 0) {
      setError(
        uiLanguage === 'so'
          ? 'Fadlan soo geli ugu yaraan hal sawir.'
          : 'Upload at least one chat screenshot.'
      );
      return;
    }

    if (mode !== 'screenshot' && shotsToUse.length === 0 && !textToUse) {
      setError(
        uiLanguage === 'so'
          ? 'Fadlan qor fariinta ama sharax xaaladda.'
          : 'Enter a message or describe the situation.'
      );
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setRecipientWarning(false);
    setLoading(true);
    setLoadingLabel(
      shotsToUse.length > 0
        ? uiLanguage === 'so'
          ? `Waxaa la akhrinayaa ${shotsToUse.length} sawir...`
          : `Analyzing ${shotsToUse.length} screenshot${shotsToUse.length > 1 ? 's' : ''}...`
        : t.generating
    );
    setError(null);
    setSaved(false);

    try {
      const priorContext = buildPriorContext();
      let res: AnalysisResponse;

      if (shotsToUse.length > 0) {
        const analyzeMode =
          mode === 'new-girl' || mode === 'relationship' ? mode : 'screenshot';
        res = await analyzeScreenshotsApi(
          {
            screenshots: shotsToUse.map((s) => ({
              mimeType: s.mimeType,
              base64Data: s.base64Data,
            })),
            platform,
            mode: analyzeMode,
            situation:
              mode === 'relationship'
                ? RELATIONSHIP_SITUATIONS.find((x) => x.id === relationshipSit)?.label
                : mode === 'new-girl'
                ? NEW_GIRL_TABS.find((x) => x.id === newGirlSub)?.label
                : undefined,
            extraContext: textToUse || undefined,
            preferredStyle: styleToUse,
            language: langToUse,
            styleProfile,
            recipientContext,
            priorContext,
          },
          controller.signal
        );
      } else {
        const genMode =
          mode === 'new-girl' || mode === 'relationship' || mode === 'generator'
            ? mode
            : 'smart-reply';
        res = await generateRepliesApi(
          {
            mode: genMode,
            subMode: mode === 'new-girl' ? newGirlSub : undefined,
            situation:
              mode === 'relationship'
                ? RELATIONSHIP_SITUATIONS.find((x) => x.id === relationshipSit)?.label
                : undefined,
            inputText: textToUse,
            rewriteThought: false,
            preferredStyle: styleToUse,
            language: langToUse,
            styleProfile,
            recipientContext,
            priorContext,
            regenerateSeed,
          },
          controller.signal
        );
      }

      if (controller.signal.aborted) return;

      setResult(res);
      playReplySuccessSound();
      const transcriptSummary = (res.extractedTranscript || [])
        .map((m) => `${m.speaker}: ${m.text}`)
        .join('\n');
      setLastContextText(
        [textToUse, transcriptSummary, res.conversationUnderstanding]
          .filter(Boolean)
          .join('\n')
      );
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Could not reach ZUKO AI.');
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setLoadingLabel('');
      }
    }
  };

  const handleSave = async () => {
    if (!result) return;
    setSaving(true);
    setError(null);
    try {
      const transcriptText = (result.extractedTranscript || [])
        .map(
          (m) =>
            `${m.speaker === 'you' ? 'You' : m.speaker === 'them' ? 'Them' : 'Speaker'}: ${m.text}`
        )
        .join('\n');
      await onSaveResult({
        mode,
        userText:
          inputText.trim() ||
          (screenshots.length > 0
            ? `${screenshots.length} ${platform} screenshot(s)`
            : 'Conversation'),
        transcriptText,
        platform,
        language,
        style: preferredStyle,
        result,
      });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save conversation.');
    } finally {
      setSaving(false);
    }
  };

  const handleContinueWithReply = (replyText: string) => {
    const isBoy = recipientContext.gender === 'boy';
    setInputText(
      uiLanguage === 'so'
        ? isBoy
          ? `Waxaan u diray: "${replyText}"\nWuxuu ku soo jawaabay: `
          : `Waxaan u diray: "${replyText}"\nWaxay ku soo jawaabtay: `
        : isBoy
        ? `I sent: "${replyText}"\nHe replied: `
        : `I sent: "${replyText}"\nShe replied: `
    );
    setScreenshots([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const headerInfo = {
    'new-girl': {
      title: uiLanguage === 'so' ? 'Gabadh Cusub' : 'New Girl',
      desc:
        uiLanguage === 'so'
          ? 'Bilow sheekada, si dabiici ah u shukaanso, ama sii wad wadahadalka.'
          : 'Start naturally, flirt cleanly, and keep conversations flowing.',
    },
    relationship: {
      title: uiLanguage === 'so' ? 'Xiriirka' : 'Relationship',
      desc:
        uiLanguage === 'so'
          ? 'Talo dheelli-tiran oo kaa caawinaysa khilaafka iyo fariimaha muhiimka ah.'
          : 'Calm, fair replies for tension, apologies, and meaningful moments.',
    },
    screenshot: {
      title: uiLanguage === 'so' ? 'Sawirrada' : 'Screenshots',
      desc:
        uiLanguage === 'so'
          ? 'Soo geli ilaa 5 sawir chat ah oo hel jawaabo ku habboon.'
          : 'Upload one or multiple screenshots for context-aware replies.',
    },
    'smart-reply': {
      title: uiLanguage === 'so' ? 'Jawaabaha' : 'Replies',
      desc:
        uiLanguage === 'so'
          ? 'Jawaabo dabiici ah oo diyaar u ah koobi.'
          : 'Tailored replies ready to copy and send.',
    },
    generator: {
      title: uiLanguage === 'so' ? 'Jawaabaha' : 'Replies',
      desc:
        uiLanguage === 'so'
          ? 'Jawaabo dabiici ah oo diyaar u ah koobi.'
          : 'Tailored replies ready to copy and send.',
    },
  }[mode];

  const activeNewGirlTab = NEW_GIRL_TABS.find((tab) => tab.id === newGirlSub);
  const textareaPlaceholder =
    mode === 'new-girl'
      ? (uiLanguage === 'so' ? activeNewGirlTab?.placeholderSo : activeNewGirlTab?.placeholder) || ''
      : mode === 'relationship'
      ? uiLanguage === 'so'
        ? 'Sharax waxa dhacay ama ku dheji fariinta...'
        : 'Explain what happened or paste their message...'
      : mode === 'screenshot'
      ? uiLanguage === 'so'
        ? 'Faahfaahin dheeraad ah (ikhtiyaari)...'
        : 'Optional note for context...'
      : uiLanguage === 'so'
      ? 'Ku dheji fariinta ama sharax xaaladda...'
      : 'Paste their message or describe the situation...';

  const activeStyleLabel =
    REPLY_STYLES.find((s) => s.id === preferredStyle)?.[uiLanguage === 'so' ? 'labelSo' : 'label'] ||
    'Natural';
  const activeLangLabel = language === 'so' ? 'Somali' : language === 'mixed' ? 'Mix' : 'English';

  const showBackLink = mode === 'smart-reply' || mode === 'relationship' || mode === 'generator';

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-8 animate-fade-up">
      {/* Header */}
      <div className="space-y-2">
        {showBackLink && (
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64636A] dark:text-[#9A99A1] hover:text-[#141417] dark:hover:text-[#F4F3EF] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {uiLanguage === 'so' ? 'Ku noqo Home' : 'Back to Home'}
          </button>
        )}

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#141311] dark:text-[#F6F2E9]">
              {headerInfo.title}
            </h1>
            <p className="text-sm text-[#5E5A52] dark:text-[#A8A092]">
              {headerInfo.desc}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {(mode === 'new-girl' || mode === 'relationship') && onSwitchMode && (
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.05] border border-black/[0.06] dark:border-[#EBD4A8]/[0.08]">
                <button
                  type="button"
                  onClick={() => onSwitchMode('new-girl')}
                  className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                    mode === 'new-girl'
                      ? 'bg-[#D7B472]/18 text-[#8F6226] dark:text-[#F4DFB0] border border-[#D7B472]/35'
                      : 'text-[#5E5A52] dark:text-[#A8A092] border border-transparent'
                  }`}
                >
                  {uiLanguage === 'so' ? 'Gabadh Cusub' : 'New Girl'}
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchMode('relationship')}
                  className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                    mode === 'relationship'
                      ? 'bg-[#D7B472]/18 text-[#8F6226] dark:text-[#F4DFB0] border border-[#D7B472]/35'
                      : 'text-[#5E5A52] dark:text-[#A8A092] border border-transparent'
                  }`}
                >
                  {uiLanguage === 'so' ? 'Xiriirka' : 'Relationship'}
                </button>
              </div>
            )}

            {activeConversation && (
              <>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/[0.05] dark:bg-white/[0.06] text-xs text-[#141311] dark:text-[#ECE5D7]">
                  <UserRound className="w-3.5 h-3.5 text-[#8F6226] dark:text-[#D7B472]" />
                  <span className="font-medium max-w-[120px] truncate">
                    {activeConversation.personName}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onStartNewProfile}
                  className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-medium text-[#5E5A52] dark:text-[#A8A092] hover:text-[#141311] dark:hover:text-[#F6F2E9] bg-white/80 dark:bg-[#101016] border border-black/[0.08] dark:border-[#EBD4A8]/[0.1] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t.newSession}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mode Sub-Controls */}
      {mode === 'new-girl' && (
        <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.045] border border-black/[0.06] dark:border-[#EBD4A8]/[0.07] overflow-x-auto">
          {NEW_GIRL_TABS.map((tab) => {
            const active = newGirlSub === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setNewGirlSub(tab.id)}
                className={`px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#0D0D12] text-[#141417] dark:text-[#F4F3EF] shadow-xs'
                    : 'text-[#64636A] dark:text-[#9A99A1] hover:text-[#141417] dark:hover:text-[#F4F3EF]'
                }`}
              >
                {uiLanguage === 'so' ? tab.labelSo : tab.label}
              </button>
            );
          })}
        </div>
      )}

      {mode === 'relationship' && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <label htmlFor="rel-situation" className="text-xs font-medium text-[#5E5D58] dark:text-[#9A99A1] shrink-0">
            {uiLanguage === 'so' ? 'Xaaladda' : 'Situation'}
          </label>
          <select
            id="rel-situation"
            value={relationshipSit}
            onChange={(e) => setRelationshipSit(e.target.value as RelationshipSituation)}
            className="px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium bg-white dark:bg-[#121218] text-[#141417] dark:text-[#F4F3EF] border border-black/[0.09] dark:border-white/[0.09] focus:outline-none focus:ring-2 focus:ring-[#C9965A] cursor-pointer"
          >
            {RELATIONSHIP_SITUATIONS.map((sit) => (
              <option key={sit.id} value={sit.id} className="bg-white dark:bg-[#15151C]">
                {uiLanguage === 'so' ? sit.labelSo : sit.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Focused Glass Composer Card */}
      <div className="zuko-glass zuko-animated-border rounded-[24px] p-4 sm:p-6 space-y-4">
        <RecipientSelector
          value={recipientContext}
          onChange={onRecipientContextChange}
          uiLanguage={uiLanguage}
          highlightWarning={recipientWarning}
        />

        {(mode === 'screenshot' || screenshots.length > 0) && (
          <ScreenshotUploader
            screenshots={screenshots}
            onChange={setScreenshots}
            platform={platform}
            onPlatformChange={setPlatform}
            uiLanguage={uiLanguage}
            showPlatformSelector={screenshots.length > 0}
          />
        )}

        <textarea
          id="zuko-input"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          rows={mode === 'screenshot' ? 2 : 4}
          maxLength={4000}
          placeholder={textareaPlaceholder}
          aria-label="Conversation input"
          className="w-full rounded-xl bg-black/[0.035] dark:bg-[#07070B]/90 border border-black/[0.07] dark:border-[#EBD4A8]/[0.09] px-4 py-3 text-[15px] text-[#141311] dark:text-[#F6F2E9] placeholder:text-[#868178] focus:outline-none focus:ring-2 focus:ring-[#D7B472] resize-y"
        />

        {/* Progressive disclosure for tone & language */}
        {showOptions && (
          <div className="pt-1 animate-fade-up">
            <ToneBar
              style={preferredStyle}
              onStyleChange={setPreferredStyle}
              language={language}
              onLanguageChange={setLanguage}
              uiLanguage={uiLanguage}
              compact
            />
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 text-xs sm:text-sm text-red-600 dark:text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => setShowOptions((v) => !v)}
            aria-expanded={showOptions}
            className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[42px] rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              showOptions
                ? 'bg-[#9A6630]/12 dark:bg-[#C9965A]/15 text-[#9A6630] dark:text-[#C9965A]'
                : 'text-[#5E5D58] dark:text-[#9A99A1] hover:text-[#141417] dark:hover:text-[#F4F3EF] bg-[#F2F2EF] dark:bg-[#1A1A22]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>
              {activeStyleLabel} · {activeLangLabel}
            </span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void runAnalysis()}
            className="zuko-btn-gold inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[46px] w-full sm:w-auto rounded-xl text-sm font-semibold disabled:opacity-55 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {screenshots.length > 0 ? t.analyzing : t.generating}
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                {screenshots.length > 0 ? t.analyzeBtn : t.generateBtn}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Custom 3D ZUKO AI Processing Indicator */}
      {loading && <ZukoThinking label={loadingLabel} />}

      {/* Results */}
      {!loading && result && (
        <ResponseCards
          result={result}
          contextText={lastContextText}
          language={language}
          uiLanguage={uiLanguage}
          styleProfile={styleProfile}
          recipientContext={recipientContext}
          onUpdateResult={setResult}
          onRegenerateAll={() =>
            void runAnalysis(undefined, undefined, undefined, Math.floor(Math.random() * 999999))
          }
          regeneratingAll={loading}
          onToneFeedback={(tone, liked, preview) =>
            onToneFeedback(tone, liked, language, mode, preview)
          }
          onSaveIndividualReply={(option) =>
            onSaveIndividualReply(
              option,
              language,
              inputText.trim().slice(0, 180) || lastContextText.slice(0, 180)
            )
          }
          onSaveToHistory={() => void handleSave()}
          saved={saved}
          saving={saving}
          onContinueWithReply={handleContinueWithReply}
        />
      )}
    </div>
  );
}
