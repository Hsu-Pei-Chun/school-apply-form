'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/Button';
import { dict, Locale } from '@/lib/i18n';
import type { RefreshResult } from '@/lib/regular-courses';
import { refreshNow } from './actions';

// failed：上次更新失敗，按鈕改成醒目的「再試一次」。失敗原因由頁面的狀態卡顯示，這裡只補充按下後的結果
export default function RefreshButton({ locale, failed }: { locale: Locale; failed: boolean }) {
  const t = dict(locale).regular;
  const [result, setResult] = useState<RefreshResult | 'offline' | null>(null);
  const [pending, startTransition] = useTransition();

  function onClick() {
    setResult(null);
    startTransition(async () => {
      try { setResult(await refreshNow()); } catch { setResult('offline'); }
    });
  }

  return (
    <div className="flex flex-col gap-1.5 sm:items-end">
      <Button type="button" variant={failed ? 'primary' : 'secondary'} onClick={onClick} loading={pending}>{failed ? t.retry : t.refresh}</Button>
      {result === 'offline' && <p role="alert" className="text-sm text-danger">{t.result.failed}</p>}
      {(result === 'updated' || result === 'unchanged') && <p role="status" className="text-sm text-success">{t.result[result]}</p>}
    </div>
  );
}
