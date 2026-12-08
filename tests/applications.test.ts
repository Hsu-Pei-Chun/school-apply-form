import { describe, it, expect, beforeEach } from 'vitest';
import { createDb, Db } from '@/lib/db/client';
import { createCourse, setCourseActive } from '@/lib/courses';
import { prepareApplication, makeBarcode, makeCourseABarcode } from '@/lib/applications';
import { replaceRegularCourses, parseRegularImport } from '@/lib/regular-courses';

const SID = '113000001';
const B1 = '11510EECS200101';
const B2 = '11510MATH200102';
const A1 = { code: 'EE2010', name: '電路學', time: 'M3M4', teacher: '林教授' };
const A2 = { code: 'CS1010', name: '計概', time: 'T5T6', teacher: '陳教授' };
const applicant = { studentId: SID, studentName: '王小明', department: '資訊工程學系', degree: '大學部' };
const base = { ...applicant, coursesA: [A1], courseBCode: B1 };

let db: Db;
beforeEach(async () => {
  db = await createDb(':memory:');
  await createCourse(db, { code: B1, name: 'X-Class 線代', teacher: '李教授', time: 'M1M2', nameEn: 'Linear Algebra', note: '限大學部' });
  await createCourse(db, { code: B2, name: 'X-Class 機率', teacher: '張教授', time: 'T3T4' });
});

describe('makeBarcode', () => {
  it('格式為 學號-科號-B，共 27 碼', () => {
    expect(makeBarcode(SID, B1)).toBe('113000001-11510EECS200101-B');
    expect(makeBarcode(SID, B1)).toHaveLength(27);
  });
  it('科號含補位空格時原樣保留', () => {
    expect(makeBarcode(SID, '11510CS  110400')).toBe('113000001-11510CS  110400-B');
  });
});

describe('prepareApplication', () => {
  it('回傳申請人、B 課程（含英文課名、備註）、A 課程與條碼', async () => {
    const a = await prepareApplication(db, { ...base, coursesA: [A1, A2] });
    expect(a).toMatchObject({
      studentId: SID, studentName: '王小明', department: '資訊工程學系', degree: '大學部',
      courseBCode: B1, courseBName: 'X-Class 線代', courseBNameEn: 'Linear Algebra', courseBTeacher: '李教授', courseBTime: 'M1M2', courseBNote: '限大學部',
      barcode: `${SID}-${B1}-B`,
    });
    expect(a.coursesA.map(c => c.name)).toEqual(['電路學', '計概']);
    expect(Number.isNaN(Date.parse(a.createdAt))).toBe(false);
  });
  it('一次性產出：資料庫裡只有課程與設定表，沒有任何申請資料', async () => {
    await prepareApplication(db, base);
    await prepareApplication(db, base);
    const tables = await db.$client.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite_%' ORDER BY name");
    expect(tables.rows.map(r => r.name)).toEqual(['courses', 'form_settings', 'regular_courses', 'syllabi']);
  });
  it('同學號同 B 課程可以再產生一次（不存資料，也就不擋重複）', async () => {
    const first = await prepareApplication(db, base);
    const again = await prepareApplication(db, { ...base, studentName: '別的名字', coursesA: [A2] });
    expect(again.barcode).toBe(first.barcode);
    expect(again.studentName).toBe('別的名字');
  });
  it('申請人欄位會 trim', async () => {
    const a = await prepareApplication(db, { ...base, studentId: ` ${SID} `, studentName: ' 王小明 ', department: ' 資工系 ' });
    expect(a).toMatchObject({ studentId: SID, studentName: '王小明', department: '資工系' });
  });
  it('A 課程欄位會 trim', async () => {
    const a = await prepareApplication(db, { ...base, coursesA: [{ code: ' EE2010 ', name: ' 電路學', time: 'M3M4 ', teacher: '林教授' }] });
    expect(a.coursesA).toEqual([{ ...A1, nameEn: '', source: 'manual', barcode: null }]);
  });
  it('學號非 9 碼數字', async () => {
    for (const studentId of ['11300000', '1130000011', '11300000A', '']) {
      await expect(prepareApplication(db, { ...base, studentId })).rejects.toThrow('學號必須為 9 碼數字');
    }
  });
  it('姓名或科系空白', async () => {
    await expect(prepareApplication(db, { ...base, studentName: '  ' })).rejects.toThrow('姓名、科系皆必填');
    await expect(prepareApplication(db, { ...base, department: '' })).rejects.toThrow('姓名、科系皆必填');
  });
  it('姓名或科系過長', async () => {
    await expect(prepareApplication(db, { ...base, studentName: '王'.repeat(51) })).rejects.toThrow('姓名、科系最多 50 字');
  });
  it('學部別只接受四個選項', async () => {
    for (const degree of ['大學部', '碩士班', '博士班', '在職專班']) {
      expect((await prepareApplication(db, { ...base, degree })).degree).toBe(degree);
    }
    await expect(prepareApplication(db, { ...base, degree: '研究所' })).rejects.toThrow('請選擇學部別');
    await expect(prepareApplication(db, { ...base, degree: '' })).rejects.toThrow('請選擇學部別');
  });
  it('B 停用或不存在', async () => {
    await setCourseActive(db, B1, false);
    await expect(prepareApplication(db, base)).rejects.toThrow('課程不存在或已停用');
    await expect(prepareApplication(db, { ...base, courseBCode: '11510XXXX999999' })).rejects.toThrow('課程不存在或已停用');
  });
  it('A 課程 0 門', async () => {
    await expect(prepareApplication(db, { ...base, coursesA: [] })).rejects.toThrow('一般課程至少一門，且每門四欄皆必填');
  });
  it('A 課程欄位空白', async () => {
    await expect(prepareApplication(db, { ...base, coursesA: [{ ...A1, time: '  ' }] })).rejects.toThrow('一般課程至少一門，且每門四欄皆必填');
  });
  it('A 課程 6 門', async () => {
    await expect(prepareApplication(db, { ...base, coursesA: [A1, A1, A1, A1, A1, A1] })).rejects.toThrow('一般課程最多五門');
  });
  it('A 課程欄位超過 100 字', async () => {
    await expect(prepareApplication(db, { ...base, coursesA: [{ ...A1, name: 'A'.repeat(101) }] })).rejects.toThrow('一般課程欄位最多 100 字');
  });
  it('科號含空格：barcode 27 碼且保留空格', async () => {
    const BS = '11510CS  110400';
    await createCourse(db, { code: BS, name: '關鍵科技', teacher: '磨課師', time: 'Mn' });
    const a = await prepareApplication(db, { ...base, courseBCode: BS });
    expect(a.barcode).toBe(`${SID}-${BS}-B`);
    expect(a.barcode.length).toBe(27);
  });
});

