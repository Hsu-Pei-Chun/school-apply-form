import { after } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getSyncState, listRegularCourses, refreshIfStale } from '@/lib/regular-courses';
import { SOURCES } from '@/lib/open-course-data';
import { formatDateTime } from '@/lib/format';
import { getLocale } from '@/lib/locale';
import { dict } from '@/lib/i18n';
import RefreshButton from './RefreshButton';
import RegularCoursesList from './RegularCoursesList';

export const dynamic = 'force-dynamic';

export default async function RegularCoursesPage() {
  const locale = await getLocale();
  const t = dict(locale).regular;
  const db = await getDb();
  const [sync, rows] = await Promise.all([getSyncState(db), listRegularCourses(db)]);
  after(() => refreshIfStale(db));
  return (
    <div className="page-wide flex flex-col gap-6">
      <div>
        <h1 className="mb-1 text-2xl font-semibold">{t.title}</h1>
        <p className="text-muted-fg">{t.intro}</p>
      </div>
      <section className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-5 sm:p-6">
        <p className="font-semibold">{rows.length > 0 ? t.current(rows.length) : t.none}</p>
        <p className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-fg">
          {sync.sourceUpdatedAt && <span>{t.sourceUpdated(formatDateTime(sync.sourceUpdatedAt))}</span>}
          {sync.checkedAt && <span>{t.checked(formatDateTime(sync.checkedAt))}</span>}
          <a href={SOURCES.school} target="_blank" rel="noreferrer" className="text-primary underline">{t.sourceLink}</a>
        </p>
        {sync.source === 'mirror' && <p className="text-sm">{t.fromMirror}</p>}
        {sync.source !== 'mirror' && sync.error && <p className="text-sm text-danger">{t.failed(sync.error)}</p>}
        {sync.skipped > 0 && <p className="text-sm">{t.skipped(sync.skipped)}</p>}
        <RefreshButton locale={locale} />
      </section>
      {rows.length > 0 && <RegularCoursesList locale={locale} rows={rows} />}
    </div>
  );
}
