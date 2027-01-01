'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/Button';
import { dict, Locale } from '@/lib/i18n';
import type { RefreshResult } from '@/lib/regular-courses';
import { refreshNow } from './actions';

export default function RefreshButton({ locale }: { locale: Locale }) {
  const t = dict(locale).regular;
  const [result, setResult] = useState<RefreshResult | null>(null);
  const [pending, startTransition] = useTransition();

  function onClick() {
    setResult(null);
    startTransition(async () => {
      try { setResult(await refreshNow()); } catch { setResult('failed'); }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="primary" onClick={onClick} loading={pending}>{t.refresh}</Button>
      {result && (
        <p role={result === 'failed' ? 'alert' : 'status'} className={`text-sm ${result === 'failed' ? 'text-danger' : 'text-success'}`}>{t.result[result]}</p>
      )}
    </div>
  );
}
