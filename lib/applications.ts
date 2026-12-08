import { eq } from 'drizzle-orm';
import { Executor } from './db/client';
import { courses } from './db/schema';
import { DEGREES, Degree } from './degrees';
import { AppError } from './messages';

export type CourseAInput = { code: string; name: string; time: string; teacher: string };

export type ApplicantInput = { studentId: string; studentName: string; department: string; degree: string };

export type CreateApplicationInput = ApplicantInput & {
  coursesA: CourseAInput[];
  courseBCode: string;
};

/**
 * 申請表是一次性產出：伺服器只驗證資料、補上課程 B 的資訊並產生條碼，不寫入資料庫。
 * 結果只回傳給送出的那個瀏覽器顯示、列印或下載 PDF，關掉頁面就沒有了。
 */
export type ApplicationSheet = ApplicantInput & {
  degree: Degree;
  courseBCode: string;
  courseBName: string;
  courseBNameEn: string;
  courseBTeacher: string;
  courseBTime: string;
  courseBNote: string;
  coursesA: CourseAInput[];
  barcode: string;
  createdAt: string;
};

export const MAX_COURSES_A = 5;
export const MAX_APPLICANT_FIELD = 50;
export const STUDENT_ID_RE = /^\d{9}$/;

/** 條碼格式：學號-科號-B（9 + 1 + 15 + 1 + 1 = 27 碼）；科號內的補位空格原樣保留。 */
export function makeBarcode(studentId: string, courseBCode: string): string {
  return `${studentId}-${courseBCode}-B`;
}

function normalizeApplicant(input: ApplicantInput): ApplicantInput & { degree: Degree } {
  const a = {
    studentId: input.studentId.trim(), studentName: input.studentName.trim(),
    department: input.department.trim(), degree: input.degree.trim(),
  };
  if (!STUDENT_ID_RE.test(a.studentId)) throw new AppError('studentIdFormat');
  if (!a.studentName || !a.department) throw new AppError('applicantRequired');
  if (a.studentName.length > MAX_APPLICANT_FIELD || a.department.length > MAX_APPLICANT_FIELD) {
    throw new AppError('applicantTooLong', { n: MAX_APPLICANT_FIELD });
  }
  if (!(DEGREES as readonly string[]).includes(a.degree)) throw new AppError('degreeRequired');
  return { ...a, degree: a.degree as Degree };
}

function normalizeCoursesA(input: CourseAInput[]): CourseAInput[] {
  const rows = input.map(c => ({
    code: c.code.trim(), name: c.name.trim(), time: c.time.trim(), teacher: c.teacher.trim(),
  }));
  if (rows.length === 0 || rows.some(r => !r.code || !r.name || !r.time || !r.teacher)) {
    throw new AppError('courseARequired');
  }
  if (rows.length > MAX_COURSES_A) throw new AppError('courseATooMany');
  if (rows.some(r => r.code.length > 100 || r.name.length > 100 || r.time.length > 100 || r.teacher.length > 100)) {
    throw new AppError('courseATooLong');
  }
  return rows;
}

export async function prepareApplication(db: Executor, input: CreateApplicationInput): Promise<ApplicationSheet> {
  const applicant = normalizeApplicant(input);
  const coursesA = normalizeCoursesA(input.coursesA);
  const b = await db.select().from(courses).where(eq(courses.code, input.courseBCode)).get();
  if (!b || b.isActive !== 1) throw new AppError('courseUnavailable');
  return {
    ...applicant,
    courseBCode: b.code,
    courseBName: b.name,
    courseBNameEn: b.nameEn,
    courseBTeacher: b.teacher,
    courseBTime: b.time,
    courseBNote: b.note,
    coursesA,
    barcode: makeBarcode(applicant.studentId, b.code),
    createdAt: new Date().toISOString(),
  };
}
