import { AwsClient } from 'aws4fetch';

// Always list live so newly-uploaded files appear on refresh.
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ACCOUNT_ID = process.env.R2_ACCOUNT_ID?.trim();
const ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID?.trim();
const SECRET = process.env.R2_SECRET_ACCESS_KEY?.trim();
const BUCKET = process.env.R2_BUCKET?.trim();
const PREFIX = process.env.R2_AUDIO_PREFIX?.trim() ?? ''; // '' = whole bucket

function unescapeXml(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

const fileOf = (key: string) => (key.split('/').pop() || key).replace(/\.mp3$/i, '');

const SIRA = /^\s*برنامج السيرة المحمدية[^\d]*(\d+)\s*/; // "برنامج السيرة المحمدية للشيخ د عائض القرني 7رحمته…"
const QISSA = /^\s*قصة\s*الرسالة\s*\.*\s*/; // "قصة الرسالة...الهجرة" / "قصةالرسالة...مولد الهدى"
const NABA = /^\s*النب[أا] العظيم/;
// "غداً أجمل 1 (لاتحزن إن الله معنا) …" / "غدا اجمل - 12 الصبر الجميل - د. عائض القرني"
const GHAD = /^\s*غد[اً]+\s*[اأ]جمل\s*-?\s*(\d+)\s*/;
// "مفتاح …" series in Duas/ ("2 مملكة النمل" belongs to it despite its name).
const isKeys = (file: string) => /مفتاح|مفاتيح|مملكة النمل/.test(file);

/** Derive a readable title from an object key, e.g.
 *  "Duas/20- ( صلاة الليل ) …عائض القرني.mp3" → "صلاة الليل". */
function titleFromKey(key: string): string {
  const name = fileOf(key);
  if (SIRA.test(name)) return name.replace(SIRA, '').trim() || name;
  if (QISSA.test(name)) return name.replace(QISSA, '').trim() || name;
  if (GHAD.test(name)) {
    const rest = name.replace(GHAD, '');
    const p = rest.match(/\(([^)]+)\)/);
    return (p ? p[1] : rest.replace(/\s*-?\s*د\.?\s*عائض القرني\s*$/, '')).trim() || name;
  }
  // Use "( … )" as the title only when it's text — "(1)" in "النبأ العظيم (1)" is a part number.
  const paren = name.match(/\(([^)]*[^\s\d)][^)]*)\)/);
  const cleaned = (paren ? paren[1] : name)
    .replace(/^\s*\d+\s*[-–—]?\s*/, '') // leading "12- " / "29 "
    .replace(/۩[^۩]*۩?\s*$/, '') // trailing "۩ د.عائض القرني ۩"
    .trim();
  return cleaned || name;
}

/** قصص الرسالة in the order the events happened (unlisted titles go last). */
const QISSA_ORDER = [
  'مولد الهدى', 'عرس النبوة', 'قم فأنذر', 'رحلة الطائف', 'الأسراء والمعراج', 'الهجرة',
  'غزوة بدر', 'غزوة الأحزاب', 'صلح الحديبية', 'غزوة مؤتة', 'فتح مكة', 'غزوة حنين',
  'موقعة تبوك', 'عام الوفود', 'وفاة الرسول', 'المعجزات',
];
function qissaRank(key: string): number {
  const title = titleFromKey(key);
  const i = QISSA_ORDER.findIndex((t) => title.startsWith(t));
  return i < 0 ? QISSA_ORDER.length : i;
}

export type Group = 'lessons' | 'naba' | 'sira' | 'keys' | 'qissa' | 'ghad';

/** Tabs a track belongs to. A track can sit in two (e.g. "قصة الرسالة...المعجزات" is in
 *  both قصص الرسالة and دروس متنوعة); anything in no series is a lesson. */
function groupsFromKey(key: string): Group[] {
  const file = fileOf(key);
  const g: Group[] = [];
  if (NABA.test(file)) g.push('naba');
  if (SIRA.test(file)) g.push('sira');
  // Miracles recordings also appear in دروس متنوعة (the separate المعجزات tab was dropped).
  if (/معجز/.test(file)) g.push('lessons');
  if (key.startsWith('Duas/') && isKeys(file)) g.push('keys');
  if (QISSA.test(file)) g.push('qissa');
  if (GHAD.test(file)) g.push('ghad');
  return g.length ? g : ['lessons'];
}

/** Part number within its series. */
function numFromKey(key: string): number | undefined {
  const file = fileOf(key);
  const m = NABA.test(file)
    ? file.match(/\((\d+)\)/)
    : SIRA.test(file)
      ? file.match(SIRA)
      : GHAD.test(file)
        ? file.match(GHAD)
        : file.match(/^\s*(\d+)/);
  return m ? Number(m[1]) : undefined;
}

export async function GET() {
  if (!ACCOUNT_ID || !ACCESS_KEY_ID || !SECRET || !BUCKET) {
    return Response.json({ tracks: [], error: 'not_configured' });
  }

  const client = new AwsClient({
    accessKeyId: ACCESS_KEY_ID,
    secretAccessKey: SECRET,
    region: 'auto',
    service: 's3',
  });
  const endpoint = `https://${ACCOUNT_ID}.r2.cloudflarestorage.com/${BUCKET}`;

  const keys: string[] = [];
  let token: string | undefined;
  try {
    do {
      const url = new URL(endpoint);
      url.searchParams.set('list-type', '2');
      url.searchParams.set('max-keys', '1000');
      if (PREFIX) url.searchParams.set('prefix', PREFIX);
      if (token) url.searchParams.set('continuation-token', token);

      const res = await client.fetch(url.toString());
      if (!res.ok) {
        return Response.json({ tracks: [], error: 'r2_list_failed', status: res.status });
      }
      const xml = await res.text();
      for (const m of xml.matchAll(/<Key>([^<]+)<\/Key>/g)) keys.push(unescapeXml(m[1]));

      const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
      const next = xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/);
      token = truncated && next ? unescapeXml(next[1]) : undefined;
    } while (token);
  } catch (err) {
    return Response.json({
      tracks: [],
      error: 'r2_unreachable',
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  const sorted = keys
    .filter((k) => /\.mp3$/i.test(k))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  // Re-order the قصص الرسالة files chronologically, in the slots they already occupy.
  const isQissa = (k: string) => QISSA.test(fileOf(k));
  const qissa = sorted.filter(isQissa).sort((a, b) => qissaRank(a) - qissaRank(b));
  let qi = 0;
  // غداً أجمل file names are spelled two ways, so order that series by part number.
  const isGhad = (k: string) => GHAD.test(fileOf(k));
  const ghad = sorted.filter(isGhad).sort((a, b) => (numFromKey(a) ?? 0) - (numFromKey(b) ?? 0));
  let gi = 0;
  const tracks = sorted
    .map((k) => (isQissa(k) ? qissa[qi++] : isGhad(k) ? ghad[gi++] : k))
    .map((key) => ({ key, title: titleFromKey(key), groups: groupsFromKey(key), num: numFromKey(key) }));

  return Response.json({ tracks });
}
