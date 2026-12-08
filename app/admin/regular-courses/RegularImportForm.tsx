'use client';

import { useRef, useState, useTransition } from 'react';
import { sheetToTsv } from '@/lib/sheet-text';
import Button from '@/components/Button';
import { UploadIcon } from '@/components/icons';
import { dict, Locale } from '@/lib/i18n';
import { msg } from '@/lib/messages';
import type { RegularImportPlan, RegularPlanRow } from '@/lib/regular-courses';
import { previewRegularImport, confirmRegularImport } from './actions';

type Sheet = { name: string; text: string };

// 匯入一般課程名單：上傳 .xlsx（或 CSV）→ 自動預覽（只列錯誤與前幾筆樣本）→ 確認後整批取代舊名單。
// .xlsx 在瀏覽器端讀成 Tab 分隔文字再送到伺服器，沿用同一套解析；有多個工作表時可切換。
export default function RegularImportForm({ locale, currentCount }: { locale: Locale; currentCount: number }) {
  const d = dict(locale);
  const t = d.regular;
  const c = d.courses;
  const [fileName, setFileName] = useState('');
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [plan, setPlan] = useState<RegularImportPlan | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const text = sheets[sheetIdx]?.text ?? '';

  function preview(tsv: string) {
    setPlan(null);
    setMessage(null);
    startTransition(async () => {
      const r = await previewRegularImport(tsv);
      if ('error' in r) { setMessage({ kind: 'error', text: r.error }); return; }
      setPlan(r);
    });
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setFileName(f.name);
    setPlan(null);
    setMessage(null);
    let list: Sheet[];
    try {
      if (/\.xlsx$/i.test(f.name)) {
        const { default: readXlsxFile } = await import('read-excel-file/browser');
        list = (await readXlsxFile(f)).map(s => ({ name: s.sheet, text: sheetToTsv(s.data) }));
      } else {
        list = [{ name: f.name, text: await f.text() }];
      }
    } catch {
      setSheets([]);
      setMessage({ kind: 'error', text: t.readFailed });
      return;
    }
    setSheets(list);
    setSheetIdx(0);
    if (list[0]) preview(list[0].text);
  }

  function onConfirm() {
    startTransition(async () => {
      const r = await confirmRegularImport(text);
      if ('error' in r) { setMessage({ kind: 'error', text: r.error }); return; }
      setMessage({ kind: 'ok', text: t.imported(r.imported) });
      setSheets([]); setFileName(''); setPlan(null);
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
      <p className="text-sm text-muted-fg">{t.help}</p>
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="regular-import-file" className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-card)] bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/40">
          <UploadIcon className="size-4" /> {t.upload}
          <input id="regular-import-file" ref={fileRef} type="file" className="sr-only" onChange={onFile}
            accept=".xlsx,.csv,.txt,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/plain" />
        </label>
        {fileName && <span className="text-sm">{fileName}</span>}
        {sheets.length > 1 && (
          <label className="flex items-center gap-2 text-sm">
            {t.sheet}
            <select className="input !w-auto" value={sheetIdx} onChange={e => { const i = Number(e.target.value); setSheetIdx(i); preview(sheets[i].text); }}>
              {sheets.map((s, i) => <option key={i} value={i}>{s.name}</option>)}
            </select>
          </label>
        )}
        {pending && <span role="status" className="text-sm text-muted-fg">{t.working}</span>}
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
      {plan && plan.total > 0 && <p className="text-sm">{t.previewSummary(plan.total, plan.okCount, plan.mergedCount, plan.errorCount)}</p>}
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
