import { after } from 'next/server';
import { getDb } from '@/lib/db/client';
import { countRegularCourses, getSyncState, refreshIfStale } from '@/lib/regular-courses';

export const dynamic = 'force-dynamic';

/**
 * 健康檢查：實際對資料庫執行一次查詢。供 .github/workflows/keep-alive.yml 定期呼叫，
 * 避免 Turso 免費方案的資料庫因閒置 10 天被封存，並順便檢查一般課程名單是否需要更新。
 * 回傳的名單狀態是這次檢查之前的，都是公開資訊。
 */
export async function GET() {
  try {
    const db = await getDb();
    const [count, { source, sourceUpdatedAt, checkedAt, error }] = await Promise.all([countRegularCourses(db), getSyncState(db)]);
    after(() => refreshIfStale(db));
    return Response.json({ ok: true, regularCourses: { count, source, sourceUpdatedAt, checkedAt, error } });
  } catch (e) {
    console.error('[health] database check failed', e);
    return Response.json({ ok: false }, { status: 503 });
  }
}
