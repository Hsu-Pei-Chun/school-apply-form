import { asc, inArray, sql } from 'drizzle-orm';
import { Db, Executor } from './db/client';
import { regularCourses, RegularCourse } from './db/schema';
import { COURSE_CODE_RE } from './courses';
import { parseCourseImport, ParsedRow } from './course-import';
import { AppError, MessageKey } from './messages';

/**
 * 一般課程（Course A）名單：課務組匯入當學期全部開課資料（約數千門），學生從清單搜尋選取 A 課程，
 * 不必自己打科號。每次匯入都「整批取代」舊名單。
 */

// 全校一學期約 3,000～5,000 門課，留一些餘裕
export const MAX_REGULAR_IMPORT_LINES = 20000;

export type RegularPlanRow = ParsedRow & ({ status: 'ok' } | { status: 'error'; reason: MessageKey });
export type RegularImportPlan = { total: number; okCount: number; errorCount: number; errors: RegularPlanRow[]; sample: RegularPlanRow[] };

export function parseRegularImport(text: string): ParsedRow[] {
  // 名單只用到科號、課名、英文課名、上課時間、教師；時間或教師空白的課（例如論文、專題）也收
  return parseCourseImport(text, { maxLines: MAX_REGULAR_IMPORT_LINES, required: ['code', 'name'] });
}

export function planRegularImport(rows: ParsedRow[]): RegularImportPlan {
  const seen = new Set<string>();
  const checked: RegularPlanRow[] = rows.map(r => {
    if (!COURSE_CODE_RE.test(r.code)) return { ...r, status: 'error', reason: 'courseCodeFormat' };
    if (!r.name) return { ...r, status: 'error', reason: 'regularNameRequired' };
    if (r.name.length > 200 || r.nameEn.length > 200 || r.teacher.length > 200 || r.time.length > 100) {
      return { ...r, status: 'error', reason: 'regularFieldTooLong' };
    }
    if (seen.has(r.code)) return { ...r, status: 'error', reason: 'duplicateInBatch' };
    seen.add(r.code);
    return { ...r, status: 'ok' };
  });
  const errors = checked.filter(r => r.status === 'error');
  return {
    total: checked.length,
    okCount: checked.length - errors.length,
    errorCount: errors.length,
    // 名單可能有幾千行，畫面只需要看錯誤與前幾筆樣本
    errors: errors.slice(0, 200),
    sample: checked.filter(r => r.status === 'ok').slice(0, 20),
  };
}

/** 清空舊名單後寫入新名單（同一個交易，失敗時舊名單不受影響）。有任何錯誤行就整批不匯入。 */
export async function replaceRegularCourses(db: Db, rows: ParsedRow[]): Promise<number> {
  const plan = planRegularImport(rows);
  if (plan.errorCount > 0) throw new AppError('importHasErrors');
  if (plan.okCount === 0) throw new AppError('importEmpty');
  const importedAt = new Date().toISOString();
  const values = rows.map(r => ({ code: r.code, name: r.name, nameEn: r.nameEn, teacher: r.teacher, time: r.time, importedAt }));
  await db.transaction(async (tx) => {
    await tx.delete(regularCourses).run();
    // 分批寫入：遠端資料庫（Turso）單一查詢的參數數量有上限
    for (let i = 0; i < values.length; i += 100) {
      await tx.insert(regularCourses).values(values.slice(i, i + 100)).run();
    }
  });
  return values.length;
}

export type RegularCourseOption = Pick<RegularCourse, 'code' | 'name' | 'nameEn' | 'teacher' | 'time'>;

export async function listRegularCourses(db: Executor): Promise<RegularCourseOption[]> {
  return db.select({ code: regularCourses.code, name: regularCourses.name, nameEn: regularCourses.nameEn, teacher: regularCourses.teacher, time: regularCourses.time })
    .from(regularCourses).orderBy(asc(regularCourses.code)).all();
}

export async function regularCoursesSummary(db: Executor): Promise<{ count: number; importedAt: string | null }> {
  const r = await db.select({ count: sql<number>`count(*)`, importedAt: sql<string | null>`max(${regularCourses.importedAt})` }).from(regularCourses).get();
  return { count: Number(r?.count ?? 0), importedAt: r?.importedAt ?? null };
}

export async function findRegularCourses(db: Executor, codes: string[]): Promise<Map<string, RegularCourseOption>> {
  const out = new Map<string, RegularCourseOption>();
  if (codes.length === 0) return out;
  const rows = await db.select().from(regularCourses).where(inArray(regularCourses.code, codes)).all();
  for (const r of rows) out.set(r.code, r);
  return out;
}
