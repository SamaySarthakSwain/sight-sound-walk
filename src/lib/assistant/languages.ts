export type SupportedLanguage =
  | "en"
  | "hi"
  | "or"
  | "bn"
  | "te"
  | "ta"
  | "mr"
  | "ml"
  | "kn"
  | "pa"
  | "fr"
  | "de"
  | "es"
  | "ja"
  | "zh";

export interface LanguageMeta {
  code: SupportedLanguage;
  label: string;
  nativeName: string;
  speechCode: string;
  fallbacks: string[];
  flag: string;
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: "en", label: "English", nativeName: "English", speechCode: "en-IN", fallbacks: ["en-US", "en-GB", "en"], flag: "🇮🇳" },
  { code: "hi", label: "Hindi", nativeName: "हिंदी", speechCode: "hi-IN", fallbacks: ["hi"], flag: "🇮🇳" },
  { code: "or", label: "Odia", nativeName: "ଓଡ଼ିଆ", speechCode: "or-IN", fallbacks: ["or", "hi-IN", "bn-IN"], flag: "🇮🇳" },
  { code: "bn", label: "Bengali", nativeName: "বাংলা", speechCode: "bn-IN", fallbacks: ["bn-BD", "bn"], flag: "🇮🇳" },
  { code: "te", label: "Telugu", nativeName: "తెలుగు", speechCode: "te-IN", fallbacks: ["te"], flag: "🇮🇳" },
  { code: "ta", label: "Tamil", nativeName: "தமிழ்", speechCode: "ta-IN", fallbacks: ["ta"], flag: "🇮🇳" },
  { code: "mr", label: "Marathi", nativeName: "मराठी", speechCode: "mr-IN", fallbacks: ["mr", "hi-IN"], flag: "🇮🇳" },
  { code: "ml", label: "Malayalam", nativeName: "മലയാളം", speechCode: "ml-IN", fallbacks: ["ml"], flag: "🇮🇳" },
  { code: "kn", label: "Kannada", nativeName: "ಕನ್ನಡ", speechCode: "kn-IN", fallbacks: ["kn"], flag: "🇮🇳" },
  { code: "pa", label: "Punjabi", nativeName: "ਪੰਜਾਬੀ", speechCode: "pa-IN", fallbacks: ["pa", "hi-IN"], flag: "🇮🇳" },
  { code: "fr", label: "French", nativeName: "Français", speechCode: "fr-FR", fallbacks: ["fr"], flag: "🇫🇷" },
  { code: "de", label: "German", nativeName: "Deutsch", speechCode: "de-DE", fallbacks: ["de"], flag: "🇩🇪" },
  { code: "es", label: "Spanish", nativeName: "Español", speechCode: "es-ES", fallbacks: ["es-MX", "es"], flag: "🇪🇸" },
  { code: "ja", label: "Japanese", nativeName: "日本語", speechCode: "ja-JP", fallbacks: ["ja"], flag: "🇯🇵" },
  { code: "zh", label: "Chinese", nativeName: "中文", speechCode: "zh-CN", fallbacks: ["zh-TW", "zh"], flag: "🇨🇳" },
];

export const LANGUAGE_MAP: Record<SupportedLanguage, LanguageMeta> = SUPPORTED_LANGUAGES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<SupportedLanguage, LanguageMeta>
);

export const languageLabels: Record<SupportedLanguage, string> = SUPPORTED_LANGUAGES.reduce(
  (acc, item) => {
    acc[item.code] = item.code === "en" ? "English" : `${item.nativeName} (${item.label})`;
    return acc;
  },
  {} as Record<SupportedLanguage, string>
);

export const speechLangCodes: Record<SupportedLanguage, string> = SUPPORTED_LANGUAGES.reduce(
  (acc, item) => {
    acc[item.code] = item.speechCode;
    return acc;
  },
  {} as Record<SupportedLanguage, string>
);

/**
 * Automatic language detection from Unicode script ranges + high-signal lexicons.
 * Supports all 15 priority languages with zero latency.
 */
export function detectLanguage(text: string, fallback: SupportedLanguage = "en"): SupportedLanguage {
  if (!text || !text.trim()) return fallback;

  // Script-based instant detection for Indic & CJK scripts
  if (/[\u0B00-\u0B7F]/.test(text)) return "or"; // Odia
  if (/[\u0980-\u09FF]/.test(text)) return "bn"; // Bengali
  if (/[\u0C00-\u0C7F]/.test(text)) return "te"; // Telugu
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta"; // Tamil
  if (/[\u0D00-\u0D7F]/.test(text)) return "ml"; // Malayalam
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn"; // Kannada
  if (/[\u0A00-\u0A7F]/.test(text)) return "pa"; // Punjabi (Gurmukhi)
  if (/[\u3040-\u30FF]/.test(text)) return "ja"; // Japanese (Hiragana / Katakana)
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh"; // Chinese (CJK Unified Ideographs)

  if (/[\u0900-\u097F]/.test(text)) {
    // Distinguish Marathi vs Hindi on common function words
    if (/(आहे|माझ्या|मला|तुम्ही|कसे|येथे|नाही|आणि|करायचे)/.test(text)) return "mr";
    return "hi";
  }

  // Latin-script European language detection
  const lower = text.toLowerCase();
  if (/[àâçéèêëîïôùûüÿœ]/.test(lower) || /\b(bonjour|merci|voyage|temple|hôtel|manger|plage|comment|où|combien|itinéraire)\b/.test(lower)) {
    return "fr";
  }
  if (/[äöüß]/.test(lower) || /\b(hallo|danke|reise|tempel|essen|strand|wie|wo|bitte|budget|planung)\b/.test(lower)) {
    return "de";
  }
  if (/[ñáéíóúü¿¡]/.test(lower) || /\b(hola|gracias|viaje|templo|comida|playa|dónde|cómo|planear|presupuesto)\b/.test(lower)) {
    return "es";
  }

  return fallback;
}

