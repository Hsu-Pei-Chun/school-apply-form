'use server';

import { getDb } from '@/lib/db/client';
import { prepareApplication, MAX_COURSES_A, CourseAInput, ApplicationSheet } from '@/lib/applications';
import { renderCode128Svg } from '@/lib/barcode';
import { getFormText } from '@/lib/form-settings';
import { getLocale } from '@/lib/locale';
import { errorText } from '@/lib/messages';

function parseCoursesA(formData: FormData): CourseAInput[] {
  const rows: CourseAInput[] = [];
  for (let i = 0; i <= MAX_COURSES_A; i++) {
    const get = (f: string) => formData.get(`courseA[${i}][${f}]`);
    if (get('code') === null && get('name') === null) continue;
    rows.push({
      code: String(get('code') ?? ''), name: String(get('name') ?? ''),
      time: String(get('time') ?? ''), teacher: String(get('teacher') ?? ''),
      source: get('source') === 'list' ? 'list' : 'manual',
    });
  }
  return rows;
}

export type SubmitResult =
  | { ok: true; sheet: ApplicationSheet; barcodeSvg: string; courseABarcodeSvgs: (string | null)[]; terms: string[]; submitNote: string }
  | { ok: false; error: string };

/**
 * 驗證並產生申請表內容，直接回傳給這個瀏覽器顯示；不寫入資料庫、不記錄任何個資。
 */
export async function submitApplication(formData: FormData): Promise<SubmitResult> {
  const field = (name: string) => String(formData.get(name) ?? '');
  const locale = await getLocale();
  try {
    const db = await getDb();
    const sheet = await prepareApplication(db, {
      studentId: field('studentId'),
      studentName: field('studentName'),
      department: field('department'),
      degree: field('degree'),
      coursesA: parseCoursesA(formData),
      courseBCode: field('courseBCode'),
    });
    const text = await getFormText(db, locale);
    return {
      ok: true, sheet, barcodeSvg: renderCode128Svg(sheet.barcode, 10),
      // 每門從名單選取的一般課程各一個條碼；自行填寫的課程（例如他校課程）沒有條碼
      courseABarcodeSvgs: sheet.coursesA.map(c => (c.barcode ? renderCode128Svg(c.barcode, 10) : null)),
      ...text,
    };
  } catch (e) {
    return { ok: false, error: errorText(locale, e) };
  }
}
