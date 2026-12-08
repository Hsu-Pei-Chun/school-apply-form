import { eq } from 'drizzle-orm';
import { Executor } from './db/client';
import { courses } from './db/schema';
import { DEGREES, Degree } from './degrees';
import { AppError } from './messages';
import { findRegularCourses } from './regular-courses';

/** 一般課程 A 一律從課務組匯入的名單選取：只採用科號，課名等資料以名單為準，每門印一個條碼。 */
export type CourseAInput = { code: string };
export type CourseASheetRow = { code: string; name: string; nameEn: string; time: string; teacher: string; barcode: string };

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
  coursesA: CourseASheetRow[];
  barcode: string;
  createdAt: string;
};

export const MAX_COURSES_A = 3;
export const MAX_APPLICANT_FIELD = 50;
export const STUDENT_ID_RE = /^\d{9}$/;

/** 條碼格式：學號-科號-B（9 + 1 + 15 + 1 + 1 = 27 碼）；科號內的補位空格原樣保留。 */
export function makeBarcode(studentId: string, courseBCode: string): string {
  return `${studentId}-${courseBCode}-B`;
}

/** 一般課程 A 的條碼：學號-科號-A（同樣 27 碼），每門課一個。 */
export function makeCourseABarcode(studentId: string, courseACode: string): string {
  return `${studentId}-${courseACode}-A`;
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

async function normalizeCoursesA(db: Executor, studentId: string, input: CourseAInput[]): Promise<CourseASheetRow[]> {
  // 名單上的科號含補位空格（15 碼），只去掉前後空白
  const codes = input.map(c => c.code.trim()).filter(Boolean);
  if (codes.length === 0) throw new AppError('courseARequired');
  if (codes.length > MAX_COURSES_A) throw new AppError('courseATooMany');
  if (new Set(codes).size !== codes.length) throw new AppError('courseADuplicate');
  const found = await findRegularCourses(db, codes);
  return codes.map(code => {
    const r = found.get(code);
    if (!r) throw new AppError('courseANotInList');
    return { code: r.code, name: r.name, nameEn: r.nameEn, time: r.time, teacher: r.teacher, barcode: makeCourseABarcode(studentId, r.code) };
  });
}

export async function prepareApplication(db: Executor, input: CreateApplicationInput): Promise<ApplicationSheet> {
  const applicant = normalizeApplicant(input);
  const coursesA = await normalizeCoursesA(db, applicant.studentId, input.coursesA);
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
