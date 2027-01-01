import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createDb, Db } from '@/lib/db/client';
import { getSyncState, isStale, listRegularCourses, refreshRegularCourses } from '@/lib/regular-courses';
import { parseOpenCourseData, SOURCES } from '@/lib/open-course-data';

const item = (code: string, name = '課程', time = 'EE資電201\tM1M2\n', teacher = '王大明\tWANG, DA-MING\n') =>
  ({ 科號: code, 課程中文名稱: name, 課程英文名稱: 'Course', 學分數: '3', 教室與上課時間: time, 授課教師: teacher });
const json = (...items: unknown[]) => JSON.stringify(items);

describe('parseOpenCourseData', () => {
  const one = (...args: Parameters<typeof item>) => parseOpenCourseData(json(item(...args))).courses[0];

  it('只取上課時間、不含教室；只取教師中文姓名；科號補位空格原樣保留', () => {
    expect(one('11520EE  201001', '電路學')).toEqual({ code: '11520EE  201001', name: '電路學', nameEn: 'Course', time: 'M1M2', teacher: '王大明' });
  });
  it('多間教室的時間依序相接、相同時間不重複；多位教師以頓號串接；罕用字轉回中文', () => {
    expect(one('11520CHEM200000', '實驗', 'CHEM化   326\tM5M6\nCHEM化   324\tM7M8\n').time).toBe('M5M6M7M8');
    expect(one('11520CHEM200000', '實驗', 'CHEM化   326\tM5M6\nCHEM化   324\tM5M6\n').time).toBe('M5M6');
    expect(one('11520ANTH678500', '藝術', '', '張晴文\tCHANG\n許&#28702;文\t\n')).toMatchObject({ time: '', teacher: '張晴文、許瀞文' });
  });
  it('標記「停開」的課不列入名單，也不算不合格', () => {
    const r = parseOpenCourseData(json(item('11520EE  201001'), { ...item('11520CS  342301'), 停開註記: '停開' }, { ...item('11520GE  110101'), 停開註記: '' }));
    expect([r.courses.map(c => c.code), r.skipped]).toEqual([['11520EE  201001', '11520GE  110101'], 0]);
  });
  it('個別不合格或重複的資料略過並計數；大多不合格、空陣列、不是陣列則整份不採用', () => {
    const ok = item('11520EE  201001');
    const r = parseOpenCourseData(json(ok, item('11520CS  342301'), item('11520GE  110101'), ok, item('11520GE  110102', ' ')));
    expect([r.courses.length, r.skipped]).toEqual([3, 2]);
    expect(() => parseOpenCourseData(json(ok, item('bad'), item('bad')))).toThrow('格式不符');
    expect(() => parseOpenCourseData('[]')).toThrow();
    expect(() => parseOpenCourseData('{}')).toThrow('不是課程陣列');
    expect(() => parseOpenCourseData('[{"科號":')).toThrow();
  });
});

describe('refreshRegularCourses', () => {
  const T = Date.parse('2027-01-01T00:00:00Z');
  const H = 3_600_000;
  let db: Db;
  beforeEach(async () => {
    db = await createDb(':memory:');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  const codes = async () => (await listRegularCourses(db)).map(c => c.code);
  const reply = (body: string, etag = '"1"') => new Response(body, { headers: { etag, 'last-modified': 'Thu, 31 Dec 2026 20:31:04 GMT' } });
  const site = (handlers: { school: () => Response; mirror?: () => Response }) => vi.fn(async (url: unknown, _init?: RequestInit) => {
    if (url === SOURCES.school) return handlers.school();
    if (!handlers.mirror) throw new Error('不該用備份');
    return handlers.mirror();
  });
  const down = () => { throw new Error('連不上'); };

  it('整批取代舊名單，並記錄校方更新時間', async () => {
    expect(await refreshRegularCourses(db, site({ school: () => reply(json(item('11520EE  201001'), item('11520CS  342301'))) }), T)).toBe('updated');
    expect(await codes()).toEqual(['11520CS  342301', '11520EE  201001']);
    expect(await getSyncState(db)).toMatchObject({ source: 'school', sourceUpdatedAt: '2026-12-31T20:31:04.000Z', error: '' });
    await refreshRegularCourses(db, site({ school: () => reply(json(item('11520GE  110101')), '"2"') }), T + H);
    expect(await codes()).toEqual(['11520GE  110101']);
  });
  it('帶上次的 ETag 詢問，檔案沒變就不動名單', async () => {
    await refreshRegularCourses(db, site({ school: () => reply(json(item('11520EE  201001'))) }), T);
    const f = site({ school: () => new Response(null, { status: 304 }) });
    expect(await refreshRegularCourses(db, f, T + H)).toBe('unchanged');
    expect(f.mock.calls[0][1]?.headers).toEqual({ 'If-None-Match': '"1"' });
    expect(await codes()).toEqual(['11520EE  201001']);
    expect((await getSyncState(db)).checkedAt).toBe(new Date(T + H).toISOString());
  });
  it('校方失敗：一天內沿用舊名單、不用備份；超過一天改用備份；恢復後回到校方', async () => {
    await refreshRegularCourses(db, site({ school: () => reply(json(item('11520EE  201001'))) }), T);
    for (const school of [down, () => new Response('', { status: 503 }), () => reply('<html>')]) {
      expect(await refreshRegularCourses(db, site({ school }), T + H)).toBe('failed');
    }
    expect(await codes()).toEqual(['11520EE  201001']);
    expect((await getSyncState(db)).error).toContain('school');

    const mirror = () => reply(json(item('11520CS  342301')), '"m"');
    expect(await refreshRegularCourses(db, site({ school: down, mirror }), T + 25 * H)).toBe('updated');
    expect(await codes()).toEqual(['11520CS  342301']);
    expect((await getSyncState(db)).source).toBe('mirror');

    const back = site({ school: () => reply(json(item('11520GE  110101'))) });
    expect(await refreshRegularCourses(db, back, T + 26 * H)).toBe('updated');
    expect(back.mock.calls[0][1]?.headers).toEqual({});
    expect(await getSyncState(db)).toMatchObject({ source: 'school', error: '' });
  });
  it('大量資料分批寫入', async () => {
    const many = Array.from({ length: 1234 }, (_, i) => item(`11520EE  ${200000 + i}`));
    await refreshRegularCourses(db, site({ school: () => reply(json(...many)) }), T);
    expect((await codes()).length).toBe(1234);
  });
  it('isStale：成功後 1 小時、失敗後 10 分鐘再檢查', async () => {
    expect(isStale(await getSyncState(db), T)).toBe(true);
    const s = { ...(await getSyncState(db)), checkedAt: new Date(T).toISOString() };
    expect([isStale(s, T + H / 2), isStale(s, T + 2 * H)]).toEqual([false, true]);
    expect(isStale({ ...s, error: 'x' }, T + H / 2)).toBe(true);
  });
});
