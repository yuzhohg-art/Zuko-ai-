import { useState } from 'react';
import { ArrowRight, Check, Pencil, UserRound } from 'lucide-react';
import {
  PERSON_GENDER_OPTIONS,
  RELATIONSHIP_STAGE_OPTIONS,
  type PersonGender,
  type RecipientContext,
  type RelationshipStage,
  type UiLanguage,
} from '../types/zuko';

interface RecipientSelectorProps {
  value: RecipientContext;
  onChange: (next: RecipientContext) => void;
  uiLanguage: UiLanguage;
  forceOpen?: boolean;
  highlightWarning?: boolean;
}

export function RecipientSelector({
  value,
  onChange,
  uiLanguage,
  forceOpen = false,
  highlightWarning = false,
}: RecipientSelectorProps) {
  const [editing, setEditing] = useState(false);

  const isComplete = Boolean(value.gender && value.relationship);
  const showQuestions = forceOpen || editing || !isComplete;
  const showStepTwo = Boolean(value.gender || value.relationship);

  const formatGenderLabel = (id: PersonGender | null) => {
    const item = PERSON_GENDER_OPTIONS.find((g) => g.id === id);
    if (!item) return '';
    return uiLanguage === 'so' ? item.labelSo : item.labelEn;
  };

  const formatRelationshipLabel = (id: RelationshipStage) => {
    if (id === 'partner') {
      if (uiLanguage === 'so') return value.gender === 'boy' ? 'Saaxiibkayga' : 'Saaxiibteyda';
      return value.gender === 'boy' ? 'Boyfriend' : 'Girlfriend';
    }
    if (id === 'other') {
      return uiLanguage === 'so' ? 'Qof kale' : 'Other';
    }
    const item = RELATIONSHIP_STAGE_OPTIONS.find((r) => r.id === id);
    if (!item) return '';
    return uiLanguage === 'so' ? item.labelSo : item.labelEn;
  };

  if (!showQuestions && isComplete) {
    return (
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.045] border border-black/[0.07] dark:border-white/[0.08] animate-fade-up">
        <div className="flex items-center gap-2 text-xs text-[#5E5D58] dark:text-[#A39F97] min-w-0">
          <UserRound className="w-3.5 h-3.5 text-[#9E6828] dark:text-[#D7B472] shrink-0" />
          <span className="font-semibold text-[#141417] dark:text-[#F6F3EC]">
            {formatGenderLabel(value.gender)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate">
            {value.relationship ? formatRelationshipLabel(value.relationship) : ''}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-medium text-[#9E6828] dark:text-[#F0CE91] hover:bg-[#D7B472]/12 transition-colors shrink-0 cursor-pointer"
        >
          <Pencil className="w-3 h-3" />
          {uiLanguage === 'so' ? 'Beddel' : 'Change'}
        </button>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl p-4 sm:p-5 space-y-5 border transition-all animate-fade-up ${
        highlightWarning
          ? 'bg-amber-50/70 dark:bg-[#1D170E]/90 border-amber-500/60'
          : 'bg-black/[0.025] dark:bg-white/[0.03] border-black/[0.07] dark:border-white/[0.08]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-[#9E6828] dark:text-[#F0CE91]">
          {uiLanguage === 'so'
            ? 'Xogta qofka si jawaabtu u noqoto mid dabiici ah'
            : 'Set the context once for tailored replies'}
        </p>
        {isComplete && (
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="text-xs font-medium text-[#5E5D58] dark:text-[#A39F97] hover:text-[#141417] dark:hover:text-[#F6F3EC] cursor-pointer"
          >
            {uiLanguage === 'so' ? 'Haye' : 'Done'}
          </button>
        )}
      </div>

      {/* Step 1: Girl / Boy */}
      <div className="space-y-2.5">
        <p className="font-display text-sm sm:text-base font-medium text-[#141417] dark:text-[#F6F3EC]">
          {uiLanguage === 'so' ? 'Yaa kula hadlaya?' : 'Who are you talking to?'}
        </p>
        <div className="grid grid-cols-2 gap-3 max-w-sm">
          {PERSON_GENDER_OPTIONS.map((opt) => {
            const active = value.gender === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ ...value, gender: opt.id })}
                className={`group relative px-4 py-3.5 min-h-[52px] rounded-xl text-sm font-semibold border transition-all duration-150 active:scale-[0.97] flex items-center justify-between cursor-pointer ${
                  active
                    ? 'border-[#D7B472] bg-[#D7B472]/15 text-[#141417] dark:text-[#F6F3EC] shadow-xs'
                    : 'border-black/[0.08] dark:border-white/[0.09] bg-white/80 dark:bg-[#0D0D13]/90 text-[#5E5D58] dark:text-[#A39F97] hover:border-[#D7B472]/50 hover:text-[#141417] dark:hover:text-[#F6F3EC]'
                }`}
              >
                <span>{uiLanguage === 'so' ? opt.labelSo : opt.labelEn}</span>
                {active ? (
                  <Check className="w-4 h-4 text-[#9E6828] dark:text-[#F0CE91] animate-pop-in" />
                ) : (
                  <ArrowRight className="w-3.5 h-3.5 opacity-40 group-hover:opacity-80 group-hover:translate-x-0.5 transition-all" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Relationship — smoothly revealed after Step 1 */}
      {showStepTwo && (
        <div className="space-y-2.5 pt-2 border-t border-black/[0.06] dark:border-white/[0.07] animate-fade-up">
          <p className="font-display text-sm sm:text-base font-medium text-[#141417] dark:text-[#F6F3EC]">
            {uiLanguage === 'so' ? 'Qofkaasi waa kuma?' : "What's the relationship?"}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {RELATIONSHIP_STAGE_OPTIONS.map((opt) => {
              const active =
                value.relationship === opt.id ||
                (value.relationship === 'partner' &&
                  ((opt.id === 'girlfriend' && value.gender !== 'boy') ||
                    (opt.id === 'boyfriend' && value.gender === 'boy')));
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    const inferredGender: PersonGender | null =
                      opt.id === 'girlfriend'
                        ? 'girl'
                        : opt.id === 'boyfriend'
                        ? 'boy'
                        : value.gender;
                    onChange({ gender: inferredGender, relationship: opt.id });
                    if (inferredGender) setEditing(false);
                  }}
                  className={`px-3.5 py-2.5 min-h-[46px] rounded-xl text-left text-xs sm:text-sm font-medium border transition-all duration-150 active:scale-[0.98] flex items-center justify-between gap-2 cursor-pointer ${
                    active
                      ? 'border-[#D7B472] bg-[#D7B472]/15 text-[#141417] dark:text-[#F6F3EC]'
                      : 'border-black/[0.08] dark:border-white/[0.08] bg-white/80 dark:bg-[#0D0D13]/90 text-[#5E5D58] dark:text-[#A39F97] hover:border-[#D7B472]/45 hover:text-[#141417] dark:hover:text-[#F6F3EC]'
                  }`}
                >
                  <span className="truncate">
                    {uiLanguage === 'so' ? opt.labelSo : opt.labelEn}
                  </span>
                  {active && (
                    <Check className="w-3.5 h-3.5 text-[#9E6828] dark:text-[#F0CE91] shrink-0 animate-pop-in" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
