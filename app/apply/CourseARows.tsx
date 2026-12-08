'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { PlusIcon, SearchIcon, TrashIcon } from '@/components/icons';
import { dict, Locale } from '@/lib/i18n';

export type RegularOption = { code: string; name: string; nameEn: string; teacher: string; time: string };

/**
 * source = 'list'：從課務組匯入的一般課程名單搜尋選取（印條碼）；
 * source = 'manual'：名單裡找不到的課（例如他校課程）自行填寫四欄（不印條碼）。
 * 名單是空的（課務組尚未匯入）時一律自行填寫。
 */
export type CourseARow = { key: number; source: 'list' | 'manual'; code: string; name: string; time: string; teacher: string };
export const COURSE_A_FIELDS: Array<'code' | 'name' | 'time' | 'teacher'> = ['code', 'name', 'time', 'teacher'];

export const emptyCourseARow = (key: number, hasList: boolean): CourseARow =>
  ({ key, source: hasList ? 'list' : 'manual', code: '', name: '', time: '', teacher: '' });

/** 摘要欄用：每門還缺幾欄（名單選取的課只要選了就算完成）。 */
export function courseAMissing(rows: CourseARow[]): number {
  return rows.reduce((n, r) => n + (r.source === 'list' ? (r.code ? 0 : 1) : COURSE_A_FIELDS.filter(f => !r[f].trim()).length), 0);
}

const MAX_RESULTS = 50;
const compact = (s: string) => s.replace(/\s+/g, '').toLowerCase();

// 多個關鍵字以空白分隔，全部命中才算；科號比對時忽略補位空格（打 EE201001 也找得到 11520EE  201001）
function search(options: RegularOption[], q: string): RegularOption[] {
  const keys = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (keys.length === 0) return [];
  const out: RegularOption[] = [];
  for (const o of options) {
    const hay = `${compact(o.code)} ${o.name} ${o.nameEn} ${o.teacher} ${o.time}`.toLowerCase();
    if (keys.every(k => hay.includes(k))) {
      out.push(o);
      if (out.length >= MAX_RESULTS) break;
    }
  }
  return out;
}

const title = (o: RegularOption, locale: Locale) => (locale === 'en' ? o.nameEn || o.name : o.name);

type PickerProps = { index: number; options: RegularOption[]; taken: Set<string>; locale: Locale; onPick: (o: RegularOption) => void };

