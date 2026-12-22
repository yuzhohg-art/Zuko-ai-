import type { UiLanguage } from '../types/zuko';

interface UiCopy {
  nav: {
    dashboard: string;
    newGirl: string;
    screenshots: string;
    coach: string;
    history: string;
    settings: string;
  };
  heroHeading: string;
  heroSub: string;
  quickPlaceholder: string;
  quickAction: string;
  saveToHistory: string;
  saved: string;
  copy: string;
  copied: string;
  regenerate: string;
  whyItWorks: string;
  analyzeBtn: string;
  analyzing: string;
  generateBtn: string;
  generating: string;
  uploadTitle: string;
  uploadHint: string;
  bestReply: string;
  alternatives: string;
  understanding: string;
  nextStep: string;
  signalsTitle: string;
  transcriptTitle: string;
  honestAdvice: string;
  newSession: string;
}

const EN_COPY: UiCopy = {
  nav: {
    dashboard: 'Home',
    newGirl: 'New Girl',
    screenshots: 'Screenshots',
    coach: 'Coach',
    history: 'History',
    settings: 'Settings',
  },
  heroHeading: 'Always Know What to Say',
  heroSub: 'Your personal AI assistant for conversations, dating and relationships.',
  quickPlaceholder: 'Type a message, paste what they sent, or explain the situation...',
  quickAction: 'Generate Reply',
  saveToHistory: 'Save Chat',
  saved: 'Saved',
  copy: 'Copy',
  copied: 'Copied',
  regenerate: 'Regenerate',
  whyItWorks: 'Why it works',
  analyzeBtn: 'Analyze Screenshots',
  analyzing: 'Reading screenshots...',
  generateBtn: 'Generate Reply',
  generating: 'Writing replies...',
  uploadTitle: 'Drop screenshots here or browse',
  uploadHint: 'PNG, JPEG, or WebP · Up to 5 screenshots',
  bestReply: 'Best reply',
  alternatives: 'Alternative replies',
  understanding: 'Conversation understanding',
  nextStep: 'Suggested next message',
  signalsTitle: 'Possible signals',
  transcriptTitle: 'Transcript',
  honestAdvice: 'Honest take',
  newSession: 'New chat',
};

const SO_COPY: UiCopy = {
  nav: {
    dashboard: 'Home',
    newGirl: 'Gabadh Cusub',
    screenshots: 'Sawirro',
    coach: 'La-taliye',
    history: 'Taariikh',
    settings: 'Dejinta',
  },
  heroHeading: 'Mar Walba Ogow Waxaad Dhahdo',
  heroSub: 'Kaaliyahaaga AI ee wadahadalka, shukaansiga iyo xiriirka.',
  quickPlaceholder: 'Qor fariin, ku dheji waxay ku soo dirtay, ama sharax xaaladda...',
  quickAction: 'Samee Jawaab',
  saveToHistory: 'Keydi',
  saved: 'La keydiyay',
  copy: 'Koobiyee',
  copied: 'La koobiyeeyay',
  regenerate: 'Mid kale',
  whyItWorks: 'Sababta',
  analyzeBtn: 'Falanqee Sawirrada',
  analyzing: 'Sawirrada waa la akhrinayaa...',
  generateBtn: 'Samee Jawaab',
  generating: 'Jawaabaha waa la diyaarinayaa...',
  uploadTitle: 'Sawirrada halkan ku soo tuur ama dooro',
  uploadHint: 'PNG, JPEG, ama WebP · Ilaa 5 sawir',
  bestReply: 'Jawaabta ugu fiican',
  alternatives: 'Jawaabo kale',
  understanding: 'Fahamka wadahadalka',
  nextStep: 'Fariinta xigta ee la soo jeediyay',
  signalsTitle: 'Calaamadaha suurtogalka ah',
  transcriptTitle: 'Qoraalka sawirka',
  honestAdvice: 'Talo run ah',
  newSession: 'Bilow cusub',
};

export function getCopy(lang: UiLanguage): UiCopy {
  return lang === 'so' ? SO_COPY : EN_COPY;
}
