import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { playCopySound } from '../lib/soundFeedback';
import { ZukoMark3D } from './ZukoMark3D';
import {
  PERSON_GENDER_OPTIONS,
  PLATFORMS,
  RELATIONSHIP_STAGE_OPTIONS,
  REPLY_STYLES,
  type ChatLanguage,
  type ConversationProfile,
  type MessagingPlatform,
  type PersonGender,
  type RelationshipStage,
  type SavedResponseItem,
  type UiLanguage,
} from '../types/zuko';

interface HistoryViewProps {
  uiLanguage: UiLanguage;
  conversations: ConversationProfile[];
  savedResponses: SavedResponseItem[];
  activeConversationId: string | null;
  onOpenConversation: (conv: ConversationProfile) => void;
  onCreateConversation: (input: {
    title: string;
    personName: string;
    mode: ConversationProfile['mode'];
    platform: MessagingPlatform;
    language: ChatLanguage;
    recipientGender?: PersonGender;
    relationshipStage?: RelationshipStage;
  }) => Promise<void>;
  onRenameConversation: (id: string, title: string, personName: string) => Promise<void>;
  onDeleteConversation: (id: string) => Promise<void>;
  onDeleteSavedResponse: (id: string) => Promise<void>;
}

export function HistoryView({
  uiLanguage,
  conversations,
  savedResponses,
  activeConversationId,
  onOpenConversation,
  onCreateConversation,
  onRenameConversation,
  onDeleteConversation,
  onDeleteSavedResponse,
}: HistoryViewProps) {
  const [tab, setTab] = useState<'profiles' | 'saved'>('profiles');
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<string>('all');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newMode, setNewMode] = useState<ConversationProfile['mode']>('new-girl');
  const [newPlatform, setNewPlatform] = useState<MessagingPlatform>('whatsapp');
  const [newLang, setNewLang] = useState<ChatLanguage>('en');
  const [newGender, setNewGender] = useState<PersonGender | ''>('');
  const [newRel, setNewRel] = useState<RelationshipStage | ''>('');
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPerson, setEditPerson] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      await onCreateConversation({
        personName: newName.trim(),
        title: newTitle.trim() || `${newName.trim()} chat`,
        mode: newMode,
        platform: newPlatform,
        language: newLang,
        recipientGender: newGender || undefined,
        relationshipStage: newRel || undefined,
      });
      setNewName('');
      setNewTitle('');
      setNewGender('');
      setNewRel('');
      setShowCreate(false);
    } finally {
      setCreating(false);
    }
  };

  const handleCopySaved = async (id: string, text: string) => {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.focus();
        area.select();
        ok = document.execCommand('copy');
        document.body.removeChild(area);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      playCopySound();
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    }
  };

  const filteredConversations = conversations.filter((c) => {
    const matchesMode = modeFilter === 'all' || c.mode === modeFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.personName.toLowerCase().includes(q) ||
      c.lastMessagePreview.toLowerCase().includes(q);
    return matchesMode && matchesSearch;
  });

  const filteredSaved = savedResponses.filter((sr) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      sr.message.toLowerCase().includes(q) ||
      sr.style.toLowerCase().includes(q) ||
      sr.contextPreview.toLowerCase().includes(q)
    );
  });

  const formatDate = (ms: number) => {
    try {
      return new Date(ms).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return '';
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-10 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#141417] dark:text-[#F4F3EF]">
            {uiLanguage === 'so' ? 'Taariikhda' : 'History'}
          </h1>
          <p className="text-sm text-[#5E5D58] dark:text-[#9A99A1]">
            {uiLanguage === 'so'
              ? 'Wadahadallada iyo jawaabaha aad keydisay.'
              : 'Saved conversations and responses.'}
          </p>
        </div>

        {tab === 'profiles' && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="zuko-btn-gold inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {uiLanguage === 'so' ? 'Profile Cusub' : 'New Profile'}
          </button>
        )}
      </div>

      {/* Primary Section Tabs */}
      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.05] border border-black/[0.06] dark:border-[#EBD4A8]/[0.08]">
        <button
          type="button"
          onClick={() => setTab('profiles')}
          className={`px-4 py-2 min-h-[40px] text-xs font-medium rounded-lg whitespace-nowrap transition-all cursor-pointer ${
            tab === 'profiles'
              ? 'bg-[#D7B472]/18 text-[#8F6226] dark:text-[#F4DFB0] border border-[#D7B472]/35'
              : 'text-[#646058] dark:text-[#A8A092] border border-transparent'
          }`}
        >
          {uiLanguage === 'so' ? 'Wadahadallada' : 'Conversations'}{' '}
          <span className="tabular-nums opacity-75">({conversations.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('saved')}
          className={`px-4 py-2 min-h-[40px] text-xs font-medium rounded-lg whitespace-nowrap transition-all cursor-pointer ${
            tab === 'saved'
              ? 'bg-[#D7B472]/18 text-[#8F6226] dark:text-[#F4DFB0] border border-[#D7B472]/35'
              : 'text-[#646058] dark:text-[#A8A092] border border-transparent'
          }`}
        >
          {uiLanguage === 'so' ? 'Jawaabaha la keydiyay' : 'Saved Responses'}{' '}
          <span className="tabular-nums opacity-75">({savedResponses.length})</span>
        </button>
      </div>

      {/* Create Profile Form */}
      {tab === 'profiles' && showCreate && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="zuko-glass zuko-animated-border is-active rounded-[22px] p-5 space-y-4 animate-fade-up"
        >
          <h2 className="font-display text-sm font-semibold text-[#141311] dark:text-[#F6F2E9]">
            {uiLanguage === 'so' ? 'Abuur wadahadal qof cusub' : 'Create Conversation Profile'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              maxLength={80}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={uiLanguage === 'so' ? 'Magaca' : 'Person name'}
              className="px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#F6F6F4] dark:bg-[#0D0D12] border border-black/[0.09] dark:border-white/[0.09] text-sm text-[#141417] dark:text-[#F4F3EF] focus:outline-none focus:ring-2 focus:ring-[#C9965A]"
            />
            <input
              type="text"
              maxLength={120}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={uiLanguage === 'so' ? 'Cinwaan (ikhtiyaari)' : 'Title (optional)'}
              className="px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#F6F6F4] dark:bg-[#0D0D12] border border-black/[0.09] dark:border-white/[0.09] text-sm text-[#141417] dark:text-[#F4F3EF] focus:outline-none focus:ring-2 focus:ring-[#C9965A]"
            />
            <select
              value={newMode}
              onChange={(e) => setNewMode(e.target.value as ConversationProfile['mode'])}
              className="px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#F6F6F4] dark:bg-[#0D0D12] border border-black/[0.09] dark:border-white/[0.09] text-sm text-[#141417] dark:text-[#F4F3EF] focus:outline-none focus:ring-2 focus:ring-[#C9965A]"
            >
              <option value="new-girl">New Girl</option>
              <option value="relationship">Relationship</option>
              <option value="screenshot">Screenshots</option>
              <option value="coach">Coach</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newPlatform}
                onChange={(e) => setNewPlatform(e.target.value as MessagingPlatform)}
                className="px-3 py-2.5 min-h-[44px] rounded-xl bg-[#F8F7F4] dark:bg-[#0D0D11] border border-black/[0.09] dark:border-white/[0.09] text-sm text-[#181715] dark:text-[#F4F1EC]"
              >
                {PLATFORMS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              <select
                value={newLang}
                onChange={(e) => setNewLang(e.target.value as ChatLanguage)}
                className="px-3 py-2.5 min-h-[44px] rounded-xl bg-[#F8F7F4] dark:bg-[#0D0D11] border border-black/[0.09] dark:border-white/[0.09] text-sm text-[#181715] dark:text-[#F4F1EC]"
              >
                <option value="en">English</option>
                <option value="so">Somali</option>
                <option value="mixed">Mix</option>
              </select>
            </div>
            <select
              value={newGender}
              onChange={(e) => setNewGender(e.target.value as PersonGender | '')}
              className="px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#F8F7F4] dark:bg-[#0D0D11] border border-black/[0.09] dark:border-white/[0.09] text-sm text-[#181715] dark:text-[#F4F1EC]"
            >
              <option value="">
                {uiLanguage === 'so' ? 'Yaa kula hadlaya? (Ikhtiyaari)' : 'Who are you talking to?'}
              </option>
              {PERSON_GENDER_OPTIONS.map((g) => (
                <option key={g.id} value={g.id}>
                  {uiLanguage === 'so' ? g.labelSo : g.labelEn}
                </option>
              ))}
            </select>
            <select
              value={newRel}
              onChange={(e) => setNewRel(e.target.value as RelationshipStage | '')}
              className="px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#F8F7F4] dark:bg-[#0D0D11] border border-black/[0.09] dark:border-white/[0.09] text-sm text-[#181715] dark:text-[#F4F1EC]"
            >
              <option value="">
                {uiLanguage === 'so' ? 'Qofkaasi waa kuma? (Ikhtiyaari)' : 'Relationship (Optional)'}
              </option>
              {RELATIONSHIP_STAGE_OPTIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {uiLanguage === 'so' ? r.labelSo : r.labelEn}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-xl text-xs font-medium text-[#625D56] dark:text-[#A49E96] cursor-pointer"
            >
              {uiLanguage === 'so' ? 'Jooji' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={creating || !newName.trim()}
              className="zuko-btn-gold px-5 py-2 min-h-[40px] rounded-xl text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {creating ? '...' : uiLanguage === 'so' ? 'Abuur' : 'Create Profile'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Mode Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8C857B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === 'profiles'
                ? uiLanguage === 'so'
                  ? 'Raadi magac ama cinwaan...'
                  : 'Search by name or message...'
                : uiLanguage === 'so'
                ? 'Raadi jawaab la keydiyay...'
                : 'Search saved responses...'
            }
            className="zuko-glass w-full pl-10 pr-4 py-2.5 min-h-[44px] rounded-xl text-sm text-[#141311] dark:text-[#F6F2E9] placeholder:text-[#868178] focus:outline-none focus:ring-2 focus:ring-[#D7B472]"
          />
        </div>
        {tab === 'profiles' && (
          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.05] border border-black/[0.06] dark:border-[#EBD4A8]/[0.08] overflow-x-auto shrink-0">
            {[
              { id: 'all', label: uiLanguage === 'so' ? 'Dhammaan' : 'All' },
              { id: 'new-girl', label: uiLanguage === 'so' ? 'Gabadh Cusub' : 'New Girl' },
              { id: 'relationship', label: uiLanguage === 'so' ? 'Xiriirka' : 'Relationship' },
              { id: 'screenshot', label: uiLanguage === 'so' ? 'Sawirro' : 'Screenshots' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setModeFilter(f.id)}
                className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                  modeFilter === f.id
                    ? 'bg-[#D7B472]/18 text-[#8F6226] dark:text-[#F4DFB0] border border-[#D7B472]/35'
                    : 'text-[#646058] dark:text-[#A8A092] border border-transparent'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab Content */}
      {tab === 'profiles' ? (
        filteredConversations.length === 0 ? (
          <div className="zuko-glass rounded-2xl p-10 text-center flex flex-col items-center space-y-3">
            <ZukoMark3D size="sm" float />
            <p className="text-sm font-medium text-[#141417] dark:text-[#F6F3EC]">
              {conversations.length === 0
                ? uiLanguage === 'so'
                  ? 'Weli wax wadahadal ah ma kaydin.'
                  : 'No saved conversations yet.'
                : uiLanguage === 'so'
                ? 'Wax natiijo ah lama helin.'
                : 'No profiles match your search.'}
            </p>
            <p className="text-xs text-[#5E5D58] dark:text-[#A39F97]">
              {uiLanguage === 'so'
                ? 'Marka aad jawaab samayso taabo "Keydi" ama abuur profile cusub.'
                : 'Save any analysis or create a profile above to continue across reloads.'}
            </p>
          </div>
        ) : (
          <div className="zuko-glass rounded-2xl divide-y divide-black/[0.06] dark:divide-white/[0.06] overflow-hidden">
            {filteredConversations.map((conv) => {
              const isEditing = editingId === conv.id;
              const isConfirmingDelete = confirmDeleteId === conv.id;
              const isActive = conv.id === activeConversationId;

              return (
                <div
                  key={conv.id}
                  className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isActive ? 'bg-[#9A6630]/6 dark:bg-[#C9965A]/8' : ''
                  }`}
                >
                  {isEditing ? (
                    <div className="flex-1 flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={editPerson}
                        onChange={(e) => setEditPerson(e.target.value)}
                        className="px-3 py-2 rounded-lg bg-[#F8F7F4] dark:bg-[#0D0D11] border border-black/[0.09] dark:border-white/[0.09] text-sm text-[#181715] dark:text-[#F4F1EC]"
                        placeholder="Person"
                      />
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-lg bg-[#F8F7F4] dark:bg-[#0D0D11] border border-black/[0.09] dark:border-white/[0.09] text-sm text-[#181715] dark:text-[#F4F1EC]"
                        placeholder="Title"
                      />
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await onRenameConversation(conv.id, editTitle, editPerson);
                            setEditingId(null);
                          }}
                          className="w-9 h-9 rounded-lg bg-[#9A6630] dark:bg-[#C9965A] text-white dark:text-[#0A0A0D] flex items-center justify-center cursor-pointer"
                          aria-label="Save rename"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="w-9 h-9 rounded-lg bg-[#ECEAE5] dark:bg-[#1E1E27] text-[#625D56] flex items-center justify-center cursor-pointer"
                          aria-label="Cancel rename"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenConversation(conv)}
                        className="flex-1 min-w-0 text-left space-y-1 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 text-sm font-semibold text-[#181715] dark:text-[#F4F1EC]">
                          <span className="truncate">{conv.title}</span>
                          {isActive && (
                            <span className="text-[11px] font-medium text-[#8F6226] dark:text-[#F4DFB0]">
                              · {uiLanguage === 'so' ? 'Furan' : 'Active'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#646058] dark:text-[#A8A092]">
                          <span>{conv.personName}</span>
                          {conv.recipientGender && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>
                                {PERSON_GENDER_OPTIONS.find((g) => g.id === conv.recipientGender)?.[
                                  uiLanguage === 'so' ? 'labelSo' : 'labelEn'
                                ] || conv.recipientGender}
                              </span>
                            </>
                          )}
                          <span aria-hidden="true"> · </span>
                          <span className="capitalize">{conv.platform}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="tabular-nums">
                            {conv.turnCount} {uiLanguage === 'so' ? 'fariin' : 'turns'}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{formatDate(conv.updatedAtMs)}</span>
                        </p>
                        {conv.lastMessagePreview && (
                          <p className="text-xs text-[#8C857B] truncate max-w-xl">
                            {conv.lastMessagePreview}
                          </p>
                        )}
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenConversation(conv)}
                          className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] rounded-xl text-xs font-medium bg-[#F1EFEA] dark:bg-[#1C1C24] text-[#181715] dark:text-[#E5E1DA] hover:bg-[#E7E4DC] dark:hover:bg-[#252530] cursor-pointer"
                        >
                          {uiLanguage === 'so' ? 'Sii wad' : 'Continue'}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(conv.id);
                            setEditTitle(conv.title);
                            setEditPerson(conv.personName);
                          }}
                          aria-label="Rename conversation"
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-[#8C857B] hover:text-[#181715] dark:hover:text-[#F4F1EC] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>

                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteConversation(conv.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-red-600 text-white cursor-pointer"
                            >
                              {uiLanguage === 'so' ? 'Tirtir' : 'Delete'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 rounded-lg text-xs text-[#625D56] dark:text-[#9E9890] cursor-pointer"
                            >
                              {uiLanguage === 'so' ? 'Maya' : 'No'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(conv.id)}
                            aria-label="Delete conversation"
                            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#8C857B] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : filteredSaved.length === 0 ? (
        <div className="zuko-glass rounded-2xl p-10 text-center flex flex-col items-center space-y-3">
          <ZukoMark3D size="sm" float />
          <p className="text-sm font-medium text-[#141417] dark:text-[#F6F3EC]">
            {uiLanguage === 'so' ? 'Weli wax jawaab ah ma calaamadaysan.' : 'No saved replies yet.'}
          </p>
          <p className="text-xs text-[#5E5D58] dark:text-[#A39F97]">
            {uiLanguage === 'so'
              ? 'Taabo calaamadda bookmark-ka ee jawaab kasta si aad halkan ugu keydiso.'
              : 'Tap the bookmark icon on any generated reply card to save it here.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredSaved.map((sr) => {
            const meta = REPLY_STYLES.find((s) => s.id === sr.style);
            const copied = copiedId === sr.id;
            return (
              <article
                key={sr.id}
                className="zuko-glass relative overflow-hidden rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#D4A35F]/35 transition-colors"
              >
                {copied && (
                  <div
                    className="pointer-events-none absolute inset-0 rounded-2xl border border-[#D4A35F]/65 bg-[#D4A35F]/6 animate-copy-flash"
                    aria-hidden="true"
                  />
                )}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-[#625D56] dark:text-[#9E9890]">
                    <span className="font-medium text-[#9A6630] dark:text-[#C9965A]">
                      {uiLanguage === 'so' ? meta?.labelSo || sr.style : meta?.label || sr.style}
                    </span>
                    <span className="tabular-nums">{formatDate(sr.createdAtMs)}</span>
                  </div>
                  <p className="text-[15px] leading-relaxed text-[#181715] dark:text-[#F6F3EE]">
                    {sr.message}
                  </p>
                  {sr.whyItWorks && (
                    <p className="text-xs text-[#625D56] dark:text-[#9E9890] leading-relaxed">
                      {sr.whyItWorks}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopySaved(sr.id, sr.message)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      copied
                        ? 'zuko-btn-gold animate-pop-in'
                        : 'bg-black/[0.05] dark:bg-white/[0.07] text-[#141311] dark:text-[#EFEAE0] hover:bg-[#D7B472]/15'
                    }`}
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied
                      ? uiLanguage === 'so'
                        ? 'La koobiyeeyay'
                        : 'Copied'
                      : uiLanguage === 'so'
                      ? 'Koobiyee'
                      : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteSavedResponse(sr.id)}
                    aria-label="Delete saved reply"
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-[#8C857B] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
