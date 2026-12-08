'use client';

import { useState } from 'react';
import { SearchIcon } from '@/components/icons';
import { dict, Locale } from '@/lib/i18n';
import type { RegularCourseOption } from '@/lib/regular-courses';

const LIMIT = 100;

// 目前名單：可搜尋確認某門課有沒有匯入；一次最多顯示 100 筆
export default function RegularCoursesList({ locale, rows }: { locale: Locale; rows: RegularCourseOption[] }) {
  const d = dict(locale);
  const t = d.regular;
  const c = d.courses;
  const [query, setQuery] = useState('');
  const keys = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matched = keys.length === 0 ? rows : rows.filter(r => {
    const hay = `${r.code.replace(/\s+/g, '')} ${r.code} ${r.name} ${r.nameEn} ${r.teacher} ${r.time}`.toLowerCase();
    return keys.every(k => hay.includes(k));
  });
  const shown = matched.slice(0, LIMIT);

  return (
    <section aria-labelledby="regular-list-title" className="flex flex-col gap-3">
      <h2 id="regular-list-title" className="text-lg font-semibold">{t.listTitle}</h2>
      <div className="relative max-w-md">
        <label htmlFor="regular-search" className="sr-only">{c.searchLabel}</label>
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-fg" />
        <input id="regular-search" type="search" className="input pl-9" value={query} onChange={e => setQuery(e.target.value)} placeholder={c.searchPlaceholder} />
      </div>
      <p className="text-sm text-muted-fg">{t.shown(shown.length, matched.length)}</p>
      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface">
        <table className="w-full text-sm">
          <thead className="bg-background text-left text-muted-fg">
            <tr>
              <th className="px-3 py-2 font-semibold">{c.code}</th>
              <th className="px-3 py-2 font-semibold">{c.name}</th>
              <th className="px-3 py-2 font-semibold">{c.nameEn}</th>
              <th className="px-3 py-2 font-semibold">{c.teacher}</th>
              <th className="px-3 py-2 font-semibold">{c.time}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map(r => (
              <tr key={r.code} className="border-t border-border even:bg-background/60">
                <td className="px-3 py-2 whitespace-pre font-mono">{r.code}</td>
                <td className="px-3 py-2">{r.name}</td>
                <td className="px-3 py-2">{r.nameEn}</td>
                <td className="px-3 py-2">{r.teacher}</td>
                <td className="px-3 py-2 font-mono">{r.time}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
