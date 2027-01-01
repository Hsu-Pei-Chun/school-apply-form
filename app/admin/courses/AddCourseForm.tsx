'use client';

import { useState, useTransition, type FormEvent } from 'react';
import Button from '@/components/Button';
import ErrorSummary, { type Problem } from '@/components/ErrorSummary';
import Field from '@/components/Field';
import { dict, Locale } from '@/lib/i18n';
import { msg } from '@/lib/messages';
import { addCourse } from './actions';

export default function AddCourseForm({ locale }: { locale: Locale }) {
  const d = dict(locale);
  const t = d.courses.add;
  const f = d.form;
  const [problems, setProblems] = useState<Problem[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [pending, startTransition] = useTransition();
  const fail = (p: Problem[]) => { setProblems(p); if (p.length) setAttempt(n => n + 1); };

  function check(form: FormData): Problem[] {
    const empty = (name: string) => !String(form.get(name) ?? '').trim();
    return [
      ...(empty('code') ? [{ id: 'code', label: t.code, text: f.fill(t.code) }] : /^[0-9A-Za-z ]{15}$/.test(String(form.get('code'))) ? [] : [{ id: 'code', label: t.code, text: msg(locale, 'courseCodeFormat') }]),
      ...(['name', 'teacher', 'time'] as const).filter(empty).map(id => ({ id, label: t[id], text: f.fill(t[id]) })),
    ];
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, data = new FormData(form), found = check(data);
    fail(found);
    if (found.length) return;
    startTransition(async () => {
      const r = await addCourse(data);
      if (r?.error) fail([{ text: r.error }]); else form.reset();
    });
  }
  // 檢查過之後，邊改邊更新提示
  const onInput = (e: FormEvent<HTMLFormElement>) => { if (problems.length) setProblems(check(new FormData(e.currentTarget))); };
  const field = (id: string) => ({ id, error: problems.find(p => p.id === id)?.text, quiet: true });

  return (
    <form onSubmit={onSubmit} onInput={onInput} noValidate className="flex flex-col gap-4">
      <ErrorSummary title={f.problems(problems.length)} problems={problems} attempt={attempt} />
      <div className="grid gap-4 sm:grid-cols-3 sm:items-start">
        <Field {...field('code')} label={t.code} hint={t.codeHint} must={f.required}>
          <input id="code" name="code" className="input font-mono" maxLength={15} required autoComplete="off" />
        </Field>
        <Field {...field('name')} label={t.name} must={f.required}><input id="name" name="name" className="input" required /></Field>
        <Field {...field('nameEn')} label={t.nameEn}><input id="nameEn" name="nameEn" className="input" /></Field>
        <Field {...field('teacher')} label={t.teacher} must={f.required}><input id="teacher" name="teacher" className="input" required /></Field>
        <Field {...field('time')} label={t.time} hint={t.timeHint} must={f.required}><input id="time" name="time" className="input font-mono" required /></Field>
        <Field {...field('note')} label={t.note}><input id="note" name="note" className="input" /></Field>
      </div>
      <Button type="submit" variant="primary" loading={pending} className="sm:self-end">{t.submit}</Button>
    </form>
  );
}
