import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Compass,
  History,
  Home,
  Moon,
  RotateCcw,
  ScanLine,
  Settings,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  appendTurnPairApi,
  clearUserDataApi,
  createConversationApi,
  createSavedResponseApi,
  deleteConversationApi,
  deleteSavedResponseApi,
  exportUserDataApi,
  fetchConversationMessagesApi,
  fetchConversationsApi,
  fetchFeedbackApi,
  fetchPreferencesApi,
  fetchSavedResponsesApi,
  savePreferencesApi,
  submitFeedbackApi,
  updateConversationApi,
} from './lib/api';
import { getCopy } from './lib/i18n';
import { configureSoundFeedback } from './lib/soundFeedback';
import { DashboardView } from './components/DashboardView';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { ZukoMark3D } from './components/ZukoMark3D';
import { ZukoThinking } from './components/ZukoThinking';

const ConversationWorkspace = lazy(() =>
  import('./components/ConversationWorkspace').then((m) => ({ default: m.ConversationWorkspace }))
);
const CoachView = lazy(() =>
  import('./components/CoachView').then((m) => ({ default: m.CoachView }))
);
const HistoryView = lazy(() =>
  import('./components/HistoryView').then((m) => ({ default: m.HistoryView }))
);
const StyleSettingsView = lazy(() =>
  import('./components/StyleSettingsView').then((m) => ({ default: m.StyleSettingsView }))
);
import {
  DEFAULT_STYLE_PROFILE,
  type AnalysisResponse,
  type AppView,
  type ChatLanguage,
  type CommunicationStyleProfile,
  type ConversationProfile,
  type ConversationTurn,
  type FeedbackSummary,
  type MessagingPlatform,
  type PersonGender,
  type RecipientContext,
  type RelationshipStage,
  type ReplyOption,
  type ReplyStyle,
  type SavedResponseItem,
  type StorageStats,
  type UploadedScreenshot,
} from './types/zuko';

interface PendingSavePayload {
  mode: 'new-girl' | 'relationship' | 'screenshot' | 'smart-reply' | 'generator';
  userText: string;
  transcriptText: string;
  platform: MessagingPlatform;
  language: ChatLanguage;
  style: ReplyStyle;
  result: AnalysisResponse;
}

