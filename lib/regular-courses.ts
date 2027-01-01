import { asc, count, inArray } from 'drizzle-orm';
import { Db, Executor } from './db/client';
import { regularCourses, regularCoursesSync, RegularCourse, RegularCoursesSync } from './db/schema';
import { downloadOpenCourseData, OpenCourse, parseOpenCourseData, SourceId } from './open-course-data';

/**
 * 一般課程（Course A）名單：自動取自校務資訊系統每日匯出的開課資料，學生從清單搜尋選取 A 課程，不必自己打科號。
 * 網站被使用時若距離上次檢查已超過一段時間，就在背景檢查來源檔；檔案有變才「整批取代」舊名單，失敗則沿用舊名單。
 */

const HOUR = 3_600_000;
const CHECK_INTERVAL = HOUR;
const RETRY_INTERVAL = HOUR / 6;
// 備份檔可能比校方舊幾小時，校方連不上超過一天才改用，免得名單倒退
const MIRROR_AFTER = 24 * HOUR;

type SyncState = Omit<RegularCoursesSync, 'id'>;
const EMPTY: SyncState = { source: '', etag: '', sourceUpdatedAt: '', checkedAt: '', schoolOkAt: '', skipped: 0, error: '' };
const since = (iso: string, now: number) => (iso ? now - Date.parse(iso) : Infinity);

export async function getSyncState(db: Executor): Promise<SyncState> {
  return (await db.select().from(regularCoursesSync).get()) ?? EMPTY;
}

async function saveSyncState(db: Executor, state: SyncState) {
  await db.insert(regularCoursesSync).values({ ...state, id: 1 }).onConflictDoUpdate({ target: regularCoursesSync.id, set: state }).run();
}

/** 清空舊名單後寫入新名單（與同步狀態同一個交易，失敗時舊名單不受影響）。 */
export async function replaceRegularCourses(db: Db, courses: OpenCourse[], state: SyncState = EMPTY): Promise<void> {
  const importedAt = new Date().toISOString();
  const values = courses.map(c => ({ ...c, importedAt }));
  await db.transaction(async (tx) => {
    await tx.delete(regularCourses).run();
    // 分批寫入：遠端資料庫（Turso）單一查詢的參數數量有上限
    for (let i = 0; i < values.length; i += 100) {
      await tx.insert(regularCourses).values(values.slice(i, i + 100)).run();
    }
    await saveSyncState(tx, state);
  });
}

export type RefreshResult = 'updated' | 'unchanged' | 'failed';

/** 檢查來源檔並更新名單。不丟出下載或格式錯誤：記在同步狀態裡，名單維持原樣。 */
export async function refreshRegularCourses(db: Db, fetcher: typeof fetch = fetch, now = Date.now()): Promise<RefreshResult> {
  const prev = await getSyncState(db);
  const checkedAt = new Date(now).toISOString();
  const sources: SourceId[] = since(prev.schoolOkAt, now) > MIRROR_AFTER ? ['school', 'mirror'] : ['school'];
  const errors: string[] = [];
  for (const source of sources) {
    try {
      const file = await downloadOpenCourseData(source, prev.source === source ? prev.etag : '', fetcher);
      const state = { ...prev, source, checkedAt, schoolOkAt: source === 'school' ? checkedAt : prev.schoolOkAt, error: errors.join('；') };
      if (!file) {
        await saveSyncState(db, state);
        return 'unchanged';
      }
      const { courses, skipped } = parseOpenCourseData(file.text);
      await replaceRegularCourses(db, courses, { ...state, etag: file.etag, sourceUpdatedAt: file.updatedAt, skipped });
      return 'updated';
    } catch (e) {
      console.error(`[regular-courses] ${source} 更新失敗`, e);
      errors.push(`${source}: ${e instanceof Error ? e.message : String(e)}`.slice(0, 200));
    }
  }
  await saveSyncState(db, { ...prev, checkedAt, error: errors.join('；') });
  return 'failed';
}

const g = globalThis as { __regularCoursesRefresh?: Promise<RefreshResult> };

/** 同一時間只跑一個更新，後來的請求共用同一個結果。 */
export function refreshOnce(db: Db): Promise<RefreshResult> {
  g.__regularCoursesRefresh ??= refreshRegularCourses(db).finally(() => { g.__regularCoursesRefresh = undefined; });
  return g.__regularCoursesRefresh;
}

export function isStale(state: SyncState, now = Date.now()): boolean {
  return since(state.checkedAt, now) > (state.error ? RETRY_INTERVAL : CHECK_INTERVAL);
}

/** 供頁面在回應送出後（next/server 的 after）呼叫，不讓使用者等待。 */
export async function refreshIfStale(db: Db): Promise<void> {
  try {
    if (isStale(await getSyncState(db))) await refreshOnce(db);
  } catch (e) {
    console.error('[regular-courses] 背景更新失敗', e);
  }
}

export type RegularCourseOption = Pick<RegularCourse, 'code' | 'name' | 'nameEn' | 'teacher' | 'time'>;

export async function listRegularCourses(db: Executor): Promise<RegularCourseOption[]> {
  return db.select({ code: regularCourses.code, name: regularCourses.name, nameEn: regularCourses.nameEn, teacher: regularCourses.teacher, time: regularCourses.time })
    .from(regularCourses).orderBy(asc(regularCourses.code)).all();
}

export async function countRegularCourses(db: Executor): Promise<number> {
  return (await db.select({ n: count() }).from(regularCourses).get())?.n ?? 0;
}

export async function findRegularCourses(db: Executor, codes: string[]): Promise<Map<string, RegularCourseOption>> {
  const out = new Map<string, RegularCourseOption>();
  if (codes.length === 0) return out;
  const rows = await db.select().from(regularCourses).where(inArray(regularCourses.code, codes)).all();
  for (const r of rows) out.set(r.code, r);
  return out;
}
