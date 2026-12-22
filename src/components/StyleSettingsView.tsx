import { useEffect, useState, type FormEvent } from 'react';
import { Check, Download, Moon, Shield, Sun, Trash2, Volume2, VolumeX } from 'lucide-react';
import { playCopySound, playReplySuccessSound } from '../lib/soundFeedback';
import type {
  ChatLanguage,
  CommunicationStyleProfile,
  FeedbackSummary,
  StorageStats,
  UiLanguage,
} from '../types/zuko';

interface StyleSettingsViewProps {
  profile: CommunicationStyleProfile;
  onSaveProfile: (next: CommunicationStyleProfile) => Promise<void>;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  storageStats: StorageStats;
  feedbackSummary: FeedbackSummary;
  onExportData: () => Promise<void>;
  onClearAllData: () => Promise<void>;
}

export function StyleSettingsView({
  profile,
  onSaveProfile,
  darkMode,
  onToggleDarkMode,
  storageStats,
  feedbackSummary,
  onExportData,
  onClearAllData,
}: StyleSettingsViewProps) {
  const [draft, setDraft] = useState<CommunicationStyleProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const ui = draft.uiLanguage;

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const handleToggleSound = (key: 'soundOnCopy' | 'soundOnReply') => {
    const nextValue = !profile[key];
    const nextProfile: CommunicationStyleProfile = {
      ...profile,
      ...draft,
      [key]: nextValue,
    };
    setDraft(nextProfile);
    if (nextValue) {
      if (key === 'soundOnCopy') playCopySound(true);
      else playReplySuccessSound(true);
    }
    void onSaveProfile(nextProfile).catch(() => undefined);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveProfile({ ...draft, onboardingCompleted: true });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    setClearing(true);
    try {
      await onClearAllData();
      setConfirmClear(false);
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-10 animate-fade-up">
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#141417] dark:text-[#F4F3EF]">
          {ui === 'so' ? 'Dejinta' : 'Settings'}
        </h1>
        <p className="text-sm text-[#5E5D58] dark:text-[#9A99A1] leading-relaxed">
          {ui === 'so'
            ? 'Maamul luuqadda, muuqaalka, codka, iyo xogtaada.'
            : 'Manage theme, language, audio feedback, and your stored data.'}
        </p>
      </div>

      {/* Appearance */}
      <section className="zuko-glass rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5 min-w-0">
          <p className="text-sm font-semibold text-[#181715] dark:text-[#F4F1EC]">
            {ui === 'so' ? 'Muuqaalka' : 'Appearance'}
          </p>
          <p className="text-xs text-[#625D56] dark:text-[#9E9890]">
            {ui === 'so'
              ? 'Dooro habka madow ama iftiin.'
              : 'Switch between dark and light mode anytime.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleDarkMode}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-medium bg-black/[0.05] dark:bg-white/[0.06] border border-black/[0.07] dark:border-[#EBD4A8]/[0.1] text-[#141311] dark:text-[#EFEAE0] hover:border-[#D7B472]/40 transition-all shrink-0 cursor-pointer"
        >
          {darkMode ? <Sun className="w-4 h-4 text-[#D7B472]" /> : <Moon className="w-4 h-4" />}
          {darkMode
            ? ui === 'so'
              ? 'Habka Iftiinka'
              : 'Switch to Light'
            : ui === 'so'
            ? 'Habka Madow'
            : 'Switch to Dark'}
        </button>
      </section>

      {/* Audio Feedback */}
      <section className="zuko-glass rounded-2xl p-5 space-y-4">
        <div className="flex items-start gap-3">
          {profile.soundOnCopy || profile.soundOnReply ? (
            <Volume2 className="w-5 h-5 text-[#9A6630] dark:text-[#C9965A] shrink-0 mt-0.5" />
          ) : (
            <VolumeX className="w-5 h-5 text-[#8C857B] shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5 min-w-0">
            <h2 className="text-sm font-semibold text-[#181715] dark:text-[#F4F1EC]">
              {ui === 'so' ? 'Codka Jawaab-celinta' : 'Audio Feedback'}
            </h2>
            <p className="text-xs text-[#625D56] dark:text-[#9E9890]">
              {ui === 'so'
                ? 'Codad khafiif ah oo kuu sheegaya markaad koobiyayso ama jawaab cusub diyaar noqoto.'
                : 'Subtle synthesized sounds played locally in your browser — saves automatically.'}
            </p>
          </div>
        </div>

        <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06] border-t border-black/[0.06] dark:border-white/[0.06]">
          <div className="pt-3.5 pb-3.5 flex items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <p className="text-sm font-medium text-[#181715] dark:text-[#F4F1EC]">
                {ui === 'so' ? 'Codka koobiga' : 'Copy action sound'}
              </p>
              <p className="text-xs text-[#625D56] dark:text-[#9E9890]">
                {ui === 'so'
                  ? 'Cod yar oo fudud marka aad fariin koobiyayso.'
                  : 'Play a soft tick when copying any reply or rewrite.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.soundOnCopy}
              aria-label={ui === 'so' ? 'Codka koobiga' : 'Toggle copy action sound'}
              onClick={() => handleToggleSound('soundOnCopy')}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#D7B472] focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-[#0C0C11] cursor-pointer ${
                draft.soundOnCopy
                  ? 'bg-[#8F6226] dark:bg-[#D7B472]'
                  : 'bg-[#DDD6CA] dark:bg-[#24242E]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                  draft.soundOnCopy ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="pt-3.5 flex items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <p className="text-sm font-medium text-[#181715] dark:text-[#F4F1EC]">
                {ui === 'so' ? 'Codka jawaabta diyaarka ah' : 'AI reply ready sound'}
              </p>
              <p className="text-xs text-[#625D56] dark:text-[#9E9890]">
                {ui === 'so'
                  ? 'Cod dabacsan marka AI-gu dhammeeyo samaynta jawaabaha.'
                  : 'Play a gentle chime when reply generation completes.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.soundOnReply}
              aria-label={ui === 'so' ? 'Codka jawaabta diyaarka ah' : 'Toggle AI reply ready sound'}
              onClick={() => handleToggleSound('soundOnReply')}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#D7B472] focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-[#0C0C11] cursor-pointer ${
                draft.soundOnReply
                  ? 'bg-[#8F6226] dark:bg-[#D7B472]'
                  : 'bg-[#DDD6CA] dark:bg-[#24242E]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                  draft.soundOnReply ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Personalization Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="zuko-glass rounded-2xl p-6 space-y-6"
      >
        <div className="space-y-2">
          <p className="text-sm font-medium text-[#181715] dark:text-[#F4F1EC]">
            {ui === 'so'
              ? '1. Luuqadda default ee fariimaha'
              : '1. Default messaging language'}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'en', label: 'English' },
                { id: 'so', label: 'Somali' },
                { id: 'mixed', label: 'Somali + EN' },
              ] as Array<{ id: ChatLanguage; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDraft({ ...draft, preferredLanguage: opt.id })}
                className={`px-3 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-medium border transition-all cursor-pointer ${
                  draft.preferredLanguage === opt.id
                    ? 'bg-[#D7B472]/15 border-[#D7B472] text-[#141311] dark:text-[#F6F2E9]'
                    : 'bg-black/[0.03] dark:bg-[#08080C]/80 border-black/[0.08] dark:border-[#EBD4A8]/[0.09] text-[#646058] dark:text-[#A8A092] hover:border-[#D7B472]/40'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-[#181715] dark:text-[#F4F1EC]">
            {ui === 'so' ? '2. Luuqadda App-ka' : '2. App interface language'}
          </p>
          <div className="grid grid-cols-2 gap-2 max-w-sm">
            {(
              [
                { id: 'en', label: 'English' },
                { id: 'so', label: 'Af-Soomaali' },
              ] as Array<{ id: UiLanguage; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDraft({ ...draft, uiLanguage: opt.id })}
                className={`px-3 py-2.5 min-h-[44px] rounded-xl text-sm font-medium border transition-all cursor-pointer ${
                  draft.uiLanguage === opt.id
                    ? 'bg-[#D7B472]/15 border-[#D7B472] text-[#141311] dark:text-[#F6F2E9]'
                    : 'bg-black/[0.03] dark:bg-[#08080C]/80 border-black/[0.08] dark:border-[#EBD4A8]/[0.09] text-[#646058] dark:text-[#A8A092] hover:border-[#D7B472]/40'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-[#181715] dark:text-[#F4F1EC]">
            {ui === 'so' ? '3. Dhererka fariimaha' : '3. Preferred reply length'}
          </p>
          <div className="grid grid-cols-2 gap-2 max-w-sm">
            {(
              [
                { id: 'short', label: ui === 'so' ? 'Gaaban' : 'Short & crisp' },
                { id: 'medium', label: ui === 'so' ? 'Dhexdhexaad' : 'Medium length' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDraft({ ...draft, messageLength: opt.id })}
                className={`px-3 py-2.5 min-h-[44px] rounded-xl text-sm font-medium border transition-all cursor-pointer ${
                  draft.messageLength === opt.id
                    ? 'bg-[#D7B472]/15 border-[#D7B472] text-[#141311] dark:text-[#F6F2E9]'
                    : 'bg-black/[0.03] dark:bg-[#08080C]/80 border-black/[0.08] dark:border-[#EBD4A8]/[0.09] text-[#646058] dark:text-[#A8A092] hover:border-[#D7B472]/40'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-[#181715] dark:text-[#F4F1EC]">
            {ui === 'so' ? '4. Dabeecadda wadahadalka' : '4. Natural communication style'}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: 'casual', label: ui === 'so' ? 'Caadi' : 'Casual' },
                { id: 'funny', label: ui === 'so' ? 'Qosol' : 'Funny' },
                { id: 'serious', label: ui === 'so' ? 'Dhab ah' : 'Serious' },
                { id: 'romantic', label: ui === 'so' ? 'Jacayl' : 'Romantic' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDraft({ ...draft, vibe: opt.id })}
                className={`px-3 py-2.5 min-h-[44px] rounded-xl text-sm font-medium border transition-all cursor-pointer ${
                  draft.vibe === opt.id
                    ? 'bg-[#D7B472]/15 border-[#D7B472] text-[#141311] dark:text-[#F6F2E9]'
                    : 'bg-black/[0.03] dark:bg-[#08080C]/80 border-black/[0.08] dark:border-[#EBD4A8]/[0.09] text-[#646058] dark:text-[#A8A092] hover:border-[#D7B472]/40'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-[#181715] dark:text-[#F4F1EC]">
            {ui === 'so' ? '5. Habka hadalka' : '5. Conversation preference'}
          </p>
          <div className="grid grid-cols-2 gap-2 max-w-sm">
            {(
              [
                { id: 'direct', label: ui === 'so' ? 'Toos ah' : 'Direct' },
                { id: 'playful', label: ui === 'so' ? 'Kaftan leh' : 'Playful' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDraft({ ...draft, approach: opt.id })}
                className={`px-3 py-2.5 min-h-[44px] rounded-xl text-sm font-medium border transition-all cursor-pointer ${
                  draft.approach === opt.id
                    ? 'bg-[#D7B472]/15 border-[#D7B472] text-[#141311] dark:text-[#F6F2E9]'
                    : 'bg-black/[0.03] dark:bg-[#08080C]/80 border-black/[0.08] dark:border-[#EBD4A8]/[0.09] text-[#646058] dark:text-[#A8A092] hover:border-[#D7B472]/40'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="style-notes"
            className="block text-sm font-medium text-[#181715] dark:text-[#F4F1EC]"
          >
            {ui === 'so'
              ? '6. Faahfaahin gaar ah (ikhtiyaari)'
              : '6. Personal texting note (optional)'}
          </label>
          <textarea
            id="style-notes"
            rows={2}
            maxLength={300}
            value={draft.styleNotes}
            onChange={(e) => setDraft({ ...draft, styleNotes: e.target.value })}
            placeholder={
              ui === 'so'
                ? 'Tusaale: Ma isticmaalo emojis badan, waxaan jecelahay hadal kooban.'
                : 'e.g. Minimal emojis, calm understated tone.'
            }
            className="w-full rounded-xl bg-[#F8F7F4] dark:bg-[#0D0D11] border border-black/[0.09] dark:border-white/[0.09] px-4 py-2.5 text-sm text-[#181715] dark:text-[#F4F1EC] focus:outline-none focus:ring-2 focus:ring-[#C9965A]"
          />
        </div>

        {(draft.likedTones.length > 0 || draft.dislikedTones.length > 0 || feedbackSummary.totalEvents > 0) && (
          <div className="pt-4 border-t border-black/[0.06] dark:border-[#EBD4A8]/[0.08] text-xs text-[#646058] dark:text-[#A8A092] space-y-1">
            {draft.likedTones.length > 0 && (
              <p>
                <span className="font-medium text-[#141311] dark:text-[#EFEAE0]">
                  {ui === 'so' ? 'Qaababka aad jeceshahay: ' : 'Liked tones: '}
                </span>
                {draft.likedTones.join(', ')}
              </p>
            )}
            {draft.dislikedTones.length > 0 && (
              <p>
                <span className="font-medium text-[#141311] dark:text-[#EFEAE0]">
                  {ui === 'so' ? 'La yareeyay: ' : 'Dialed back: '}
                </span>
                {draft.dislikedTones.join(', ')}
              </p>
            )}
            <p className="tabular-nums">
              {ui === 'so'
                ? `${feedbackSummary.likedCount} faa'iido leh · ${feedbackSummary.dislikedCount} la hagaajiyay`
                : `${feedbackSummary.likedCount} helpful · ${feedbackSummary.dislikedCount} adjusted`}
            </p>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#9A6630] dark:text-[#C9965A] animate-pop-in">
              <Check className="w-3.5 h-3.5" />
              {ui === 'so' ? 'Waa la kaydiyay' : 'Saved'}
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="zuko-btn-gold px-6 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold disabled:opacity-55 disabled:pointer-events-none cursor-pointer"
          >
            {saving
              ? '...'
              : ui === 'so'
              ? 'Kaydi Qaabkayga'
              : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Data & Privacy */}
      <section className="zuko-glass rounded-2xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Shield className="w-5 h-5 text-[#9A6630] dark:text-[#C9965A] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-[#181715] dark:text-[#F4F1EC]">
              {ui === 'so' ? 'Xogta & Asturnaanta' : 'Data & Privacy'}
            </h2>
            <p className="text-xs text-[#625D56] dark:text-[#9E9890] leading-relaxed">
              {ui === 'so'
                ? 'Wadahadalladaadu si gaar ah ayay ugu kaydsan yihiin adiga — login looma baahna, sawirradana laguma kaydiyo server-ka.'
                : 'Your profiles, preferences, and saved responses persist privately in the app database without requiring login. Uploaded screenshots are analyzed in memory and never saved to disk.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-black/[0.06] dark:border-white/[0.06] text-xs">
          <div>
            <p className="font-mono text-lg font-semibold text-[#181715] dark:text-[#F4F1EC] tabular-nums">
              {storageStats.conversations}
            </p>
            <p className="text-[#625D56] dark:text-[#9E9890]">
              {ui === 'so' ? 'Profiles' : 'Conversations'}
            </p>
          </div>
          <div>
            <p className="font-mono text-lg font-semibold text-[#181715] dark:text-[#F4F1EC] tabular-nums">
              {storageStats.messages}
            </p>
            <p className="text-[#625D56] dark:text-[#9E9890]">
              {ui === 'so' ? 'Fariimo' : 'Messages'}
            </p>
          </div>
          <div>
            <p className="font-mono text-lg font-semibold text-[#181715] dark:text-[#F4F1EC] tabular-nums">
              {storageStats.savedResponses}
            </p>
            <p className="text-[#625D56] dark:text-[#9E9890]">
              {ui === 'so' ? 'La keydiyay' : 'Saved replies'}
            </p>
          </div>
          <div>
            <p className="font-mono text-lg font-semibold text-[#181715] dark:text-[#F4F1EC] tabular-nums">
              {storageStats.feedbackEvents}
            </p>
            <p className="text-[#625D56] dark:text-[#9E9890]">
              {ui === 'so' ? 'Jawaab-celin' : 'Feedback'}
            </p>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void onExportData()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-xl text-xs font-medium bg-[#F1EFEA] dark:bg-[#1C1C24] text-[#181715] dark:text-[#E5E1DA] hover:bg-[#E7E4DC] dark:hover:bg-[#252530] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {ui === 'so' ? 'Soo degso Xogta (JSON)' : 'Export my data (JSON)'}
          </button>

          {confirmClear ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={clearing}
                onClick={() => void handleClear()}
                className="px-4 py-2.5 min-h-[40px] rounded-xl text-xs font-semibold bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {clearing
                  ? '...'
                  : ui === 'so'
                  ? 'Haa, dhammaan tirtir'
                  : 'Confirm delete all'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-2 text-xs text-[#625D56] dark:text-[#9E9890] cursor-pointer"
              >
                {ui === 'so' ? 'Jooji' : 'Cancel'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-xl text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {ui === 'so' ? 'Tirtir dhammaan xogta' : 'Clear all stored data'}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
