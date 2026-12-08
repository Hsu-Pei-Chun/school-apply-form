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
  it('科號格式錯、課名空白、同科號但課名或時間不同都列為錯誤', () => {
    const plan = planRegularImport(parseRegularImport([HEAD, row('EE201001'), row('11520EE  201001', ''), row('11520CS  342301', 'A'), row('11520CS  342301', 'B')].join('\n')));
    expect(plan).toMatchObject({ total: 4, okCount: 1, errorCount: 3 });
    expect(plan.errors.map(e => e.status === 'error' && e.reason)).toEqual(['courseCodeFormat', 'regularNameRequired', 'regularConflict']);
  });
  it('校務系統匯出格式：C_KEY／課名／C_NAME_EN 標題，合授課程每位老師一行 → 合併成一門', () => {
    const text = [
      'C_KEY\t課名\tC_NAME_EN\t上課時間\t學分\t教師\tTEA_NAME_EN',
      '11520BAI 500200\t統計與機器學習概論二\tIntro to Stats and ML (II)\tT2T3T4\t3\t蔡明剛\tTSAI',
      '11520BAI 500200\t統計與機器學習概論二\tIntro to Stats and ML (II)\tT2T3T4\t3\t楊立威\tYANG',
      '11520BAI 500200\t統計與機器學習概論二\tIntro to Stats and ML (II)\tT2T3T4\t3\t蔡明剛\tTSAI',
      '11520ANTH678500\t藝術人類學\tArt\tR6R7R8\t3\t許&#28702;文\t',
      '11520AES 510100\t碩士班專題研究\tMS Graduate Research\t0\t1\t指導教授\t',
    ].join('\n');
    const plan = planRegularImport(parseRegularImport(text));
    expect(plan).toMatchObject({ total: 5, okCount: 3, mergedCount: 2, errorCount: 0 });
    expect(plan.sample.map(c => [c.code, c.name, c.nameEn, c.time, c.teacher])).toEqual([
      ['11520BAI 500200', '統計與機器學習概論二', 'Intro to Stats and ML (II)', 'T2T3T4', '蔡明剛、楊立威'],
      ['11520ANTH678500', '藝術人類學', 'Art', 'R6R7R8', '許瀞文'],
      ['11520AES 510100', '碩士班專題研究', 'MS Graduate Research', '', '指導教授'],
    ]);
  });
  it('sheetToTsv：xlsx 讀出的儲存格（數字、null、含換行）轉成 Tab 分隔文字', async () => {
    const { sheetToTsv } = await import('@/lib/sheet-text');
    expect(sheetToTsv([['科號', '課名', '學分'], ['11520EE  201001', '電路\n學', 3], ['11520CS  342301', null, undefined]]))
      .toBe('科號\t課名\t學分\n11520EE  201001\t電路 學\t3\n11520CS  342301\t\t');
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
