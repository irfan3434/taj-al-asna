'use client';

import { useState } from 'react';
import Link from 'next/link';
import { LibraryItem, LibrarySection } from '@/data/library';
import { kidsNameRank } from '@/data/namesOrder';
import { useLang } from '@/i18n/language';
import { streamConfigured, streamThumbnail } from '@/lib/stream';
import { audioSrc } from '@/lib/audio';
import AudioLibrary from './AudioLibrary';
import VideoModal from './VideoModal';

interface LibraryDetailViewProps {
  item: LibraryItem;
}

// The kids corner's sections (used when an item doesn't define its own `sections`).
const SECTION_TABS: LibrarySection[] = [
  {
    id: 'animated', ar: 'رسوم متحركة', en: 'Animated Videos', icon: '✿',
    desc: 'فيديوهات رسوم متحركة تعرّف الأطفال بأسماء الله الحسنى بأسلوب قصصي محبّب.',
    descEn: "Animated videos introducing children to Allah's Beautiful Names through gentle stories.",
  },
  {
    id: 'real', ar: 'فيديوهات الاطفال', en: 'Kids Videos', icon: '▷',
    desc: 'فيديوهات يقدّمها الأطفال عن أسماء الله الحسنى ومعانيها.',
    descEn: "Videos presented by children about Allah's Beautiful Names and their meanings.",
  },
  {
    id: 'complete', ar: 'الفيديو الكامل', en: 'Complete Video', icon: '▣',
    desc: 'فيديوهات مدمجة كاملة: ١٠ فيديوهات، ٢٠ فيديو، والأسماء الـ ٩٩.',
    descEn: 'Full merged videos: 10 videos, 20 videos, and all 99 Names.',
  },
];

// Shown above the language tabs inside "Complete Video".
const SUB_TABS: { id: 'animated' | 'kids'; ar: string; en: string }[] = [
  { id: 'animated', ar: 'الفيديوهات الرسمات المتحركة', en: 'Animated Drawings Videos' },
  { id: 'kids', ar: 'فيديوهات الاطفال', en: 'Kids Videos' },
];

// Shown below the language tabs inside "Complete Video".
const MERGE_TABS: { id: '10' | '20' | '99'; ar: string; en: string }[] = [
  { id: '10', ar: 'مدمج ١٠ فيديوهات', en: '10 videos merged' },
  { id: '20', ar: 'مدمج ٢٠ فيديو', en: '20 videos merged' },
  { id: '99', ar: 'مدمج الـ ٩٩ اسماً', en: 'All 99 Names merged' },
];

const LANG_TABS: { id: 'ar' | 'en' | 'ur'; ar: string; en: string }[] = [
  { id: 'ar', ar: 'العربية', en: 'Arabic' },
  { id: 'en', ar: 'الإنجليزية', en: 'English' },
  { id: 'ur', ar: 'اردو', en: 'Urdu' },
];

type NavState = {
  section: string;
  chosen: boolean;
  lang: 'ar' | 'en' | 'ur';
  sub: 'animated' | 'kids';
  merge: '10' | '20' | '99';
};
const START_NAV: NavState = { section: 'animated', chosen: false, lang: 'ar', sub: 'animated', merge: '10' };

