/**
 * Display order for the Children's Corner videos (Animated + Kids Videos), as given by the site owner.
 * Titles are matched loosely (no diacritics, أ/إ/آ → ا, ى → ي, "اسم الله " prefix ignored);
 * a video whose name isn't listed keeps its place after all listed ones.
 */
export const KIDS_NAMES_ORDER: string[] = [
  'الله', 'الرب', 'الرحمن', 'الرحيم', 'الملك', 'القدوس', 'السبوح', 'السلام', 'المؤمن', 'المهيمن',
  'العزيز', 'الجبار', 'الكبير', 'المتكبر', 'الخالق', 'البارئ', 'المصور', 'الغفار', 'القهار', 'الوهاب',
  'الرزاق', 'الفتاح', 'العليم', 'السميع', 'البصير', 'الحكيم', 'اللطيف', 'الخبير', 'الحليم', 'العظيم',
  'الشكور', 'العلي', 'الحفيظ', 'المقيت', 'الحسيب', 'الكريم', 'الرقيب', 'الواسع', 'الودود', 'الصمد',
  'الحميد', 'المجيد', 'الشهيد', 'الحق', 'المبين', 'الوكيل', 'الكفيل', 'الكافي', 'الفاطر', 'القوي',
  'الغني', 'المتين', 'المغيث', 'القادر', 'المقدم', 'المؤخر', 'الأول', 'الآخر', 'المعز', 'المذل',
  'الظاهر', 'الباطن', 'الرافع', 'الخافض', 'القابض', 'الباسط', 'النافع', 'الضار', 'الحي', 'القيوم',
  'الرؤوف', 'المنان', 'التواب', 'العفو', 'القريب', 'المجيب', 'الهادي', 'المحيط', 'البر', 'الواحد',
  'الأحد', 'الوتر', 'الولي', 'المولى', 'الديان', 'النصير', 'النور', 'الوارث', 'الجميل', 'الشافي',
  'الطبيب', 'المعطي', 'المانع', 'المحسن', 'الجواد', 'الحيي', 'الستير', 'الرفيق', 'الطيب',
  'ذو الجلال والإكرام',
];

/** Spellings used in video titles that differ from the list above. */
const ALIASES: Record<string, string> = {
  'الحفيض': 'الحفيظ',
  'الواحد الاحد': 'الواحد',
};

function normalize(s: string): string {
  return s
    .replace(/[ً-ْـ]/g, '') // diacritics + tatweel
    .replace(/^\s*اسم الله\s+/, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, '');
}

const RANK = new Map<string, number>(KIDS_NAMES_ORDER.map((n, i) => [normalize(n), i]));
for (const [alias, name] of Object.entries(ALIASES)) RANK.set(normalize(alias), RANK.get(normalize(name))!);

/** Position of a video title in KIDS_NAMES_ORDER, or Infinity if it isn't listed. */
export function kidsNameRank(title: string): number {
  return RANK.get(normalize(title)) ?? Infinity;
}