describe('一般課程 A 從名單選取', () => {
  const LIST = '科號\t中文課名\t英文課名\t上課時間\t教師\n11520EE  201001\t電路學\tCircuits\tM3M4R3\t王大明\n11520CS  342301\t作業系統\tOperating Systems\tT5T6R5\t李小華\n11520MATH102002\t微積分二\tCalculus II\t\t';
  beforeEach(async () => { await replaceRegularCourses(db, parseRegularImport(LIST)); });

  it('A 條碼格式為 學號-科號-A，共 27 碼', () => {
    expect(makeCourseABarcode(SID, '11520EE  201001')).toBe('113000001-11520EE  201001-A');
    expect(makeCourseABarcode(SID, '11520EE  201001')).toHaveLength(27);
  });

  it('只送科號，課名、時間、教師以名單為準，每門各一個條碼', async () => {
    const a = await prepareApplication(db, { ...base, coursesA: [
      { source: 'list', code: '11520CS  342301', name: '亂打的', time: '', teacher: '' },
      { source: 'list', code: '11520EE  201001', name: '', time: '', teacher: '' },
    ] });
    expect(a.coursesA).toEqual([
      { source: 'list', code: '11520CS  342301', name: '作業系統', nameEn: 'Operating Systems', time: 'T5T6R5', teacher: '李小華', barcode: `${SID}-11520CS  342301-A` },
      { source: 'list', code: '11520EE  201001', name: '電路學', nameEn: 'Circuits', time: 'M3M4R3', teacher: '王大明', barcode: `${SID}-11520EE  201001-A` },
    ]);
  });

  it('名單裡時間、教師空白的課也可以選', async () => {
    const a = await prepareApplication(db, { ...base, coursesA: [{ source: 'list', code: '11520MATH102002', name: '', time: '', teacher: '' }] });
    expect(a.coursesA[0]).toMatchObject({ name: '微積分二', time: '', teacher: '', barcode: `${SID}-11520MATH102002-A` });
  });

  it('名單選取與自行填寫可以混用；自行填寫的沒有條碼', async () => {
    const a = await prepareApplication(db, { ...base, coursesA: [{ source: 'list', code: '11520EE  201001', name: '', time: '', teacher: '' }, A2] });
    expect(a.coursesA.map(c => c.barcode)).toEqual([`${SID}-11520EE  201001-A`, null]);
  });

  it('名單裡沒有的科號（例如名單剛重新匯入）', async () => {
    await expect(prepareApplication(db, { ...base, coursesA: [{ source: 'list', code: '11520XX  999999', name: '', time: '', teacher: '' }] }))
      .rejects.toThrow('一般課程清單裡找不到選取的課程');
  });

  it('同一門課選兩次', async () => {
    const c = { source: 'list' as const, code: '11520EE  201001', name: '', time: '', teacher: '' };
    await expect(prepareApplication(db, { ...base, coursesA: [c, c] })).rejects.toThrow('同一門一般課程選了兩次');
  });
});
