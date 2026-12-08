import { getDb } from '@/lib/db/client';
import { listActiveCourses } from '@/lib/courses';
import { MAX_COURSES_A } from '@/lib/applications';
import { listRegularCourses } from '@/lib/regular-courses';
import { getLocale } from '@/lib/locale';
import ApplyForm from './ApplyForm';

export const dynamic = 'force-dynamic';

export default async function ApplyPage() {
  const locale = await getLocale();
  const db = await getDb();
  const courses = (await listActiveCourses(db)).map(c => ({ code: c.code, name: c.name, nameEn: c.nameEn, teacher: c.teacher, time: c.time, note: c.note }));

  return (
    <ApplyForm courses={courses} regularCourses={await listRegularCourses(db)} maxCoursesA={MAX_COURSES_A} locale={locale} />
  );
}