/**
 * Find the best available browser SpeechSynthesisVoice for a language.
 * Falls back cleanly across regional variants.
 */
export function selectBestVoice(
  voices: SpeechSynthesisVoice[],
  lang: SupportedLanguage
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const meta = LANGUAGE_MAP[lang] || LANGUAGE_MAP.en;

  // 1. Exact locale match (e.g. or-IN, hi-IN, fr-FR)
  let match = voices.find((v) => v.lang.toLowerCase() === meta.speechCode.toLowerCase());
  if (match) return match;

  // 2. Prefix match for primary code (e.g. hi, or, bn, fr)
  const prefix = meta.speechCode.split("-")[0].toLowerCase();
  match = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  if (match) return match;

  // 3. Fallback language codes
  for (const fb of meta.fallbacks) {
    const fbLow = fb.toLowerCase();
    match = voices.find((v) => v.lang.toLowerCase() === fbLow || v.lang.toLowerCase().startsWith(fbLow.split("-")[0]));
    if (match) return match;
  }

  // 4. Last resort: English Indian or default
  return voices.find((v) => v.lang.toLowerCase().startsWith("en-in")) || voices[0] || null;
}

export const QUICK_PROMPTS_BY_LANG: Partial<Record<SupportedLanguage, string[]>> = {
  en: [
    "Plan a 3-day trip to Puri under ₹5,000",
    "Find the best restaurants near Bhubaneswar",
    "Take me to Konark Sun Temple",
    "Best luxury & budget hotels in Puri",
    "Emergency help & official helpline numbers",
    "Famous cultural quotes & heritage of Odisha",
  ],
  hi: [
    "₹5,000 के बजट में पुरी की 3 दिन की यात्रा प्लान करें",
    "भुवनेश्वर के सर्वश्रेष्ठ रेस्टोरेंट बताएं",
    "मुझे कोणार्क सूर्य मंदिर ले चलो",
    "पुरी में अच्छे होटल सुझाएं",
    "आपातकालीन सहायता और हेल्पलाइन नंबर",
    "ओडिशा के प्रसिद्ध सुविचार और संस्कृति",
  ],
  or: [
    "₹୫,୦୦୦ ମଧ୍ୟରେ ପୁରୀର ୩ ଦିନିଆ ଯାତ୍ରା ଯୋଜନା କର",
    "ଭୁବନେଶ୍ୱରର ଶ୍ରେଷ୍ଠ ରେଷ୍ଟୁରାଣ୍ଟ ଖୋଜ",
    "ମୋତେ କୋଣାର୍କ ସୂର୍ଯ୍ୟ ମନ୍ଦିରକୁ ନେଇଚାଲ",
    "ପୁରୀରେ ଭଲ ହୋଟେଲ ଦେଖାଅ",
    "ଜରୁରୀକାଳୀନ ସହାୟତା ଓ ହେଲ୍ପଲାଇନ ନମ୍ବର",
    "ଓଡ଼ିଶାର ପ୍ରସିଦ୍ଧ ଉକ୍ତି ଓ ଐତିହ୍ୟ",
  ],
  bn: [
    "₹৫,০০০ বাজেটে পুরীর ৩ দিনের ভ্রমণ পরিকল্পনা করুন",
    "ভুবনেশ্বরের সেরা রেস্টুরেন্ট খুঁজুন",
    "আমাকে কোণার্ক সূর্য মন্দিরে নিয়ে চলুন",
    "পুরীতে ভালো হোটেল দেখান",
  ],
  te: [
    "₹5,000 లోపు పూరీ 3 రోజుల పర్యటన ప్లాన్ చేయండి",
    "భువనేశ్వర్‌లో ఉత్తమ రెస్టారెంట్‌లు",
    "నన్ను కోణార్క్ సూర్య దేవాలయానికి తీసుకెళ్లండి",
    "పూరీలో ఉత్తమ హోటళ్లు",
  ],
  ta: [
    "₹5,000க்குள் பூரி 3 நாள் பயணத்தை திட்டமிடுங்கள்",
    "புவனேஸ்வரில் சிறந்த உணவகங்கள்",
    "கோனார்க் சூரிய கோவிலுக்கு வழி காட்டுங்கள்",
  ],
  fr: [
    "Planifie un voyage de 3 jours à Puri sous 5000 INR",
    "Meilleurs restaurants à Bhubaneswar",
    "Guide-moi vers le temple du soleil de Konark",
  ],
  de: [
    "Plane eine 3-Tage-Reise nach Puri unter 5000 INR",
    "Beste Restaurants in Bhubaneswar",
    "Navigation zum Sonnentempel von Konark",
  ],
  es: [
    "Planifica un viaje de 3 días a Puri por menos de ₹5,000",
    "Mejores restaurantes en Bhubaneswar",
    "Llévame al Templo del Sol de Konark",
  ],
  ja: [
    "5,000ルピー以下でプリ3日間の旅行を計画して",
    "ブバネシュワルでおすすめのレストラン",
    "コナーラク太陽寺院へのルートを教えて",
  ],
  zh: [
    "帮我规划5000卢比以内的普里3日游",
    "布巴内斯瓦尔最好的餐厅",
    "导航到科纳克太阳神庙",
  ],
};

export const STATUS_COPY = {
  idle: "Ready — Ask or speak anytime",
  listening: "Listening to you...",
  thinking: "Understanding your request...",
  executing: "Executing specialized agent...",
  speaking: "Speaking...",
  error: "Connection hiccup — ready to retry",
} as const;
