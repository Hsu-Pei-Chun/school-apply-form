import { after } from 'next/server';
import { getDb } from '@/lib/db/client';
import { listActiveCourses } from '@/lib/courses';
import { MAX_COURSES_A } from '@/lib/applications';
import { listRegularCourses, refreshIfStale } from '@/lib/regular-courses';
import { getLocale } from '@/lib/locale';
import ApplyForm from './ApplyForm';

export const dynamic = 'force-dynamic';

export default async function ApplyPage() {
  const locale = await getLocale();
  const db = await getDb();
  // 名單太久沒檢查時，回應送出後在背景更新；這次先用現有名單，不讓學生等
  after(() => refreshIfStale(db));
  const courses = (await listActiveCourses(db)).map(c => ({ code: c.code, name: c.name, nameEn: c.nameEn, teacher: c.teacher, time: c.time, note: c.note }));

  return (
    <ApplyForm courses={courses} regularCourses={await listRegularCourses(db)} maxCoursesA={MAX_COURSES_A} locale={locale} />
  );
}
