import { getDb } from '@/lib/db/client';
import { listRegularCourses, regularCoursesSummary } from '@/lib/regular-courses';
import { formatDateTime } from '@/lib/format';
import { getLocale } from '@/lib/locale';
import { dict } from '@/lib/i18n';
import RegularImportForm from './RegularImportForm';
import RegularCoursesList from './RegularCoursesList';

export const dynamic = 'force-dynamic';

export default async function RegularCoursesPage() {
  const locale = await getLocale();
  const t = dict(locale).regular;
  const db = await getDb();
  const [summary, rows] = await Promise.all([regularCoursesSummary(db), listRegularCourses(db)]);
  return (
    <div className="page-wide flex flex-col gap-6">
      <div>
        <h1 className="mb-1 text-2xl font-semibold">{t.title}</h1>
        <p className="text-muted-fg">{t.intro}</p>
      </div>
      <p role="status" className="rounded-[var(--radius-card)] border border-border bg-surface px-4 py-3">
        {summary.count > 0 && summary.importedAt ? t.current(summary.count, formatDateTime(summary.importedAt)) : t.none}
      </p>
      <section aria-labelledby="regular-import-title" className="rounded-[var(--radius-card)] border border-border bg-surface p-5 sm:p-6">
        <h2 id="regular-import-title" className="mb-4 text-lg font-semibold">{t.importTitle}</h2>
        <RegularImportForm locale={locale} currentCount={summary.count} />
      </section>
      {rows.length > 0 && <RegularCoursesList locale={locale} rows={rows} />}
    </div>
  );
}
