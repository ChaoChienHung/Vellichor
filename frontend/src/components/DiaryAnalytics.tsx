import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BarChart3 } from 'lucide-react';
import { AnalyticsEntry, getAnalyticsEntries } from '../utils/api';
import { getMoodDisplay } from '../utils/entryParser';
import VintageSelect from './VintageSelect';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

export type Grain = 'year' | 'month' | 'day';

const COLORS = ['#8c6239', '#7b182b', '#1b4332', '#4a2e68', '#a65d5d'];
const GRAINS: { value: Grain; labelKey: MessageKey }[] = [
  { value: 'year', labelKey: 'stats.grain.year' },
  { value: 'month', labelKey: 'stats.grain.month' },
  { value: 'day', labelKey: 'stats.grain.day' },
];

/** Horizontal distance between periods; days are dense, so they get a narrower step. */
const STEP: Record<Grain, number> = { year: 62, month: 62, day: 24 };

function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [year, month, day] = date.split('-').map(Number);
  const stamp = new Date(Date.UTC(year, month - 1, day));
  return stamp.getUTCFullYear() === year && stamp.getUTCMonth() === month - 1 && stamp.getUTCDate() === day;
}

export function periodKey(date: string, grain: Grain): string | null {
  if (!isValidDate(date)) return null;
  if (grain === 'year') return date.slice(0, 4);
  if (grain === 'month') return date.slice(0, 7);
  return date;
}

/**
 * Every period from `first` to `last` inclusive, so periods without entries
 * still appear (as zero) and the time axis is continuous.
 */
