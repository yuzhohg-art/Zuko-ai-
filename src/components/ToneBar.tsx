import {
  REPLY_STYLES,
  type ChatLanguage,
  type ReplyStyle,
  type UiLanguage,
} from '../types/zuko';

interface ToneBarProps {
  style: ReplyStyle;
  onStyleChange: (style: ReplyStyle) => void;
  language: ChatLanguage;
  onLanguageChange: (lang: ChatLanguage) => void;
  uiLanguage: UiLanguage;
  compact?: boolean;
}

const LANG_OPTIONS: { id: ChatLanguage; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'so', label: 'Somali' },
  { id: 'mixed', label: 'Mix' },
];

export function ToneBar({
  style,
  onStyleChange,
  language,
  onLanguageChange,
  uiLanguage,
  compact = false,
}: ToneBarProps) {
  return (
    <div className={`flex flex-col ${compact ? 'gap-2' : 'gap-3'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#ECEAE5] dark:bg-[#191920] overflow-x-auto max-w-full">
          {REPLY_STYLES.map((item) => {
            const active = style === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onStyleChange(item.id)}
                title={item.hint}
                className={`px-3 py-1.5 min-h-[38px] text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9965A] cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#0D0D11] text-[#181715] dark:text-[#F4F1EC] shadow-xs'
                    : 'text-[#625D56] dark:text-[#9E9890] hover:text-[#181715] dark:hover:text-[#F4F1EC]'
                }`}
              >
                {uiLanguage === 'so' ? item.labelSo : item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#ECEAE5] dark:bg-[#191920] shrink-0">
          {LANG_OPTIONS.map((opt) => {
            const active = language === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onLanguageChange(opt.id)}
                className={`px-3 py-1.5 min-h-[38px] text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9965A] cursor-pointer ${
                  active
                    ? 'bg-[#9A6630] dark:bg-[#C9965A] text-white dark:text-[#0A0A0D]'
                    : 'text-[#625D56] dark:text-[#9E9890] hover:text-[#181715] dark:hover:text-[#F4F1EC]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
