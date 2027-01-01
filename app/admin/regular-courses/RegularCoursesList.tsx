'use client';

import { useState } from 'react';
import Button from '@/components/Button';
import { SearchIcon } from '@/components/icons';
import { dict, Locale } from '@/lib/i18n';
import type { RegularCourseOption } from '@/lib/regular-courses';

export const PAGE_SIZE = 50;

// 目前名單：可搜尋確認某門課有沒有在名單裡，每頁 50 門
export default function RegularCoursesList({ locale, rows }: { locale: Locale; rows: RegularCourseOption[] }) {
  const d = dict(locale);
  const t = d.regular;
  const c = d.courses;
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const keys = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matched = keys.length === 0 ? rows : rows.filter(r => {
    const hay = `${r.code.replace(/\s+/g, '')} ${r.code} ${r.name} ${r.nameEn} ${r.teacher} ${r.time}`.toLowerCase();
    return keys.every(k => hay.includes(k));
  });
  // 名單更新後門數可能變少，頁碼不能超出最後一頁
  const last = Math.max(0, Math.ceil(matched.length / PAGE_SIZE) - 1), at = Math.min(page, last);
  const shown = matched.slice(at * PAGE_SIZE, (at + 1) * PAGE_SIZE);

  function go(to: number) {
    setPage(to);
    document.getElementById('regular-list')?.scrollIntoView();
  }

  const time = (r: RegularCourseOption) => r.time ? <span className="font-mono">{r.time}</span> : <span className="text-muted-fg">{t.noTime}</span>;
  return (
    <section id="regular-list" aria-labelledby="regular-list-title" className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
      <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:gap-5 sm:px-5">
        <h2 id="regular-list-title" className="whitespace-nowrap text-lg font-bold">{t.listTitle}</h2>
        <div className="relative flex-1">
          <label htmlFor="regular-search" className="sr-only">{c.searchLabel}</label>
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-fg" />
          <input id="regular-search" type="search" className="input pl-9" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }}
            placeholder={c.searchPlaceholder} autoComplete="off" />
        </div>
      </div>

      <ul className="md:hidden">
        {shown.map(r => (
          <li key={r.code} className="border-b border-border px-4 py-3 text-sm text-muted-fg">
            <p className="text-base font-bold text-foreground">{r.name}</p>
            {r.nameEn && <p>{r.nameEn}</p>}
            <p>{r.teacher && `${r.teacher}｜`}{time(r)}</p>
            <p className="whitespace-pre font-mono">{r.code}</p>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-[15px] md:table">
        <thead className="bg-background text-left text-[13px] text-muted-fg">
          <tr>
            <th scope="col" className="w-[18%] px-5 py-2.5 font-bold">{c.code}</th>
            <th scope="col" className="w-[46%] px-3 py-2.5 font-bold">{c.name}</th>
            <th scope="col" className="w-[18%] px-3 py-2.5 font-bold">{c.teacher}</th>
            <th scope="col" className="w-[18%] px-3 py-2.5 font-bold">{c.time}</th>
          </tr>
        </thead>
        <tbody>
          {shown.map(r => (
            <tr key={r.code} className="border-b border-border/60 align-top">
              <td className="whitespace-pre px-5 py-2.5 font-mono text-sm">{r.code}</td>
              <td className="px-3 py-2.5">
                <div className="font-medium">{r.name}</div>
                {r.nameEn && <div className="text-[13px] text-muted-fg">{r.nameEn}</div>}
              </td>
              <td className="px-3 py-2.5">{r.teacher}</td>
              <td className="break-words px-3 py-2.5 text-sm">{time(r)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {matched.length === 0 ? <p className="px-4 py-8 text-center text-muted-fg">{c.noMatch}</p> : (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <p aria-live="polite" className="text-sm text-muted-fg">{t.range(at * PAGE_SIZE + 1, at * PAGE_SIZE + shown.length, matched.length)}</p>
          {last > 0 && (
            <div className="flex gap-2">
              <Button type="button" variant="secondary" disabled={at === 0} onClick={() => go(at - 1)}>{t.prev}</Button>
              <Button type="button" variant="secondary" disabled={at === last} onClick={() => go(at + 1)}>{t.next}</Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