export function continuousPeriods(first: string, last: string, grain: Grain): string[] {
  const keys: string[] = [];
  if (grain === 'year') {
    for (let y = Number(first); y <= Number(last); y++) keys.push(String(y));
    return keys;
  }
  if (grain === 'month') {
    let [y, m] = first.split('-').map(Number);
    const [ly, lm] = last.split('-').map(Number);
    while (y < ly || (y === ly && m <= lm)) {
      keys.push(`${y}-${String(m).padStart(2, '0')}`);
      m++;
      if (m > 12) { m = 1; y++; }
    }
    return keys;
  }
  const cursor = new Date(`${first}T00:00:00Z`);
  const end = new Date(`${last}T00:00:00Z`);
  while (cursor <= end) {
    keys.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return keys;
}

export default function DiaryAnalytics({ onBack }: { onBack: () => void }) {
  const { t, lang } = useI18n();
  const [entries, setEntries] = useState<AnalyticsEntry[]>([]);
  const [grain, setGrain] = useState<Grain>('month');
  const [selectedTag, setSelectedTag] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    getAnalyticsEntries()
      .then(data => { if (active) setEntries(data); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const formatPeriod = (key: string): string => {
    if (grain === 'year') return lang === 'en' ? key : `${key} 年`;
    if (grain === 'month') return `${key.slice(0, 4)}/${key.slice(5)}`;
    return `${key.slice(5, 7)}/${key.slice(8)}`;
  };

  const stats = useMemo(() => {
    type Period = { total: number; moods: Map<string, number>; tags: Map<string, number> };
    const filled = new Map<string, Period>();
    const moods = new Map<string, number>();
    const tags = new Map<string, number>();
    let datedCount = 0;
    let first = '';
    let last = '';
    for (const entry of entries) {
      const key = periodKey(entry.date, grain);
      if (!key) continue;
      datedCount++;
      if (!first || entry.date < first) first = entry.date;
      if (!last || entry.date > last) last = entry.date;
      const mood = entry.mood || 'reflective';
      moods.set(mood, (moods.get(mood) || 0) + 1);
      const entryTags = new Set((entry.tags || []).filter(tag => tag.trim()));
      for (const tag of entryTags) tags.set(tag, (tags.get(tag) || 0) + 1);
      const period = filled.get(key) || { total: 0, moods: new Map<string, number>(), tags: new Map<string, number>() };
      period.total++;
      period.moods.set(mood, (period.moods.get(mood) || 0) + 1);
      for (const tag of entryTags) period.tags.set(tag, (period.tags.get(tag) || 0) + 1);
      filled.set(key, period);
    }
    const empty = (): Period => ({ total: 0, moods: new Map(), tags: new Map() });
    const periods: [string, Period][] = datedCount
      ? continuousPeriods(periodKey(first, grain)!, periodKey(last, grain)!, grain).map(key => [key, filled.get(key) || empty()])
      : [];
    return {
      datedCount,
      first,
      last,
      activePeriods: filled.size,
      periods,
      moods: [...moods].sort((a, b) => b[1] - a[1]),
      tags: [...tags].sort((a, b) => b[1] - a[1]),
    };
  }, [entries, grain]);

  const step = STEP[grain];
  // Day view: label the first day of each month and every 7th day so the axis stays readable.
  const showLabel = (key: string, index: number) =>
    grain !== 'day' || index === 0 || key.endsWith('-01') || (index % 7 === 0 && Number(key.slice(8)) <= 24);

  const chartMoods = stats.moods.slice(0, 5);
  const activeTag = stats.tags.some(([tag]) => tag === selectedTag) ? selectedTag : stats.tags[0]?.[0];
  const chartWidth = Math.max(600, 44 + stats.periods.length * step);
  const chartHeight = 180;
  const maxCount = Math.max(1, ...stats.periods.map(([, period]) => Math.max(0, ...period.moods.values())));
  const maxTagCount = Math.max(1, ...stats.periods.map(([, period]) => period.tags.get(activeTag) || 0));
  const x = (index: number) => 34 + index * step;
  const y = (count: number) => chartHeight - 24 - count / maxCount * 130;
  const grainUnit = t(`stats.unit.${grain}` as MessageKey);

  return (
    <section className="w-full h-full overflow-y-auto bg-[#fcfaf7] px-5 sm:px-8 py-6 text-[#2d2926] font-serif">
      <div className="flex items-center gap-3 border-b border-[#2d2926]/15 pb-4">
        <button type="button" onClick={onBack} aria-label={t('stats.back')} title={t('stats.back')} className="p-2 rounded-lg border border-[#2d2926]/20 hover:bg-[#ebd7c4]/40 cursor-pointer"><ArrowLeft className="w-4 h-4" /></button>
        <BarChart3 className="w-5 h-5 text-[#8c6239]" />
        <div>
          <h2 className="text-xl font-bold">{t('stats.title')}</h2>
          <p className="text-xs text-[#2d2926]/55 font-sans">{t('stats.subtitle')}</p>
        </div>
      </div>

      {loading ? <p className="py-12 text-center text-sm">{t('stats.loading')}</p> : error ? <p role="alert" className="py-12 text-center text-sm">{t('stats.error')}</p> : stats.datedCount === 0 ? <p className="py-12 text-center text-sm">{t('stats.empty')}</p> : (
        <div className="space-y-7 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm"><span className="text-2xl font-bold text-[#8c6239]">{stats.datedCount}</span> {t('stats.datedEntries')}</p>
              <p className="text-[11px] font-sans text-[#2d2926]/55 mt-0.5">
                {t('stats.rangeSummary', { first: stats.first, last: stats.last, periods: stats.periods.length, active: stats.activePeriods, unit: grainUnit })}
              </p>
            </div>
            <div className="flex rounded-lg border border-[#2d2926]/20 overflow-hidden" role="group" aria-label={t('stats.grainLabel')}>
              {GRAINS.map(option => <button key={option.value} type="button" onClick={() => setGrain(option.value)} aria-pressed={grain === option.value} className={`px-4 py-1.5 text-xs font-sans cursor-pointer ${grain === option.value ? 'bg-[#2d2926] text-[#fcfaf7]' : 'hover:bg-[#ebd7c4]/40'}`}>{t(option.labelKey)}</button>)}
            </div>
          </div>

          <section>
            <h3 className="text-base font-bold mb-1">{t('stats.moodTrend')}</h3>
            <p className="text-xs text-[#2d2926]/55 mb-3 font-sans">{t('stats.moodTrendHint')}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-sans mb-3">
              {chartMoods.map(([mood], index) => <span key={mood} className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[index] }} />{getMoodDisplay(mood)}</span>)}
            </div>
            <div className="overflow-x-auto border border-[#2d2926]/10 rounded-lg bg-[#fffdf9]">
              <svg width={chartWidth} height={chartHeight + 28} viewBox={`0 0 ${chartWidth} ${chartHeight + 28}`} role="img" aria-label={t('stats.moodChartLabel')}>
                {[0, 1, 2, 3].map(i => <line key={i} x1="30" x2={chartWidth - 10} y1={chartHeight - 24 - i * 130 / 3} y2={chartHeight - 24 - i * 130 / 3} stroke="#2d2926" opacity="0.1" />)}
                {chartMoods.map(([mood], colorIndex) => <g key={mood}>
                  <polyline fill="none" stroke={COLORS[colorIndex]} strokeWidth={grain === 'day' ? 1.6 : 2.5} strokeLinejoin="round" points={stats.periods.map(([, period], index) => `${x(index)},${y(period.moods.get(mood) || 0)}`).join(' ')} />
                  {stats.periods.map(([key, period], index) => {
                    const count = period.moods.get(mood) || 0;
                    // Day view: zero days stay on the line without a dot, so active days stand out.
                    return count > 0 || grain !== 'day'
                      ? <circle key={key} cx={x(index)} cy={y(count)} r={grain === 'day' ? 2.2 : 3} fill={COLORS[colorIndex]}><title>{formatPeriod(key)} · {getMoodDisplay(mood)}: {t('common.entriesCount', { count })}</title></circle>
                      : null;
                  })}
                </g>)}
                {stats.periods.map(([key], index) => showLabel(key, index)
                  ? <text key={key} x={x(index)} y={chartHeight + 5} textAnchor="middle" fontSize="10" fill="#6b625b">{formatPeriod(key)}</text>
                  : null)}
              </svg>
            </div>
          </section>

          {activeTag && <section>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div>
                <h3 className="text-base font-bold">{t('stats.tagTrend')}</h3>
                <p className="text-xs text-[#2d2926]/55 font-sans">{t('stats.tagTrendHint')}</p>
              </div>
              <div className="flex items-center gap-3 text-xs font-sans">
                <span className="whitespace-nowrap">{t('stats.tag')}</span>
                <VintageSelect<string>
                  ariaLabel={t('stats.tag')}
                  align="right"
                  value={activeTag}
                  options={stats.tags.map(([tag]) => ({ value: tag, label: `#${tag}` }))}
                  onChange={setSelectedTag}
                />
              </div>
            </div>
            <div className="overflow-x-auto border border-[#2d2926]/10 rounded-lg bg-[#fffdf9] p-3">
              <div className="flex items-end" style={{ minWidth: Math.max(570, stats.periods.length * step), height: 140 }}>
                {stats.periods.map(([key, period], index) => {
                  const count = period.tags.get(activeTag) || 0;
                  return <div key={key} className="shrink-0 flex flex-col items-center justify-end h-full gap-1 text-[10px] font-sans" style={{ width: step }} title={`${formatPeriod(key)}: ${t('common.entriesCount', { count })}`}>
                    <span className={count ? '' : 'invisible'}>{count}</span>
                    <div className={`${grain === 'day' ? 'w-3' : 'w-5'} bg-[#8c6239] rounded-t`} style={{ height: `${Math.max(count ? 3 : 0, count / maxTagCount * 92)}px` }} />
                    <span className={`whitespace-nowrap text-[#2d2926]/60 ${showLabel(key, index) ? '' : 'invisible'}`}>{formatPeriod(key)}</span>
                  </div>;
                })}
              </div>
            </div>
          </section>}

          <div className="grid md:grid-cols-2 gap-7">
            <section>
              <h3 className="text-base font-bold mb-1">{t('stats.moodShare')}</h3>
              <p className="text-xs text-[#2d2926]/55 mb-3 font-sans">{t('stats.moodShareHint')}</p>
              <div className="space-y-3">
                {stats.moods.map(([mood, count], index) => <div key={mood} className="text-xs font-sans">
                  <div className="flex justify-between mb-1"><span>{getMoodDisplay(mood)}</span><span>{t('common.entriesCount', { count })} · {Math.round(count / stats.datedCount * 100)}%</span></div>
                  <div className="h-2 bg-[#ebd7c4]/40 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: `${count / stats.datedCount * 100}%`, backgroundColor: COLORS[index % COLORS.length] }} /></div>
                </div>)}
              </div>
            </section>
            <section>
              <h3 className="text-base font-bold mb-1">{t('stats.topTags')}</h3>
              <p className="text-xs text-[#2d2926]/55 mb-3 font-sans">{t('stats.topTagsHint')}</p>
              {stats.tags.length === 0 ? <p className="text-sm text-[#2d2926]/55">{t('stats.noTags')}</p> : <ol className="space-y-2">{stats.tags.slice(0, 10).map(([tag, count], index) => <li key={tag} className="flex items-center gap-2 text-sm"><span className="w-5 text-[#8c6239]">{index + 1}.</span><span className="flex-1 truncate">#{tag}</span><span className="text-xs font-sans text-[#2d2926]/60">{t('common.entriesCount', { count })}</span></li>)}</ol>}
            </section>
          </div>
        </div>
      )}
    </section>
  );
}