export default function App() {
  const [view, setView] = useState<AppView>('dashboard');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('zuko-theme');
      if (saved === 'light') return false;
      return true;
    } catch {
      return true;
    }
  });

  const [styleProfile, setStyleProfile] = useState<CommunicationStyleProfile>(DEFAULT_STYLE_PROFILE);
  const [recipientContext, setRecipientContext] = useState<RecipientContext>({
    gender: null,
    relationship: null,
  });
  const [conversations, setConversations] = useState<ConversationProfile[]>([]);
  const [savedResponses, setSavedResponses] = useState<SavedResponseItem[]>([]);
  const [feedbackSummary, setFeedbackSummary] = useState<FeedbackSummary>({
    totalEvents: 0,
    likedCount: 0,
    dislikedCount: 0,
    recent: [],
  });
  const [storageStats, setStorageStats] = useState<StorageStats>({
    conversations: 0,
    messages: 0,
    savedResponses: 0,
    feedbackEvents: 0,
  });

  const [activeConversation, setActiveConversation] = useState<ConversationProfile | null>(null);
  const [activeMessages, setActiveMessages] = useState<ConversationTurn[]>([]);

  // Handoff state from Home Composer
  const [quickPrompt, setQuickPrompt] = useState<string | undefined>(undefined);
  const [quickStyle, setQuickStyle] = useState<ReplyStyle | undefined>(undefined);
  const [quickLang, setQuickLang] = useState<ChatLanguage | undefined>(undefined);
  const [quickScreenshots, setQuickScreenshots] = useState<UploadedScreenshot[] | undefined>(
    undefined
  );

  // Save-to-profile dialog
  const [pendingSave, setPendingSave] = useState<PendingSavePayload | null>(null);
  const [savePersonName, setSavePersonName] = useState('');
  const [saveTitle, setSaveTitle] = useState('');
  const [saveExistingId, setSaveExistingId] = useState<string>('new');
  const [confirmingSave, setConfirmingSave] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const t = getCopy(styleProfile.uiLanguage);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', darkMode ? '#040406' : '#F6F3ED');
    try {
      window.localStorage.setItem('zuko-theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage quota errors
    }
  }, [darkMode]);

  useEffect(() => {
    configureSoundFeedback({
      soundOnCopy: styleProfile.soundOnCopy,
      soundOnReply: styleProfile.soundOnReply,
    });
  }, [styleProfile.soundOnCopy, styleProfile.soundOnReply]);

  const refreshStatsFromServer = async () => {
    try {
      const prefs = await fetchPreferencesApi();
      setStorageStats(prefs.stats);
    } catch {
      // ignore non-critical background stat refresh errors
    }
  };

  const hydrate = useCallback(async () => {
    try {
      setSyncError(null);
      const [prefs, convRes, savedRes, fbRes] = await Promise.all([
        fetchPreferencesApi(),
        fetchConversationsApi(),
        fetchSavedResponsesApi(),
        fetchFeedbackApi(),
      ]);
      setStyleProfile(prefs.profile);
      setDarkMode(prefs.theme !== 'light');
      setRecipientContext({
        gender: prefs.recipientGender,
        relationship: prefs.recipientRelationship,
      });
      setStorageStats(prefs.stats);
      setConversations(convRes.conversations);
      setSavedResponses(savedRes.savedResponses);
      setFeedbackSummary(fbRes);
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Could not load your saved workspace. Check your connection and retry.'
      );
    }
  }, []);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const handleSaveStyleProfile = async (next: CommunicationStyleProfile) => {
    setStyleProfile(next);
    const saved = await savePreferencesApi({ profile: next });
    setStyleProfile(saved.profile);
  };

  const handleToggleDarkMode = () => {
    const nextDark = !darkMode;
    setDarkMode(nextDark);
    void savePreferencesApi({ profile: styleProfile, theme: nextDark ? 'dark' : 'light' }).catch(
      () => undefined
    );
  };

  const handleToggleUiLang = () => {
    const nextLang = styleProfile.uiLanguage === 'en' ? 'so' : 'en';
    void handleSaveStyleProfile({ ...styleProfile, uiLanguage: nextLang });
  };

  const handleRecipientContextChange = (next: RecipientContext) => {
    setRecipientContext(next);
    void savePreferencesApi({
      profile: styleProfile,
      recipientGender: next.gender,
      recipientRelationship: next.relationship,
    }).catch(() => undefined);

    if (activeConversation) {
      void updateConversationApi(activeConversation.id, {
        recipientGender: next.gender,
        relationshipStage: next.relationship,
      })
        .then(({ conversation }) => {
          setConversations((prev) =>
            prev.map((c) => (c.id === conversation.id ? conversation : c))
          );
          setActiveConversation(conversation);
        })
        .catch(() => undefined);
    }
  };

  const handleToneFeedback = (
    tone: ReplyStyle,
    liked: boolean,
    language: ChatLanguage,
    contextMode: string,
    messagePreview?: string
  ) => {
    const likedSet = new Set(styleProfile.likedTones);
    const dislikedSet = new Set(styleProfile.dislikedTones);
    if (liked) {
      likedSet.add(tone);
      dislikedSet.delete(tone);
    } else {
      dislikedSet.add(tone);
      likedSet.delete(tone);
    }
    const updated: CommunicationStyleProfile = {
      ...styleProfile,
      likedTones: Array.from(likedSet).slice(0, 10),
      dislikedTones: Array.from(dislikedSet).slice(0, 10),
    };
    void handleSaveStyleProfile(updated).catch(() => undefined);
    void submitFeedbackApi({
      replyStyle: tone,
      language,
      liked,
      contextMode,
      messagePreview,
    })
      .then((summary) => {
        setFeedbackSummary(summary);
        void refreshStatsFromServer();
      })
      .catch(() => undefined);
  };

  const handleOpenConversation = async (conv: ConversationProfile) => {
    setActiveConversation(conv);
    if (conv.recipientGender || conv.relationshipStage) {
      setRecipientContext({
        gender: conv.recipientGender ?? recipientContext.gender,
        relationship: conv.relationshipStage ?? recipientContext.relationship,
      });
    }
    try {
      const res = await fetchConversationMessagesApi(conv.id);
      setActiveMessages(res.messages);
    } catch {
      setActiveMessages([]);
    }
    if (conv.mode === 'coach') setView('coach');
    else setView(conv.mode);
  };

  const handleCreateConversation = async (input: {
    title: string;
    personName: string;
    mode: ConversationProfile['mode'];
    platform: MessagingPlatform;
    language: ChatLanguage;
    recipientGender?: PersonGender;
    relationshipStage?: RelationshipStage;
  }) => {
    const { conversation } = await createConversationApi(input);
    setConversations((prev) => [conversation, ...prev]);
    setActiveConversation(conversation);
    setActiveMessages([]);
    if (input.recipientGender || input.relationshipStage) {
      setRecipientContext({
        gender: input.recipientGender ?? null,
        relationship: input.relationshipStage ?? null,
      });
    }
    void refreshStatsFromServer();
  };

  const handleRenameConversation = async (id: string, title: string, personName: string) => {
    const { conversation } = await updateConversationApi(id, { title, personName });
    setConversations((prev) => prev.map((c) => (c.id === id ? conversation : c)));
    if (activeConversation?.id === id) setActiveConversation(conversation);
  };

  const handleDeleteConversation = async (id: string) => {
    await deleteConversationApi(id);
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversation?.id === id) {
      setActiveConversation(null);
      setActiveMessages([]);
    }
    void refreshStatsFromServer();
  };

  const handleSaveIndividualReply = async (
    option: ReplyOption,
    language: ChatLanguage,
    contextPreview: string
  ) => {
    const { savedResponse } = await createSavedResponseApi({
      conversationId: activeConversation?.id ?? null,
      style: option.style,
      language,
      message: option.message,
      whyItWorks: option.whyItWorks,
      followUp: option.followUp || '',
      contextPreview,
    });
    setSavedResponses((prev) => [savedResponse, ...prev]);
    void refreshStatsFromServer();
  };

  const handleDeleteSavedResponse = async (id: string) => {
    await deleteSavedResponseApi(id);
    setSavedResponses((prev) => prev.filter((sr) => sr.id !== id));
    void refreshStatsFromServer();
  };

  const commitSaveToConversation = async (
    targetConv: ConversationProfile,
    payload: PendingSavePayload
  ) => {
    const suggested = [
      payload.result.bestReply?.message,
      ...payload.result.alternatives.map((a) => a.message),
    ].filter((s): s is string => Boolean(s));

    const { conversation, messages } = await appendTurnPairApi(targetConv.id, {
      userTurn: {
        kind: payload.transcriptText ? 'screenshot' : 'reply',
        text: payload.userText,
        transcriptText: payload.transcriptText,
        replyStyle: payload.style,
      },
      zukoTurn: {
        kind: payload.transcriptText ? 'screenshot' : 'reply',
        text: payload.result.bestReply?.message || payload.result.conversationUnderstanding,
        analysisSummary: payload.result.conversationUnderstanding,
        suggestedReplies: suggested,
        replyStyle: payload.result.bestReply?.style || payload.style,
      },
      newSummary: payload.result.conversationUnderstanding,
    });

    setConversations((prev) => {
      const rest = prev.filter((c) => c.id !== conversation.id);
      return [conversation, ...rest];
    });
    setActiveConversation(conversation);
    setActiveMessages(messages);
    void refreshStatsFromServer();
  };

  const handleSaveResult = async (payload: PendingSavePayload) => {
    if (activeConversation) {
      await commitSaveToConversation(activeConversation, payload);
      return;
    }
    setSavePersonName('');
    setSaveTitle('');
    setSaveExistingId('new');
    setPendingSave(payload);
  };

  const confirmPendingSave = async () => {
    if (!pendingSave) return;
    setConfirmingSave(true);
    try {
      let target: ConversationProfile | undefined;
      if (saveExistingId !== 'new') {
        target = conversations.find((c) => c.id === saveExistingId);
      }
      if (!target) {
        const cleanPerson = savePersonName.trim() || 'Someone';
        const { conversation } = await createConversationApi({
          personName: cleanPerson,
          title: saveTitle.trim() || `${cleanPerson} · ${pendingSave.mode}`,
          mode: pendingSave.mode,
          platform: pendingSave.platform,
          language: pendingSave.language,
          recipientGender: recipientContext.gender ?? undefined,
          relationshipStage: recipientContext.relationship ?? undefined,
          summary: pendingSave.result.conversationUnderstanding,
          lastMessagePreview: pendingSave.result.bestReply?.message || '',
        });
        target = conversation;
      }
      await commitSaveToConversation(target, pendingSave);
      setPendingSave(null);
    } finally {
      setConfirmingSave(false);
    }
  };

  const handleQuickGenerate = (payload: {
    text: string;
    style: ReplyStyle;
    language: ChatLanguage;
    screenshots: UploadedScreenshot[];
  }) => {
    setQuickPrompt(payload.text);
    setQuickStyle(payload.style);
    setQuickLang(payload.language);
    setQuickScreenshots(payload.screenshots);
    setView(payload.screenshots.length > 0 ? 'screenshot' : 'smart-reply');
  };

  const handleExportData = async () => {
    const exported = await exportUserDataApi();
    const blob = new Blob([JSON.stringify(exported, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `zuko-ai-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleClearAllData = async () => {
    await clearUserDataApi();
    setConversations([]);
    setSavedResponses([]);
    setActiveConversation(null);
    setActiveMessages([]);
    setStyleProfile(DEFAULT_STYLE_PROFILE);
    setRecipientContext({ gender: null, relationship: null });
    setFeedbackSummary({ totalEvents: 0, likedCount: 0, dislikedCount: 0, recent: [] });
    setStorageStats({ conversations: 0, messages: 0, savedResponses: 0, feedbackEvents: 0 });
  };

  // Unified 5-destination navigation across desktop and mobile
  const primaryNav: Array<{ id: AppView; label: string; icon: typeof Home }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: Home },
    { id: 'new-girl', label: t.nav.newGirl, icon: Sparkles },
    { id: 'screenshot', label: t.nav.screenshots, icon: ScanLine },
    { id: 'coach', label: t.nav.coach, icon: Compass },
    { id: 'history', label: t.nav.history, icon: History },
  ];

  const isWorkspaceView =
    view === 'new-girl' ||
    view === 'relationship' ||
    view === 'screenshot' ||
    view === 'smart-reply' ||
    view === 'generator';

  return (
    <div className="relative min-h-screen bg-[#F6F3ED] dark:bg-[#040406] text-[#141311] dark:text-[#F6F2E9] flex flex-col">
      {/* Lightweight Ambient 3D Particles & Parallax Light */}
      <AmbientBackdrop />

      {/* Unified Minimal Obsidian Glass Top Header */}
      <header className="sticky top-0 z-30 h-14 md:h-16 px-4 sm:px-6 lg:px-8 bg-[#F6F3ED]/82 dark:bg-[#040406]/78 backdrop-blur-xl border-b border-black/[0.07] dark:border-[#EBD4A8]/[0.09]">
        <div className="max-w-5xl mx-auto h-full flex items-center justify-between gap-4 md:gap-8">
          {/* Signature Interactive 3D Logo + Wordmark */}
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#141311] dark:text-[#F6F2E9] whitespace-nowrap shrink-0 active:scale-[0.97] transition-transform cursor-pointer"
          >
            <ZukoMark3D size="xs" />
            <span className="tracking-wide">ZUKO AI</span>
          </button>

          {/* Desktop 5-Item Primary Nav */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Main navigation">
            {primaryNav.map((item) => {
              const active =
                view === item.id ||
                (item.id === 'dashboard' && (view === 'smart-reply' || view === 'generator')) ||
                (item.id === 'new-girl' && view === 'relationship');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#141311] dark:text-[#F6F2E9]'
                      : 'text-[#646058] dark:text-[#9E9689] hover:text-[#141311] dark:hover:text-[#F6F2E9]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      className="absolute left-0 right-0 -bottom-[20px] h-[2px] animate-fade-up"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent, #9D6A3B, #F4DFB0, #9D6A3B, transparent)',
                        boxShadow: '0 0 10px rgba(215,180,114,0.45)',
                      }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Minimal Utility Controls: Language, Theme, Settings */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleUiLang}
              aria-label="Switch interface language"
              className="px-2.5 min-h-[38px] rounded-lg text-xs font-semibold text-[#5E5A52] dark:text-[#A8A092] hover:text-[#141311] dark:hover:text-[#F6F2E9] hover:bg-black/[0.05] dark:hover:bg-[#D7B472]/[0.08] active:scale-95 transition-all whitespace-nowrap cursor-pointer"
            >
              {styleProfile.uiLanguage === 'en' ? 'EN / SO' : 'SO / EN'}
            </button>

            <button
              type="button"
              onClick={handleToggleDarkMode}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="w-10 h-10 rounded-lg flex items-center justify-center text-[#5E5A52] dark:text-[#A8A092] hover:text-[#141311] dark:hover:text-[#F6F2E9] hover:bg-black/[0.05] dark:hover:bg-[#D7B472]/[0.08] active:scale-95 transition-all cursor-pointer"
            >
              {darkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>

            <button
              type="button"
              onClick={() => setView('settings')}
              aria-label={t.nav.settings}
              className={`w-10 h-10 rounded-lg flex items-center justify-center active:scale-95 transition-all cursor-pointer ${
                view === 'settings'
                  ? 'bg-[#D7B472]/18 text-[#8F6226] dark:text-[#F4DFB0] border border-[#D7B472]/35'
                  : 'text-[#5E5A52] dark:text-[#A8A092] hover:text-[#141311] dark:hover:text-[#F6F2E9] hover:bg-black/[0.05] dark:hover:bg-[#D7B472]/[0.08]'
              }`}
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content with Animated 3D Perspective Page Transitions */}
      <main className="relative z-10 flex-1 w-full px-4 sm:px-6 lg:px-8 pt-6 pb-24 md:pb-12">
        {syncError && (
          <div className="max-w-3xl mx-auto mb-5 zuko-glass rounded-2xl border-amber-500/45 p-3.5 flex flex-wrap items-center justify-between gap-3 animate-fade-up">
            <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="truncate">{syncError}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void hydrate()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#D7B472]/18 text-[#8F6226] dark:text-[#F4DFB0] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {styleProfile.uiLanguage === 'so' ? 'Isku day mar kale' : 'Retry'}
              </button>
              <button
                type="button"
                onClick={() => setSyncError(null)}
                aria-label="Dismiss notice"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#868178] hover:text-[#141311] dark:hover:text-[#F6F2E9] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <div key={view} className="max-w-4xl mx-auto animate-page-enter">
          {view === 'dashboard' && (
            <DashboardView
              uiLanguage={styleProfile.uiLanguage}
              defaultLanguage={styleProfile.preferredLanguage}
              onNavigate={setView}
              onQuickGenerate={handleQuickGenerate}
            />
          )}

          <Suspense
            fallback={
              <div className="max-w-3xl mx-auto py-12">
                <ZukoThinking
                  label={styleProfile.uiLanguage === 'so' ? 'Diyaarinayaa...' : 'Loading...'}
                />
              </div>
            }
          >
            {isWorkspaceView && (
              <ConversationWorkspace
                mode={view}
                uiLanguage={styleProfile.uiLanguage}
                styleProfile={styleProfile}
                recipientContext={recipientContext}
                onRecipientContextChange={handleRecipientContextChange}
                initialPrompt={quickPrompt}
                initialStyle={quickStyle}
                initialLanguage={quickLang}
                initialScreenshots={quickScreenshots}
                onConsumeInitial={() => {
                  setQuickPrompt(undefined);
                  setQuickStyle(undefined);
                  setQuickLang(undefined);
                  setQuickScreenshots(undefined);
                }}
                activeConversation={activeConversation}
                activeMessages={activeMessages}
                onStartNewProfile={() => {
                  setActiveConversation(null);
                  setActiveMessages([]);
                  handleRecipientContextChange({ gender: null, relationship: null });
                }}
                onBackHome={() => setView('dashboard')}
                onSwitchMode={(nextMode) => setView(nextMode)}
                onSaveResult={handleSaveResult}
                onSaveIndividualReply={handleSaveIndividualReply}
                onToneFeedback={handleToneFeedback}
              />
            )}

            {view === 'coach' && (
              <CoachView
                uiLanguage={styleProfile.uiLanguage}
                styleProfile={styleProfile}
                recipientContext={recipientContext}
                activeConversation={activeConversation}
              />
            )}

            {view === 'history' && (
              <HistoryView
                uiLanguage={styleProfile.uiLanguage}
                conversations={conversations}
                savedResponses={savedResponses}
                activeConversationId={activeConversation?.id || null}
                onOpenConversation={(conv) => void handleOpenConversation(conv)}
                onCreateConversation={handleCreateConversation}
                onRenameConversation={handleRenameConversation}
                onDeleteConversation={handleDeleteConversation}
                onDeleteSavedResponse={handleDeleteSavedResponse}
              />
            )}

            {view === 'settings' && (
              <StyleSettingsView
                profile={styleProfile}
                onSaveProfile={handleSaveStyleProfile}
                darkMode={darkMode}
                onToggleDarkMode={handleToggleDarkMode}
                storageStats={storageStats}
                feedbackSummary={feedbackSummary}
                onExportData={handleExportData}
                onClearAllData={handleClearAllData}
              />
            )}
          </Suspense>
        </div>
      </main>

      {/* Mobile Fixed Obsidian Glass Bottom Navigation (64px + safe area) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe grid grid-cols-5 items-center bg-[#F6F3ED]/90 dark:bg-[#050508]/90 backdrop-blur-xl border-t border-black/[0.08] dark:border-[#EBD4A8]/[0.1]"
      >
        {primaryNav.map((tab) => {
          const Icon = tab.icon;
          const active =
            view === tab.id ||
            (tab.id === 'dashboard' && (view === 'smart-reply' || view === 'generator')) ||
            (tab.id === 'new-girl' && view === 'relationship');
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`relative h-full min-h-[44px] flex flex-col items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer ${
                active
                  ? 'text-[#8F6226] dark:text-[#F4DFB0]'
                  : 'text-[#646058] dark:text-[#968F82]'
              }`}
            >
              {active && (
                <span
                  className="absolute top-0 left-3 right-3 h-[2px] rounded-full"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent, #9D6A3B, #F4DFB0, #9D6A3B, transparent)',
                  }}
                />
              )}
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium truncate max-w-[68px]">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Save-to-Profile Modal */}
      {pendingSave && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Save conversation"
        >
          <div className="zuko-glass zuko-animated-border is-active max-w-md w-full rounded-[24px] p-6 space-y-4 animate-pop-in">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#141311] dark:text-[#F6F2E9]">
                {styleProfile.uiLanguage === 'so'
                  ? 'Ku keydi profile wadahadal'
                  : 'Save to Conversation'}
              </h2>
              <button
                type="button"
                onClick={() => setPendingSave(null)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#86858A] hover:text-[#141417] dark:hover:text-[#F4F3EF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {conversations.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#5E5D58] dark:text-[#9A99A1]">
                  {styleProfile.uiLanguage === 'so' ? 'Dooro wadahadal' : 'Choose conversation'}
                </label>
                <select
                  value={saveExistingId}
                  onChange={(e) => setSaveExistingId(e.target.value)}
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-xl bg-[#F6F6F4] dark:bg-[#0B0B0F] border border-black/[0.09] dark:border-white/[0.09] text-sm text-[#141417] dark:text-[#F4F3EF]"
                >
                  <option value="new">
                    {styleProfile.uiLanguage === 'so' ? '+ Wadahadal cusub' : '+ Create new'}
                  </option>
                  {conversations.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.personName} — {c.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {saveExistingId === 'new' && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#5E5D58] dark:text-[#9A99A1]">
                    {styleProfile.uiLanguage === 'so' ? 'Magaca qofka' : 'Person name'}
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={savePersonName}
                    onChange={(e) => setSavePersonName(e.target.value)}
                    placeholder={styleProfile.uiLanguage === 'so' ? 'Magaca' : 'Name'}
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#F6F6F4] dark:bg-[#0B0B0F] border border-black/[0.09] dark:border-white/[0.09] text-sm text-[#141417] dark:text-[#F4F3EF]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#5E5D58] dark:text-[#9A99A1]">
                    {styleProfile.uiLanguage === 'so' ? 'Cinwaan (ikhtiyaari)' : 'Title (optional)'}
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={saveTitle}
                    onChange={(e) => setSaveTitle(e.target.value)}
                    placeholder={styleProfile.uiLanguage === 'so' ? 'Cinwaan' : 'Title'}
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#F6F6F4] dark:bg-[#0B0B0F] border border-black/[0.09] dark:border-white/[0.09] text-sm text-[#141417] dark:text-[#F4F3EF]"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingSave(null)}
                className="px-4 py-2 min-h-[42px] rounded-xl text-xs font-medium text-[#5E5D58] dark:text-[#9A99A1] cursor-pointer"
              >
                {styleProfile.uiLanguage === 'so' ? 'Jooji' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={confirmingSave}
                onClick={() => void confirmPendingSave()}
                className="zuko-btn-gold px-5 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold disabled:opacity-60 disabled:pointer-events-none cursor-pointer"
              >
                {confirmingSave ? '...' : t.saveToHistory}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
