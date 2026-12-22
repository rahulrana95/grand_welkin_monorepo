export type ThemeMode = 'dark' | 'light';

export interface Palette {
  bg: string;
  surface: string;
  subtle: string;
  border: string;
  ink: string;
  muted: string;
  accent: string;
  accentSoft: string;
  accentFg: string;
  cta: string;
  ctaFg: string;
  record: string;
  recordSoft: string;
  ok: string;
  okSoft: string;
  warn: string;
  warnSoft: string;
}

export const VN_PALETTES: Record<ThemeMode, Palette> = {
  light: {
    bg: '#F8F8FA',
    surface: '#FFFFFF',
    subtle: '#F1F2F6',
    border: '#E4E6ED',
    ink: '#17191F',
    muted: '#616877',
    accent: '#4C5FD5',
    accentSoft: '#EEF0FC',
    accentFg: '#FFFFFF',
    cta: '#181A20',
    ctaFg: '#FFFFFF',
    record: '#D94848',
    recordSoft: '#FDF0F0',
    ok: '#268459',
    okSoft: '#EBF7F1',
    warn: '#B86E18',
    warnSoft: '#FDF5E8',
  },
  dark: {
    bg: '#131519',
    surface: '#1A1D23',
    subtle: '#22262E',
    border: '#2C313B',
    ink: '#E2E5EC',
    muted: '#939AA8',
    accent: '#7F8FFF',
    accentSoft: 'rgba(127, 143, 255, 0.14)',
    accentFg: '#111318',
    cta: '#E2E5EC',
    ctaFg: '#14161B',
    record: '#E36B6B',
    recordSoft: 'rgba(227, 107, 107, 0.14)',
    ok: '#5EC293',
    okSoft: 'rgba(94, 194, 147, 0.13)',
    warn: '#E0A458',
    warnSoft: 'rgba(224, 164, 88, 0.14)',
  },
};

export type LocaleCode =
  | 'en'
  | 'hi'
  | 'es'
  | 'fr'
  | 'de'
  | 'it'
  | 'pt'
  | 'nl'
  | 'ja'
  | 'ko'
  | 'ar'
  | 'en-GB';

export interface LocaleMeta {
  code: LocaleCode;
  short: string;
  label: string;
  region: string;
  moPrice: string;
  yrPrice: string;
  rtl: boolean;
  strings: {
    tagline: string;
    library: string;
    importTab: string;
    record: string;
    ask: string;
    pro: string;
    startRec: string;
    stopRec: string;
    importAnything: string;
    askPlaceholder: string;
  };
}

const EN_STRINGS: LocaleMeta['strings'] = {
  tagline: 'Private · Bot-Free',
  library: 'Library',
  importTab: 'Import',
  record: 'Record',
  ask: 'Ask',
  pro: 'Pro',
  startRec: 'Start Recording',
  stopRec: 'Stop & Save',
  importAnything: 'Import anything',
  askPlaceholder: 'Ask across all your notes...',
};

