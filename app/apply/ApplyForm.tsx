'use client';

import { useState, useTransition, type FormEvent } from 'react';
import Button from '@/components/Button';
import ErrorSummary, { type Problem } from '@/components/ErrorSummary';
import Field from '@/components/Field';
import PageTitle from '@/components/PageTitle';
import { DEGREES } from '@/lib/degrees';
import { dict, Locale } from '@/lib/i18n';
import CourseARows, { CourseARow, RegularOption, courseAMissing as countCourseAMissing, courseASearchId, emptyCourseARow } from './CourseARows';
import CourseBPicker, { CourseOption, courseTitle } from './CourseBPicker';
import FormSection from './FormSection';
import { submitApplication, type SubmitResult } from './actions';
import ApplicationSheet from './_sheet/ApplicationSheet';
import PrintToolbar from './_sheet/PrintToolbar';
import SheetFit from './_sheet/SheetFit';
import './_sheet/print.css';

type Applicant = { studentId: string; studentName: string; department: string; degree: string };

type Props = { courses: CourseOption[]; regularCourses?: RegularOption[]; maxCoursesA: number; locale: Locale };

export default function ApplyForm({ courses, regularCourses = [], maxCoursesA, locale }: Props) {
  const d = dict(locale);
  const t = d.apply;
  const [applicant, setApplicant] = useState<Applicant>({ studentId: '', studentName: '', department: '', degree: '' });
  const [rows, setRows] = useState<CourseARow[]>([emptyCourseARow(1)]);
  const [courseB, setCourseB] = useState('');
  const [error, setError] = useState<string | null>(null);
  // 產生好的申請表只放在這個分頁的記憶體裡，伺服器不留存
  const [result, setResult] = useState<Extract<SubmitResult, { ok: true }> | null>(null);
  // 按過「產生申請表」才開始標示錯誤，之後邊填邊更新
  const [attempt, setAttempt] = useState(0);
  const [pending, startTransition] = useTransition();

  const set = (k: keyof Applicant) => (e: { target: { value: string } }) => setApplicant(a => ({ ...a, [k]: e.target.value }));

  const f = d.form;
  const applicantErrors: Partial<Record<keyof Applicant, string>> = {
    ...(!applicant.studentId ? { studentId: f.fill(t.studentId) } : !/^\d{9}$/.test(applicant.studentId) ? { studentId: t.wrongStudentId } : {}),
    ...(!applicant.studentName.trim() && { studentName: f.fill(t.studentName) }),
    ...(!applicant.department.trim() && { department: f.fill(t.department) }),
    ...(!applicant.degree && { degree: t.missingDegree }),
  };
  const applicantMissing = Object.keys(applicantErrors).length;
  const courseAMissing = countCourseAMissing(rows);
  const picked = courses.find(c => c.code === courseB);
  const problems: Problem[] = [
    ...Object.entries(applicantErrors).map(([id, text]) => ({ id, label: t[id as keyof Applicant], text })),
    ...rows.flatMap((r, i) => (r.code ? [] : [{ id: courseASearchId(i), label: rows.length > 1 ? `${t.courseATitle}（${t.courseANth(i + 1)}）` : t.courseATitle, text: t.missingCourseA }])),
    ...(picked ? [] : [{ id: 'courseBSearch', label: t.courseB, text: t.missingCourseB }]),
  ];
  const showErrors = attempt > 0;
  const fieldError = (k: keyof Applicant) => (showErrors ? applicantErrors[k] : undefined);

  // 送出鈕不預先停用，也不用瀏覽器內建的驗證泡泡（noValidate）：按下後在最上方列出全部缺漏，點一下跳到欄位。
  // 申請表是一次性產出：整張表單與每個欄位都設 autoComplete="off"，請瀏覽器不要記錄、帶出或詢問是否儲存輸入過的資料
  // （公用電腦上會讓下一位使用者看到前一位的姓名、學號）。
  // 刻意用 onSubmit 而不是 <form action>：React 19 會在 action 結束後重設未受控欄位。
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (problems.length > 0) { setAttempt(n => n + 1); return; }
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const r = await submitApplication(formData);
      if (!r.ok) { setError(r.error); setAttempt(n => n + 1); return; }
      setAttempt(0);
      setResult(r);
      window.scrollTo(0, 0);
    });
  }

  const sections = [
    { title: t.applicant, done: applicantMissing === 0, todo: t.progressApplicant, status: applicantMissing === 0 ? t.statusDone : t.statusMissing(applicantMissing) },
    { title: t.courseATitle, done: courseAMissing === 0, todo: t.progressA, status: rows.length === courseAMissing ? t.statusNotPicked : t.statusPickedOf(rows.length - courseAMissing, maxCoursesA) },
    { title: t.courseB, done: Boolean(picked), todo: t.progressB, status: picked ? t.statusPicked : t.statusNotPicked },
  ];
  const submit = <Button type="submit" variant="primary" loading={pending} disabled={regularCourses.length === 0}>{t.submit}</Button>;

  if (result) {
    return (
      <div className="print-wrap">
        <PrintToolbar locale={locale} barcode={result.sheet.barcode} onBack={() => { setResult(null); window.scrollTo(0, 0); }} />
        <SheetFit key={result.sheet.barcode + result.sheet.createdAt} locale={locale} />
        <ApplicationSheet sheet={result.sheet} barcodeSvg={result.barcodeSvg} courseABarcodeSvgs={result.courseABarcodeSvgs} terms={result.terms} submitNote={result.submitNote} locale={locale} />
      </div>
    );
  }

  return (
    <div className="page-wide flex flex-col gap-5">
      <PageTitle title={t.title} intro={t.intro} />
      <form onSubmit={onSubmit} noValidate autoComplete="off" className="flex flex-col gap-5">
        <ErrorSummary title={f.problems(problems.length)} attempt={attempt}
          problems={error ? [{ text: error }] : showErrors ? problems : []} />
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex min-w-0 flex-col gap-5">
            <FormSection id="applicant" n={1} {...sections[0]}>
              <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-4">
                <Field id="studentId" label={t.studentId} hint={t.studentIdHint} must={f.required} error={fieldError('studentId')} quiet>
                  <input id="studentId" name="studentId" className="input font-mono" required inputMode="numeric"
                    pattern="\d{9}" maxLength={9} autoComplete="off" value={applicant.studentId} onChange={set('studentId')} />
                </Field>
                <Field id="studentName" label={t.studentName} must={f.required} error={fieldError('studentName')} quiet>
                  <input id="studentName" name="studentName" className="input" required maxLength={50} autoComplete="off"
                    value={applicant.studentName} onChange={set('studentName')} />
                </Field>
                <Field id="department" label={t.department} hint={t.departmentHint} must={f.required} error={fieldError('department')} quiet>
                  <input id="department" name="department" className="input" required maxLength={50} autoComplete="off"
                    value={applicant.department} onChange={set('department')} />
                </Field>
                <Field id="degree" label={t.degree} must={f.required} error={fieldError('degree')} quiet>
                  <select id="degree" name="degree" className="input" required autoComplete="off" value={applicant.degree} onChange={set('degree')}>
                    <option value="" disabled>{t.select}</option>
                    {DEGREES.map(g => <option key={g} value={g}>{d.degrees[g]}</option>)}
                  </select>
                </Field>
              </div>
            </FormSection>

            <FormSection id="courseA" n={2} {...sections[1]} sub={t.courseASub(maxCoursesA)}>
              <CourseARows rows={rows} max={maxCoursesA} onChange={setRows} locale={locale} options={regularCourses} showErrors={showErrors} />
            </FormSection>

            <FormSection id="courseB" n={3} {...sections[2]} sub={t.courseBSub}>
              <CourseBPicker courses={courses} value={courseB} labelledBy="courseB-title" locale={locale}
                error={showErrors && !picked ? t.missingCourseB : undefined} onChange={setCourseB} />
            </FormSection>
          </div>

          <aside aria-labelledby="summary-title" className="hidden flex-col gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-5 lg:sticky lg:top-5 lg:flex">
            <h2 id="summary-title" className="text-lg font-bold">{t.summaryTitle}</h2>
            <dl className="flex flex-col gap-2.5 text-sm">
              {sections.map(s => (
                <div key={s.title} className="flex justify-between gap-3"><dt className="text-muted-fg">{s.title}</dt>
                  <dd className={s.done ? 'font-bold text-success' : 'text-muted-fg'}>{s.status}</dd></div>
              ))}
            </dl>
            {picked && (
              <div className="flex flex-col gap-0.5 border-t border-border pt-3">
                <span className="text-xs text-muted-fg">{t.courseB}</span>
                <span className="font-bold">{courseTitle(picked, locale)}</span>
                <span className="text-sm text-muted-fg"><span className="font-mono">{picked.time}</span> · {picked.teacher}</span>
              </div>
            )}
            {submit}
            <p className="text-sm text-muted-fg">{t.submitNote}</p>
          </aside>
        </div>

        {/* 手機與平板：進度和送出鈕固定在畫面底部 */}
        <div className="bottom-bar sticky bottom-0 z-10 -mx-4 sm:-mx-5 flex items-center justify-between gap-3 border-t border-border bg-surface px-4 py-3 sm:px-5 shadow-[0_-4px_16px_rgb(0_0_0/0.06)] lg:hidden">
          <p className="text-sm leading-snug">{t.progress(sections.filter(s => s.done).length)}<br /><strong>{sections.find(s => !s.done)?.todo ?? t.progressDone}</strong></p>
          {submit}
        </div>
      </form>
    </div>
  );
}
