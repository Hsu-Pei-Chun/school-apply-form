import { describe, it, expect, beforeEach } from 'vitest';
import { createDb, Db } from '@/lib/db/client';
import { parseRegularImport, planRegularImport, replaceRegularCourses, listRegularCourses, regularCoursesSummary, MAX_REGULAR_IMPORT_LINES } from '@/lib/regular-courses';

const HEAD = '科號\t中文課名\t英文課名\t上課時間\t教師';
const row = (code: string, name = '課程', time = 'M1M2', teacher = '老師') => `${code}\t${name}\t\t${time}\t${teacher}`;

let db: Db;
beforeEach(async () => { db = await createDb(':memory:'); });

describe('parseRegularImport / planRegularImport', () => {
  it('科號、課名必填；時間、教師可空白；其他欄位順序不限', () => {
    const rows = parseRegularImport('教師,科號,課程中文名稱,其他\n王大明,11520EE  201001,電路學,x\n,11520GE  110101,科技與社會,');
    expect(rows.map(r => [r.code, r.name, r.teacher, r.time])).toEqual([['11520EE  201001', '電路學', '王大明', ''], ['11520GE  110101', '科技與社會', '', '']]);
    expect(planRegularImport(rows)).toMatchObject({ total: 2, okCount: 2, errorCount: 0 });
  });
  it('標題列缺科號或課名時報錯', () => {
    expect(() => parseRegularImport('科號\t教師\n11520EE  201001\t王')).toThrow('標題列缺少欄位：中文課名');
  });
  it('科號格式錯、課名空白、同批重複都列為錯誤', () => {
    const plan = planRegularImport(parseRegularImport([HEAD, row('EE201001'), row('11520EE  201001', ''), row('11520CS  342301'), row('11520CS  342301')].join('\n')));
    expect(plan).toMatchObject({ total: 4, okCount: 1, errorCount: 3 });
    expect(plan.errors.map(e => e.status === 'error' && e.reason)).toEqual(['courseCodeFormat', 'regularNameRequired', 'duplicateInBatch']);
  });
  it('可以一次匯入數千門（上限遠高於 X-Class 課程匯入的 2000 行）', () => {
    const lines = [HEAD];
    for (let i = 0; i < 5000; i++) lines.push(row(`11520EE  ${String(200000 + i)}`));
    expect(planRegularImport(parseRegularImport(lines.join('\n'))).okCount).toBe(5000);
    expect(MAX_REGULAR_IMPORT_LINES).toBeGreaterThanOrEqual(10000);
  });
});

describe('replaceRegularCourses', () => {
  it('每次匯入整批取代舊名單', async () => {
    await replaceRegularCourses(db, parseRegularImport([HEAD, row('11520EE  201001', '電路學'), row('11520CS  342301', '作業系統')].join('\n')));
    expect((await listRegularCourses(db)).map(c => c.code)).toEqual(['11520CS  342301', '11520EE  201001']);
    await replaceRegularCourses(db, parseRegularImport([HEAD, row('11520GE  110101', '科技與社會')].join('\n')));
    expect((await listRegularCourses(db)).map(c => c.name)).toEqual(['科技與社會']);
    const s = await regularCoursesSummary(db);
    expect(s.count).toBe(1);
    expect(s.importedAt).not.toBeNull();
  });
  it('有錯誤時整批不匯入，舊名單保留', async () => {
    await replaceRegularCourses(db, parseRegularImport([HEAD, row('11520EE  201001')].join('\n')));
    await expect(replaceRegularCourses(db, parseRegularImport([HEAD, row('11520CS  342301'), row('bad')].join('\n')))).rejects.toThrow('匯入內容有錯誤');
    expect((await listRegularCourses(db)).map(c => c.code)).toEqual(['11520EE  201001']);
  });
  it('空內容不能清空名單', async () => {
    await expect(replaceRegularCourses(db, parseRegularImport(HEAD))).rejects.toThrow('沒有可匯入的課程');
  });
  it('大量資料分批寫入', async () => {
    const lines = [HEAD];
    for (let i = 0; i < 1234; i++) lines.push(row(`11520EE  ${String(200000 + i)}`));
    expect(await replaceRegularCourses(db, parseRegularImport(lines.join('\n')))).toBe(1234);
    expect((await regularCoursesSummary(db)).count).toBe(1234);
  });
});
