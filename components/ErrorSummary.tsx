'use client';

import { useEffect, useRef } from 'react';

/** 有 id 的是某個欄位的問題：按鈕上只寫欄位名稱 label，怎麼填寫寫在欄位下方（text 是同一句，滑鼠停留時顯示）；沒有 id 的是整張表單的錯誤（例如伺服器回覆） */
export type Problem = { id: string; label: string; text: string } | { id?: undefined; text: string };

// 表單最上方的錯誤清單：淺灰底，只有圖示是紅色，點按鈕跳到欄位。attempt 每次送出失敗加 1，讓焦點回到清單
export default function ErrorSummary({ title, problems, attempt }: { title: string; problems: Problem[]; attempt: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!attempt || !ref.current) return;
    ref.current.focus({ preventScroll: true });
    ref.current.scrollIntoView({ block: 'center' });
  }, [attempt]);
  if (problems.length === 0) return null;

  function jump(id: string) {
    const el = document.getElementById(id);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'center' });
  }
  const general = problems.filter(p => !p.id), fields = problems.filter(p => p.id !== undefined);
  return (
    <div ref={ref} role="alert" tabIndex={-1} className="flex flex-col gap-3 rounded-[var(--radius-control)] bg-background p-4 focus:outline-none">
      <p className="flex items-start gap-2 font-bold">
        <span aria-hidden="true" className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-danger text-sm leading-none text-white">!</span>
        {fields.length ? title : general.map(p => p.text).join(' ')}
      </p>
      {fields.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {fields.map(p => (
            <li key={p.id}>
              <button type="button" title={p.text} onClick={() => jump(p.id)}
                className="min-h-11 cursor-pointer rounded-[var(--radius-control)] border border-border bg-surface px-3.5 text-sm font-medium transition-colors duration-150 hover:border-primary hover:bg-tint focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
                {p.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
