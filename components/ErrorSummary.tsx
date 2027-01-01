'use client';

import { useEffect, useRef } from 'react';

/** id 是要跳過去的欄位；沒有 id 的是整張表單的錯誤（例如伺服器回覆） */
export type Problem = { id?: string; text: string };

// 表單最上方的錯誤清單：點一下跳到欄位。attempt 每次送出失敗加 1，讓焦點回到清單
export default function ErrorSummary({ title, problems, attempt }: { title: string; problems: Problem[]; attempt: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!attempt || !ref.current) return;
    ref.current.focus({ preventScroll: true });
    ref.current.scrollIntoView({ block: 'center' });
  }, [attempt]);
  if (problems.length === 0) return null;

  function jump(e: React.MouseEvent, id: string) {
    e.preventDefault();
    const el = document.getElementById(id);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'center' });
  }
  return (
    <div ref={ref} role="alert" tabIndex={-1} className="rounded-[var(--radius-control)] bg-danger-bg px-4 py-3 text-danger focus:outline-none">
      {problems.some(p => p.id) && <p className="font-bold">{title}</p>}
      <ul className="flex flex-wrap gap-x-6">
        {problems.map(p => (
          <li key={p.id ?? p.text}>
            {p.id ? <a href={`#${p.id}`} onClick={e => jump(e, p.id!)} className="inline-flex min-h-11 items-center font-bold underline underline-offset-2">{p.text}</a> : p.text}
          </li>
        ))}
      </ul>
    </div>
  );
}