export default function LibraryDetailView({ item }: LibraryDetailViewProps) {
  const { t, isAr } = useLang();

  const [video, setVideo] = useState<{ uid: string; title: string } | null>(null);
  // Sectioned pages (kids corner) open on a card per section; picking one shows its videos.
  // Every choice (section, sub-type, language, merge) is one step; "رجوع" undoes the last one.
  const [nav, setNav] = useState<NavState>(START_NAV);
  const [navHistory, setNavHistory] = useState<NavState[]>([]);
  const { section: activeSection, chosen: sectionChosen, lang: activeLang, sub: activeSub, merge: activeMerge } = nav;
  const go = (patch: Partial<NavState>) => {
    const next = { ...nav, ...patch };
    if (JSON.stringify(next) === JSON.stringify(nav)) return;
    setNavHistory((h) => [...h, nav]);
    setNav(next);
  };
  const goBack = () => {
    const prev = navHistory[navHistory.length - 1];
    setNavHistory((h) => h.slice(0, -1));
    setNav(prev ?? { ...nav, chosen: false });
  };
  const configured = streamConfigured();

  // Sectioned pages: the kids corner (Animated/Real/Complete × language) or an item with its own `sections`.
  const ownSections = Boolean(item.sections?.length);
  const sectionTabs = item.sections?.length ? item.sections : SECTION_TABS;
  const sectioned = ownSections || item.entries.some((e) => e.section);
  const tabbed = item.entries.some((e) => e.lang);
  const filtered = item.entries.filter((e) => {
    if (sectioned && e.section !== activeSection) return false;
    if (sectioned && activeSection === 'complete' && (e.sub ?? 'animated') !== activeSub) return false;
    if (sectioned && activeSection === 'complete' && (e.merge ?? '10') !== activeMerge) return false;
    if (tabbed && e.lang !== activeLang) return false;
    return true;
  });
  // Animated + Kids Videos follow the owner's Names order (stable: unlisted titles keep their place at the end).
  const visibleEntries =
    sectioned && !ownSections && activeSection !== 'complete'
      ? [...filtered].sort((a, b) => kidsNameRank(a.t) - kidsNameRank(b.t) || 0)
      : filtered;
  const firstVideo = configured ? visibleEntries.find((e) => e.video) : undefined;
  // Video collections (series, kids) render as a thumbnail grid; text sections stay a list.
  const isVideoCollection = ownSections || item.entries.some((e) => e.video !== undefined);

  const stats = [
    { val: t({ ar: item.stat1, en: item.stat1En }), label: t({ ar: 'المحتوى', en: 'Content' }) },
    { val: t({ ar: item.stat2, en: item.stat2En }), label: t({ ar: 'الإتاحة', en: 'Availability' }) },
    { val: t({ ar: item.stat3, en: item.stat3En }), label: t({ ar: 'التحديث', en: 'Updates' }) },
  ];

  return (
    <main>
      {/* Hero */}
      <section className="relative bg-[radial-gradient(120%_120%_at_50%_-10%,var(--color-primary),var(--color-primary-mid)_55%,var(--color-primary-deep))] text-text-light py-[30px] px-4 md:px-7 pb-10 md:pb-14 overflow-hidden">
        {/* Crosshatch overlay */}
        <div className="absolute inset-0 opacity-[0.08] bg-[repeating-linear-gradient(45deg,var(--color-secondary)_0_1px,transparent_1px_24px),repeating-linear-gradient(-45deg,var(--color-secondary)_0_1px,transparent_1px_24px)]" />

        <div className="relative max-w-[980px] mx-auto">
          {/* Back button */}
          <Link
            href="/library"
            className="bg-white/[0.07] border border-secondary/30 text-secondary-light rounded-[10px] px-4 py-2 font-naskh text-sm cursor-pointer hover:bg-white/[0.12] transition-colors inline-flex items-center gap-2"
          >
            <span aria-hidden>{isAr ? '→' : '←'}</span> {t({ ar: 'المكتبة المعرفية', en: 'Knowledge Library' })}
          </Link>

          {/* Icon + Title */}
          <div className="flex gap-4 md:gap-[22px] items-center mt-5 flex-wrap">
            {/* Icon box */}
            <div className="shrink-0 w-[64px] h-[64px] md:w-[90px] md:h-[90px] rounded-2xl md:rounded-[22px] bg-gradient-to-br from-primary-accent to-primary-dark border border-secondary/40 grid place-items-center text-[28px] md:text-[40px] text-secondary-light">
              {item.icon}
            </div>

            <div className="flex-1 min-w-[240px]">
              <span className="inline-block bg-primary-dark/80 text-secondary font-mono text-xs px-3 py-1 rounded-lg mb-2">
                {t({ ar: item.kind, en: item.kindEn })}
              </span>
              <div className={`${isAr ? 'font-amiri' : 'font-cormorant'} text-[28px] md:text-[38px] text-text-hero leading-[1.2]`}>
                {t({ ar: item.pageAr ?? item.ar, en: item.pageEn ?? item.en })}
              </div>
              <div className="font-cormorant text-base tracking-[2px] text-secondary mt-0.5">
                {isAr ? (item.pageEn ?? item.en) : (item.pageAr ?? item.ar)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Content */}
      <section className="max-w-[1200px] mx-auto px-4 md:px-7 pt-8 md:pt-10 pb-16 md:pb-20 grid gap-[26px] items-start">
        {/* Main content */}
        <div>
          <div className="font-cormorant text-xs uppercase tracking-[3px] text-secondary-dark mb-2">Overview</div>
          <p className="text-lg leading-[2] text-text-dark mb-[26px]">{t({ ar: item.about, en: item.aboutEn })}</p>
          <h3 className={`${isAr ? 'font-amiri' : 'font-cormorant'} text-2xl text-primary mb-4`}>
            {t({ ar: 'المحتوى', en: 'Contents' })}
          </h3>

          {sectioned && !sectionChosen ? (
            /* Kids corner landing → one card per section, styled like the library cards */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {sectionTabs.map((sec) => {
                const count = item.entries.filter((e) => e.section === sec.id).length;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => go({ section: sec.id, chosen: true })}
                    className="group cursor-pointer flex flex-col h-full w-full text-start bg-cream-light border border-border rounded-[18px] overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:border-secondary hover:shadow-[0_18px_40px_rgba(13,70,52,0.09)]"
                  >
                    <div className="h-32 shrink-0 w-full bg-[repeating-linear-gradient(135deg,var(--color-primary)_0_14px,var(--color-primary-accent)_14px_28px)] grid place-items-center relative overflow-hidden">
                      <span className="text-4xl text-secondary-light transition-transform duration-300 group-hover:scale-110">{sec.icon}</span>
                      <span className="absolute bottom-2.5 right-3 bg-primary-dark/80 text-secondary font-mono text-[11px] px-2 py-[3px] rounded-md">
                        {t({ ar: 'فيديو', en: 'Video' })}
                      </span>
                      <span className="absolute bottom-2.5 left-3 flex items-center gap-1 bg-primary-dark/80 text-secondary-light font-naskh text-[10px] px-2 py-[3px] rounded-md">
                        <span aria-hidden>✓</span> {t({ ar: 'موثّق', en: 'Verified' })}
                      </span>
                    </div>
                    <div className="p-5 flex-1 flex flex-col w-full">
                      <div className={`text-lg font-bold text-primary group-hover:text-secondary-dark transition-colors duration-200 ${isAr ? 'font-naskh' : 'font-cormorant'}`}>
                        {t({ ar: sec.ar, en: sec.en })}
                      </div>
                      <div className="text-sm text-text-muted leading-[1.7] mt-1.5">{t({ ar: sec.desc, en: sec.descEn })}</div>
                      <div className="flex justify-between items-center mt-auto pt-3.5 text-[13px] text-secondary-dark">
                        <span>
                          {isAr
                            ? `${count.toLocaleString('ar-EG')} فيديو`
                            : `${count} ${count === 1 ? 'video' : 'videos'}`}
                        </span>
                        <span className="font-cormorant text-lg transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5">↗</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
          <>
          {sectioned && (
            <button
              type="button"
              onClick={goBack}
              className="mb-3 inline-flex items-center gap-2 rounded-[10px] border border-secondary/40 bg-cream-light px-3.5 py-1.5 font-naskh text-sm text-secondary-dark hover:bg-secondary/10 transition-colors"
            >
              <span aria-hidden className="text-base leading-none">{isAr ? '→' : '←'}</span> {t({ ar: 'رجوع', en: 'Back' })}
            </button>
          )}

          {sectioned && (() => {
            // Only the chosen section's own options show; the other sections are reached via the cards.
            const sec = sectionTabs.find((s) => s.id === activeSection);
            return sec ? (
              <div className="mb-4 border-b border-border pb-2.5 flex items-center gap-2.5">
                <span className="text-xl text-secondary-dark" aria-hidden>{sec.icon}</span>
                <span className={`${isAr ? 'font-naskh' : 'font-cormorant'} text-lg md:text-xl font-bold text-primary`}>
                  {t({ ar: sec.ar, en: sec.en })}
                </span>
              </div>
            ) : null;
          })()}

          {sectioned && activeSection === 'complete' && (
            <div className="flex flex-wrap gap-2 mb-4">
              {SUB_TABS.map((sub) => {
                const active = sub.id === activeSub;
                return (
                  <button
                    key={sub.id}
                    onClick={() => go({ sub: sub.id })}
                    aria-pressed={active}
                    className={`rounded-full border px-5 py-2 font-naskh text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-secondary/20 border-secondary text-primary'
                        : 'bg-cream-light border-secondary/40 text-primary hover:bg-secondary/10'
                    }`}
                  >
                    {t({ ar: sub.ar, en: sub.en })}
                  </button>
                );
              })}
            </div>
          )}

          {tabbed && (
            <div className="flex flex-wrap gap-2 mb-4">
              {LANG_TABS.map((tab) => {
                const active = tab.id === activeLang;
                return (
                  <button
                    key={tab.id}
                    onClick={() => go({ lang: tab.id })}
                    className={`rounded-full px-5 py-2 font-naskh text-sm font-semibold transition-colors ${
                      active ? 'bg-primary text-secondary-light' : 'bg-cream-warm text-primary hover:bg-secondary/15'
                    }`}
                  >
                    {t({ ar: tab.ar, en: tab.en })}
                  </button>
                );
              })}
            </div>
          )}

          {sectioned && activeSection === 'complete' && (
            <div className="flex flex-wrap gap-2 mb-4">
              {MERGE_TABS.map((m) => {
                const active = m.id === activeMerge;
                return (
                  <button
                    key={m.id}
                    onClick={() => go({ merge: m.id })}
                    aria-pressed={active}
                    className={`rounded-full border px-5 py-2 font-naskh text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-secondary/20 border-secondary text-primary'
                        : 'bg-cream-light border-secondary/40 text-primary hover:bg-secondary/10'
                    }`}
                  >
                    {t({ ar: m.ar, en: m.en })}
                  </button>
                );
              })}
            </div>
          )}

          {item.r2Audio ? (
            /* Audio section → live list from the R2 bucket */
            <AudioLibrary />
          ) : isVideoCollection ? (
            /* Video collections → responsive grid of numbered thumbnail cards */
            <div>
              {visibleEntries.length > 0 && (
                <div className="mb-4 font-cormorant text-sm text-secondary-dark">
                  {visibleEntries.length} {t({ ar: 'فيديو', en: visibleEntries.length === 1 ? 'video' : 'videos' })}
                </div>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
              {visibleEntries.length === 0 && (
                <div className="col-span-full bg-cream-light border border-dashed border-border rounded-[16px] px-4 py-12 text-center text-text-muted font-naskh text-sm">
                  {t({ ar: 'لا توجد فيديوهات هنا بعد.', en: 'No videos here yet.' })}
                </div>
              )}
              {visibleEntries.map((ent, i) => {
                const title = t({ ar: ent.t, en: ent.tEn });
                const playable = Boolean(ent.video) && configured;
                const thumb = ent.video ? streamThumbnail(ent.video) : '';
                const cardClass =
                  'group flex flex-col w-full text-start overflow-hidden rounded-[16px] bg-cream-light border border-border transition-all duration-200 hover:-translate-y-1 hover:border-secondary hover:shadow-[0_14px_32px_rgba(13,70,52,0.12)]';
                const card = (
                  <>
                    <div className="relative aspect-video w-full shrink-0 overflow-hidden bg-gradient-to-br from-primary to-primary-dark">
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumb}
                          alt=""
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="absolute inset-0 grid place-items-center text-4xl text-secondary-light/70">
                          {item.entryIcon}
                        </div>
                      )}
                      {playable && (
                        <div className="absolute inset-0 grid place-items-center bg-black/20 transition-colors duration-300 group-hover:bg-black/35">
                          <span className="grid h-12 w-12 place-items-center rounded-full bg-secondary/95 text-primary-dark text-lg shadow-[0_6px_18px_rgba(0,0,0,0.35)] transition-transform duration-300 group-hover:scale-110">
                            ▶
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="p-3.5 w-full flex-1 flex items-center gap-2.5">
                      <div className="shrink-0 w-7 h-7 rounded-full bg-gradient-to-br from-primary to-primary-mid grid place-items-center font-cormorant text-xs font-bold text-secondary-light">
                        {i + 1}
                      </div>
                      <div
                        title={title}
                        className={`flex-1 min-w-0 font-naskh font-semibold text-primary group-hover:text-secondary-dark transition-colors ${ownSections ? 'line-clamp-2' : 'truncate'}`}
                      >
                        {title}
                      </div>
                    </div>
                  </>
                );
                return playable ? (
                  <button key={i} onClick={() => setVideo({ uid: ent.video as string, title })} className={cardClass}>
                    {card}
                  </button>
                ) : (
                  <div key={i} className={`${cardClass} cursor-default`}>{card}</div>
                );
              })}
              </div>
            </div>
          ) : (
            /* Text sections → simple list */
            <div className="flex flex-col gap-2.5">
              {visibleEntries.length === 0 && (
                <div className="bg-cream-light border border-dashed border-border rounded-[14px] px-4 py-8 text-center text-text-muted font-naskh text-sm">
                  {t({ ar: 'لا يوجد محتوى هنا بعد.', en: 'Nothing here yet.' })}
                </div>
              )}
              {visibleEntries.map((ent, i) => {
                const title = t({ ar: ent.t, en: ent.tEn });

                // Audio entry → inline HTML5 player card.
                if (ent.audio) {
                  return (
                    <div key={i} className="bg-cream-light border border-border rounded-[14px] px-3.5 md:px-[18px] py-3.5 md:py-4">
                      <div className="flex items-center gap-3 md:gap-4 mb-3">
                        <div className="shrink-0 w-9 h-9 md:w-10 md:h-10 rounded-full bg-gradient-to-br from-primary to-primary-mid grid place-items-center text-secondary-light text-sm md:text-base">
                          {item.entryIcon}
                        </div>
                        <div className="flex-1 min-w-0 text-sm md:text-base font-semibold text-text-body truncate">
                          {title}
                        </div>
                        <div className="shrink-0 font-cormorant text-xs md:text-sm text-secondary-dark hidden min-[400px]:block">
                          {t({ ar: ent.meta, en: ent.metaEn })}
                        </div>
                      </div>
                      <audio controls preload="metadata" src={audioSrc(ent.audio)} className="w-full">
                        {t({ ar: 'متصفحك لا يدعم تشغيل الصوت.', en: 'Your browser does not support audio playback.' })}
                      </audio>
                    </div>
                  );
                }

                const playable = Boolean(ent.video) && configured;
                const rowClass =
                  'group flex items-center gap-3 md:gap-4 bg-cream-light border border-border rounded-[14px] px-3.5 md:px-[18px] py-3.5 md:py-4 cursor-pointer transition-all duration-200 hover:border-secondary hover:shadow-[0_6px_20px_rgba(13,70,52,0.07)] hover:bg-cream-warm/40 text-start w-full';
                const inner = (
                  <>
                    <div className="shrink-0 w-9 h-9 md:w-10 md:h-10 rounded-full bg-gradient-to-br from-primary to-primary-mid grid place-items-center text-secondary-light text-sm md:text-base transition-transform duration-200 group-hover:scale-105">
                      {playable ? '▶' : item.entryIcon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm md:text-base font-semibold text-text-body group-hover:text-primary transition-colors">
                        {title}
                      </div>
                    </div>
                    <div className="shrink-0 font-cormorant text-xs md:text-sm text-secondary-dark hidden min-[400px]:block">
                      {t({ ar: ent.meta, en: ent.metaEn })}
                    </div>
                    <span className="shrink-0 text-secondary-dark opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 hidden md:inline" aria-hidden>
                      {playable ? '▶' : isAr ? '←' : '→'}
                    </span>
                  </>
                );
                return playable ? (
                  <button
                    key={i}
                    onClick={() => setVideo({ uid: ent.video as string, title })}
                    className={rowClass}
                  >
                    {inner}
                  </button>
                ) : ent.href ? (
                  <Link key={i} href={ent.href} className={rowClass}>
                    {inner}
                  </Link>
                ) : (
                  <div key={i} className={rowClass}>
                    {inner}
                  </div>
                );
              })}
            </div>
          )}
          </>
          )}
        </div>

        {/* Sidebar */}
    {/*   <aside className="bg-gradient-to-br from-primary to-primary-mid border border-secondary/25 rounded-[20px] p-7 text-text-light lg:sticky lg:top-[90px]">
          <div className="font-cormorant text-[13px] tracking-[3px] uppercase text-secondary">
            About this collection
          </div>

          <div className="flex flex-col gap-[18px] mt-[18px]">
            {stats.map((s, i) => (
              <div key={i}>
                <div className="font-cormorant text-[28px] font-bold text-secondary-light">{s.val}</div>
                <div className="text-[13px] text-text-subtle">{s.label}</div>
              </div>
            ))}
          </div>

          <button
            onClick={() =>
              firstVideo?.video &&
              setVideo({ uid: firstVideo.video, title: t({ ar: firstVideo.t, en: firstVideo.tEn }) })
            }
            className="w-full mt-6 bg-gradient-to-br from-secondary-light to-secondary text-primary-dark border-none rounded-xl py-[13px] font-naskh text-[15px] font-bold cursor-pointer hover:opacity-90 transition-opacity"
          >
            {t({ ar: firstVideo ? 'شاهد الآن' : 'ابدأ الآن', en: firstVideo ? 'Watch now' : 'Start now' })}
          </button>
        </aside>  */}
      </section>

      {video && (
        <VideoModal uid={video.uid} title={video.title} onClose={() => setVideo(null)} />
      )}
    </main>
  );
}
