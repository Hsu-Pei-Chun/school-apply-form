'use client';

import { useRef, useState, useTransition } from 'react';
import Button from '@/components/Button';
import { UploadIcon } from '@/components/icons';
import { dict, Locale } from '@/lib/i18n';
import { msg } from '@/lib/messages';
import type { RegularImportPlan, RegularPlanRow } from '@/lib/regular-courses';
import { previewRegularImport, confirmRegularImport } from './actions';

// 匯入一般課程名單：貼上或上傳 → 預覽（只列錯誤與前幾筆樣本）→ 確認後整批取代舊名單
export default function RegularImportForm({ locale, currentCount }: { locale: Locale; currentCount: number }) {
  const d = dict(locale);
  const t = d.regular;
  const c = d.courses;
  const [text, setText] = useState('');
  const [plan, setPlan] = useState<RegularImportPlan | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setText(await f.text());
    setPlan(null);
    setMessage(null);
    e.target.value = '';
  }

  function onPreview() {
    setMessage(null);
    startTransition(async () => {
      const r = await previewRegularImport(text);
      if ('error' in r) { setMessage({ kind: 'error', text: r.error }); setPlan(null); return; }
      setPlan(r);
    });
  }

  function onConfirm() {
    startTransition(async () => {
      const r = await confirmRegularImport(text);
      if ('error' in r) { setMessage({ kind: 'error', text: r.error }); return; }
      setMessage({ kind: 'ok', text: t.imported(r.imported) });
      setText(''); setPlan(null);
    });
  }

  const table = (rows: RegularPlanRow[], withReason: boolean) => (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border">
      <table className="w-full text-sm">
        <thead className="bg-background text-left text-muted-fg">
          <tr>
            <th className="px-3 py-2 font-semibold">{c.import.line}</th>
            <th className="px-3 py-2 font-semibold">{c.code}</th>
            <th className="px-3 py-2 font-semibold">{c.name}</th>
            <th className="px-3 py-2 font-semibold">{c.nameEn}</th>
            <th className="px-3 py-2 font-semibold">{c.teacher}</th>
            <th className="px-3 py-2 font-semibold">{c.time}</th>
            {withReason && <th className="px-3 py-2 font-semibold">{c.import.result}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.line} className="border-t border-border even:bg-background/60">
              <td className="px-3 py-2 text-muted-fg">{r.line}</td>
              <td className="px-3 py-2 whitespace-pre font-mono">{r.code}</td>
              <td className="px-3 py-2">{r.name}</td>
              <td className="px-3 py-2">{r.nameEn}</td>
              <td className="px-3 py-2">{r.teacher}</td>
              <td className="px-3 py-2 font-mono">{r.time}</td>
              {withReason && <td className="px-3 py-2 text-danger">{r.status === 'error' ? msg(locale, r.reason) : ''}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="regular-import-text" className="text-sm font-medium">{c.import.pasteLabel}</label>
        <textarea id="regular-import-text" className="input min-h-40 font-mono text-sm" value={text}
          onChange={e => { setText(e.target.value); setPlan(null); setMessage(null); }}
          placeholder={t.placeholder} />
        <p className="text-sm text-muted-fg">{t.help}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="regular-import-file" className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-card)] border border-border bg-surface px-4 text-sm hover:bg-background">
          <UploadIcon className="size-4" /> {c.import.upload}
        </label>
        <input id="regular-import-file" ref={fileRef} type="file" accept=".csv,.txt,.tsv,text/csv,text/plain" className="sr-only" onChange={onFile} />
        <Button type="button" variant="secondary" onClick={onPreview} loading={pending} disabled={!text.trim()}>{c.import.preview}</Button>
        {plan && (
          <Button type="button" variant="primary" onClick={onConfirm} loading={pending} disabled={plan.errorCount > 0 || plan.okCount === 0}>
            {t.confirm(plan.okCount, currentCount)}
          </Button>
        )}
      </div>

      {message && (
        <p role={message.kind === 'error' ? 'alert' : 'status'}
          className={`rounded-[var(--radius-card)] px-3 py-2 text-sm ${message.kind === 'error' ? 'bg-danger-bg text-danger' : 'bg-success-bg text-success'}`}>
          {message.text}
        </p>
      )}

      {plan && plan.total === 0 && <p className="text-sm text-muted-fg">{c.import.empty}</p>}
      {plan && plan.total > 0 && <p className="text-sm">{t.previewSummary(plan.total, plan.okCount, plan.errorCount)}</p>}
      {plan && plan.errorCount > 0 && (
        <>
          <p role="alert" className="text-sm text-danger">{t.errors(plan.errorCount, plan.errors.length)}</p>
          {table(plan.errors, true)}
        </>
      )}
      {plan && plan.errorCount === 0 && plan.sample.length > 0 && (
        <>
          <p className="text-sm text-muted-fg">{t.sample(plan.sample.length)}</p>
          {table(plan.sample, false)}
        </>
      )}
    </div>
  );
}
