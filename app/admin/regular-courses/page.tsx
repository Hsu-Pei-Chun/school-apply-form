import { after } from 'next/server';
import Badge from '@/components/Badge';
import PageTitle from '@/components/PageTitle';
import { getDb } from '@/lib/db/client';
import { getSyncState, listRegularCourses, refreshIfStale } from '@/lib/regular-courses';
import { SOURCES } from '@/lib/open-course-data';
import { formatDateTime } from '@/lib/format';
import { getLocale } from '@/lib/locale';
import { dict } from '@/lib/i18n';
import RefreshButton from './RefreshButton';
import RegularCoursesList from './RegularCoursesList';

export const dynamic = 'force-dynamic';

const BOX = 'rounded-[var(--radius-control)] px-3.5 py-2.5';
const NOTE = { warning: `${BOX} bg-warning-bg text-warning`, danger: `${BOX} bg-danger-bg text-danger` };

export default async function RegularCoursesPage() {
  const locale = await getLocale();
  const t = dict(locale).regular;
  const db = await getDb();
  const [sync, rows] = await Promise.all([getSyncState(db), listRegularCourses(db)]);
  after(() => refreshIfStale(db));
  // 有名單但上次沒更新成功：繼續用舊名單，顯示失敗與原因。改用備份檔時名單是新的，另外說明即可
  const failed = Boolean(sync.error) && sync.source !== 'mirror';
  const badge = failed ? <Badge tone="danger">{t.statusFailed}</Badge>
    : rows.length > 0 ? <Badge tone="success">{t.statusOk}</Badge> : <Badge tone="warning">{t.statusNone}</Badge>;
  const stats: [string, React.ReactNode][] = [
    [t.status, badge],
    ...(sync.sourceUpdatedAt ? [[failed ? t.usedList : t.sourceUpdated, formatDateTime(sync.sourceUpdatedAt)] as [string, string]] : []),
    [t.count, t.countOf(rows.length)],
  ];
  return (
    <div className="page-wide flex flex-col gap-5">
      <PageTitle title={t.title} intro={t.intro} />
      <section className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <dl className="flex flex-wrap gap-x-12 gap-y-3">
            {stats.map(([k, v]) => <div key={k}><dt className="text-sm text-muted-fg">{k}</dt><dd className="text-lg font-bold">{v}</dd></div>)}
          </dl>
          <RefreshButton locale={locale} failed={failed} />
        </div>
        {rows.length === 0 ? <p role="alert" className={NOTE.warning}>{t.none}</p>
          : failed && <p role="alert" className={NOTE.danger}>{t.failed(sync.error)}</p>}
        {sync.source === 'mirror' && <p className={NOTE.warning}>{t.fromMirror}</p>}
        <p className="flex flex-wrap gap-x-4 text-sm text-muted-fg">
          {sync.checkedAt && <span>{t.checked(formatDateTime(sync.checkedAt))}</span>}
          {sync.skipped > 0 && <span>{t.skipped(sync.skipped)}</span>}
          <a href={SOURCES.school} target="_blank" rel="noreferrer" className="text-primary underline">{t.sourceLink}</a>
        </p>
      </section>
      {rows.length > 0 && <RegularCoursesList locale={locale} rows={rows} />}
    </div>
  );
}
