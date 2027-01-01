import { COURSE_CODE_RE } from './courses';

/** 校務資訊系統每日匯出的全校開課資料（open_course_data.json）：下載與解析。 */

export type SourceId = 'school' | 'mirror';
export const SOURCES: Record<SourceId, string> = {
  school: 'https://www.ccxp.nthu.edu.tw/ccxp/INQUIRE/JH/OPENDATA/open_course_data.json',
  // 同一份檔案的備份：nthu-courses-excel 的 GitHub Actions 定時向校方抓取。國外主機有時連不上校方，才改用這份
  mirror: 'https://raw.githubusercontent.com/Hsu-Pei-Chun/nthu-courses-excel/course-data/open_course_data.json',
};
// 含讀完內容的時間，才擋得住「有回應但傳到一半停住」
const TIMEOUT_MS = 60_000;

export type OpenCourse = { code: string; name: string; nameEn: string; time: string; teacher: string };
export type Download = { text: string; etag: string; updatedAt: string };

/** 下載來源檔；etag 相同（檔案沒變）時回傳 null。 */
export async function downloadOpenCourseData(source: SourceId, etag: string, fetcher: typeof fetch = fetch): Promise<Download | null> {
  const res = await fetcher(SOURCES[source], {
    headers: etag ? { 'If-None-Match': etag } : {},
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 304) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const modified = Date.parse(res.headers.get('last-modified') ?? '');
  return {
    text: await res.text(),
    etag: res.headers.get('etag') ?? '',
    updatedAt: Number.isNaN(modified) ? '' : new Date(modified).toISOString(),
  };
}

// 教師姓名的罕用字是 HTML 數字實體（例：許&#28702;文）
const decodeEntities = (s: string) =>
  s.replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));

// 一行一筆、行內以 Tab 分隔的欄位，取每行的第 i 格
const column = (value: string, i: number) => value.split('\n').map(line => (line.split('\t')[i] ?? '').trim()).filter(Boolean);

/**
 * 解析 JSON。科號或課名不合格的課略過並計數；略過超過一半代表格式已改變，整份不採用。
 * 標記「停開」的課不列入名單，也不算不合格。
 * 改了這裡的規則要另加 migration 清空 regular_courses_sync.etag，否則來源檔沒變就不會重新解析（例：0007）。
 * - 教室與上課時間：每行「教室⇥時間」，只取時間；多間教室的時間依序相接（M5M6 + M7M8 → M5M6M7M8）
 * - 授課教師：每行「中文姓名⇥英文姓名」，只取中文姓名，以「、」串接
 */
export function parseOpenCourseData(text: string): { courses: OpenCourse[]; skipped: number } {
  const data: unknown = JSON.parse(text);
  if (!Array.isArray(data)) throw new Error('不是課程陣列');
  const byCode = new Map<string, OpenCourse>();
  let skipped = 0;
  for (const item of data as Record<string, unknown>[]) {
    const get = (key: string) => decodeEntities(String(item?.[key] ?? ''));
    if (get('停開註記').includes('停開')) continue;
    const code = get('科號').trim();
    const name = get('課程中文名稱').trim();
    if (!COURSE_CODE_RE.test(code) || !name || byCode.has(code)) { skipped++; continue; }
    byCode.set(code, {
      code, name,
      nameEn: get('課程英文名稱').trim(),
      time: [...new Set(column(get('教室與上課時間'), 1))].join(''),
      teacher: [...new Set(column(get('授課教師'), 0))].join('、'),
    });
  }
  if (byCode.size === 0 || skipped > data.length / 2) throw new Error(`格式不符：${data.length} 筆中只有 ${byCode.size} 筆可用`);
  return { courses: [...byCode.values()], skipped };
}