export const LOCALES: LocaleMeta[] = [
  {
    code: 'en',
    short: 'EN',
    label: 'English (US)',
    region: 'US',
    moPrice: '$9.99/mo',
    yrPrice: '$49.99/yr',
    rtl: false,
    strings: EN_STRINGS,
  },
  {
    code: 'hi',
    short: 'HI',
    label: 'हिन्दी / India PPP',
    region: 'IN',
    moPrice: '₹299/mo',
    yrPrice: '₹1,499/yr',
    rtl: false,
    strings: {
      tagline: 'निजी · बॉट-फ्री',
      library: 'लाइब्रेरी',
      importTab: 'इम्पोर्ट',
      record: 'रिकॉर्ड',
      ask: 'पूछें',
      pro: 'प्रो',
      startRec: 'रिकॉर्डिंग शुरू करें',
      stopRec: 'रोकें और सेव करें',
      importAnything: 'कुछ भी इम्पोर्ट करें',
      askPlaceholder: 'अपने सभी नोट्स से पूछें...',
    },
  },
  {
    code: 'es',
    short: 'ES',
    label: 'Español',
    region: 'ES/MX',
    moPrice: '$6.99/mo',
    yrPrice: '$34.99/yr',
    rtl: false,
    strings: {
      tagline: 'Privado · Sin Bots',
      library: 'Biblioteca',
      importTab: 'Importar',
      record: 'Grabar',
      ask: 'Preguntar',
      pro: 'Pro',
      startRec: 'Iniciar grabación',
      stopRec: 'Detener y guardar',
      importAnything: 'Importa cualquier fuente',
      askPlaceholder: 'Pregunta en todas tus notas...',
    },
  },
  {
    code: 'fr',
    short: 'FR',
    label: 'Français',
    region: 'FR',
    moPrice: '€9.99/mo',
    yrPrice: '€49.99/yr',
    rtl: false,
    strings: {
      ...EN_STRINGS,
      tagline: 'Privé · Sans Bot',
      library: 'Notes',
      importTab: 'Importer',
      record: 'Enregistrer',
      ask: 'Demander',
      importAnything: 'Tout importer',
    },
  },
  {
    code: 'de',
    short: 'DE',
    label: 'Deutsch',
    region: 'DE',
    moPrice: '€9.99/mo',
    yrPrice: '€49.99/yr',
    rtl: false,
    strings: {
      ...EN_STRINGS,
      tagline: 'Privat · DSGVO',
      library: 'Notizen',
      importTab: 'Import',
      record: 'Aufnehmen',
      ask: 'Fragen',
      importAnything: 'Alles importieren',
    },
  },
  {
    code: 'it',
    short: 'IT',
    label: 'Italiano',
    region: 'IT',
    moPrice: '€9.99/mo',
    yrPrice: '€49.99/yr',
    rtl: false,
    strings: EN_STRINGS,
  },
  {
    code: 'pt',
    short: 'PT',
    label: 'Português (BR)',
    region: 'BR',
    moPrice: 'R$29/mo',
    yrPrice: 'R$149/yr',
    rtl: false,
    strings: EN_STRINGS,
  },
  {
    code: 'nl',
    short: 'NL',
    label: 'Nederlands',
    region: 'NL',
    moPrice: '€9.99/mo',
    yrPrice: '€49.99/yr',
    rtl: false,
    strings: EN_STRINGS,
  },
  {
    code: 'ja',
    short: 'JA',
    label: '日本語',
    region: 'JP',
    moPrice: '¥1,200/月',
    yrPrice: '¥5,800/年',
    rtl: false,
    strings: {
      tagline: 'プライベート · ボット不要',
      library: 'ライブラリ',
      importTab: 'インポート',
      record: '録音',
      ask: '質問',
      pro: 'プロ',
      startRec: '録音を開始',
      stopRec: '停止して保存',
      importAnything: 'あらゆるソースを取込',
      askPlaceholder: 'すべてのノートに質問...',
    },
  },
  {
    code: 'ko',
    short: 'KO',
    label: '한국어',
    region: 'KR',
    moPrice: '₩11,900/월',
    yrPrice: '₩59,000/년',
    rtl: false,
    strings: EN_STRINGS,
  },
  {
    code: 'ar',
    short: 'AR',
    label: 'العربية (RTL)',
    region: 'MENA',
    moPrice: '$6.99/mo',
    yrPrice: '$34.99/yr',
    rtl: true,
    strings: {
      tagline: 'خاص · بدون روبوتات',
      library: 'المكتبة',
      importTab: 'استيراد',
      record: 'تسجيل',
      ask: 'اسأل',
      pro: 'برو',
      startRec: 'بدء التسجيل',
      stopRec: 'إيقاف وحفظ',
      importAnything: 'استيراد أي رابط أو ملف',
      askPlaceholder: 'اسأل في جميع ملاحظاتك...',
    },
  },
  {
    code: 'en-GB',
    short: 'UK',
    label: 'English (UK)',
    region: 'UK',
    moPrice: '£8.99/mo',
    yrPrice: '£44.99/yr',
    rtl: false,
    strings: EN_STRINGS,
  },
];

export function getLocaleMeta(code: LocaleCode): LocaleMeta {
  return LOCALES.find((l) => l.code === code) || LOCALES[0];
}