// 可搜尋的下拉選單（ARIA combobox）：打科號、課名或教師，↑↓ 選、Enter 確定、Esc 關閉
function CoursePicker({ index, options, taken, locale, onPick }: PickerProps) {
  const t = dict(locale).apply;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const results = useMemo(() => search(options, query), [options, query]);
  const id = `courseA-${index}-search`;

  // 有打字但沒選課就送出時，讓瀏覽器驗證停在這一格並提示「請從清單選取」
  useEffect(() => {
    inputRef.current?.setCustomValidity(query.trim() ? t.pickFromList : '');
  }, [query, t.pickFromList]);

  function pick(o: RegularOption) {
    if (taken.has(o.code)) return;
    setOpen(false);
    setQuery('');
    onPick(o);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(a => Math.min(a + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { if (open && results[active]) { e.preventDefault(); pick(results[active]); } }
    else if (e.key === 'Escape') setOpen(false);
  }

  const showList = open && query.trim() !== '';
  return (
    <div className="relative flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium md:sr-only">{t.courseAPickLabel}</label>
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-fg" />
        <input id={id} ref={inputRef} className="input pl-9" required autoComplete="off" role="combobox"
          aria-expanded={showList} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
          value={query} placeholder={t.courseAPickPlaceholder}
          onChange={e => { setQuery(e.target.value); setOpen(true); setActive(0); }}
          onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKeyDown} />
      </div>
      {showList && (
        <ul id={listId} role="listbox" aria-label={t.courseAPickLabel}
          className="absolute left-0 right-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-[var(--radius-card)] border border-border bg-surface p-1 shadow-lg">
          {results.map((o, i) => {
            const dup = taken.has(o.code);
            return (
              <li key={o.code} id={`${listId}-${i}`} role="option" aria-selected={i === active} aria-disabled={dup || undefined}
                // mousedown 而不是 click：避免輸入框先 blur 把清單關掉
                onMouseDown={e => { e.preventDefault(); pick(o); }} onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer flex-col gap-0.5 rounded-[var(--radius-card)] px-3 py-2
                  ${i === active ? 'bg-primary/10' : ''} ${dup ? 'cursor-not-allowed opacity-50' : ''}`}>
                <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-medium">{title(o, locale)}</span>
                  <span className="font-mono text-sm text-foreground/80">{o.time}</span>
                </span>
                <span className="text-sm text-muted-fg">
                  <span className="whitespace-pre font-mono">{o.code}</span>{o.teacher && <>　·　{o.teacher}</>}
                  {dup && <>　·　{t.courseAAlreadyPicked}</>}
                </span>
              </li>
            );
          })}
          {results.length === 0 && <li className="px-3 py-3 text-sm text-muted-fg">{t.noMatch}</li>}
        </ul>
      )}
    </div>
  );
}

type Props = { rows: CourseARow[]; max: number; onChange: (rows: CourseARow[]) => void; locale: Locale; options: RegularOption[] };

// md 以上：每門課一列（上方一列欄位標題）；手機：每門一張小卡
const GRID = 'md:grid-cols-[1.75rem_minmax(0,1.1fr)_minmax(0,1.6fr)_minmax(0,0.9fr)_minmax(0,1fr)_2.75rem]';
const LINK_BTN = 'min-h-11 cursor-pointer self-start text-sm text-primary underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded';

export default function CourseARows({ rows, max, onChange, locale, options }: Props) {
  const t = dict(locale).apply;
  const hasList = options.length > 0;
  const taken = new Set(rows.filter(r => r.source === 'list' && r.code).map(r => r.code));

  const patch = (i: number, p: Partial<CourseARow>) => onChange(rows.map((r, idx) => (idx === i ? { ...r, ...p } : r)));
  function add() {
    if (rows.length >= max) return;
    onChange([...rows, emptyCourseARow(Date.now(), hasList)]);
  }
  function remove(i: number) {
    if (rows.length <= 1) return;
    onChange(rows.filter((_, idx) => idx !== i));
  }
  const clear = { code: '', name: '', time: '', teacher: '' };

  return (
    <div className="flex flex-col gap-3">
      {hasList && <p className="text-sm text-muted-fg">{t.courseAListHint(options.length)}</p>}
      <div aria-hidden className={`hidden gap-2 text-sm font-medium text-muted-fg md:grid ${GRID}`}>
        <span>#</span>
        {COURSE_A_FIELDS.map(f => <span key={f}>{t.courseAFields[f].label}</span>)}
        <span />
      </div>
      {rows.map((r, i) => (
        <div key={r.key} className="flex flex-col gap-1">
          <div className={`relative grid grid-cols-2 gap-3 rounded-[var(--radius-card)] border border-border bg-background/60 p-3
            md:items-center md:gap-2 md:border-0 md:bg-transparent md:p-0 ${GRID}`}>
            <span className="col-span-2 flex min-h-11 items-center text-sm font-medium text-muted-fg md:col-span-1 md:min-h-0">
              <span className="md:hidden">{t.courseANth(i + 1)}</span>
              <span className="hidden md:inline">{i + 1}</span>
            </span>
            <input type="hidden" name={`courseA[${i}][source]`} value={r.source} />

            {r.source === 'list' && !r.code && (
              <div className="col-span-2 md:col-span-4">
                <CoursePicker index={i} options={options} taken={taken} locale={locale}
                  onPick={o => patch(i, { code: o.code, name: title(o, locale), time: o.time, teacher: o.teacher })} />
              </div>
            )}

            {r.source === 'list' && r.code && (
              <>
                {/* 名單選取的課：只送科號，課名等以伺服器上的名單為準 */}
                <input type="hidden" name={`courseA[${i}][code]`} value={r.code} />
                <div className="col-span-2 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 rounded-[var(--radius-card)] border-2 border-primary bg-primary/5 px-3 py-2 md:col-span-4">
                  <span className="whitespace-pre font-mono text-sm">{r.code}</span>
                  <span className="font-semibold">{r.name}</span>
                  <span className="font-mono text-sm text-foreground/80">{r.time}</span>
                  <span className="text-sm text-muted-fg">{r.teacher}</span>
                  <button type="button" onClick={() => patch(i, clear)} className={`${LINK_BTN} ml-auto !min-h-0 !self-center`}>
                    {t.courseARepick}
                  </button>
                </div>
              </>
            )}

            {r.source === 'manual' && COURSE_A_FIELDS.map(f => {
              const id = `courseA-${i}-${f}`;
              const { label, hint } = t.courseAFields[f];
              return (
                <div key={f} className="flex min-w-0 flex-col gap-1.5">
                  <label htmlFor={id} className="text-sm font-medium md:sr-only">{label}</label>
                  <input id={id} name={`courseA[${i}][${f}]`} className={`input min-w-0 ${f === 'code' || f === 'time' ? 'font-mono' : ''}`}
                    required maxLength={100} autoComplete="off" value={r[f]} onChange={e => patch(i, { [f]: e.target.value })}
                    placeholder={hasList && f === 'code' ? t.courseAManualCodeHint : hint} />
                </div>
              );
            })}

            <div className="absolute right-1 top-1 md:static">
              {/* 灰色圖示鈕，hover 才轉紅；只剩一門時不顯示 */}
              {rows.length > 1 && (
                <button type="button" onClick={() => remove(i)} aria-label={t.removeNth(i + 1)} title={t.remove}
                  className="inline-flex size-11 cursor-pointer items-center justify-center rounded-[var(--radius-card)] text-muted-fg
                    transition-colors duration-150 hover:bg-danger-bg hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
                  <TrashIcon className="size-5" />
                </button>
              )}
            </div>
          </div>
          {hasList && (
            <button type="button" className={`${LINK_BTN} md:ml-9`}
              onClick={() => patch(i, { source: r.source === 'list' ? 'manual' : 'list', ...clear })}>
              {r.source === 'list' ? t.courseAToManual : t.courseAToList}
            </button>
          )}
        </div>
      ))}
      <button type="button" onClick={add} disabled={rows.length >= max}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 self-start rounded-[var(--radius-card)] border border-dashed border-muted-fg/60 bg-surface px-4 font-medium text-primary
          transition-colors duration-150 hover:border-primary hover:bg-primary/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40
          disabled:cursor-not-allowed disabled:opacity-50">
        <PlusIcon className="size-4" /> {t.add}
      </button>
    </div>
  );
}
