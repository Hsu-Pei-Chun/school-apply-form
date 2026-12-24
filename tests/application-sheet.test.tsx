import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ApplicationSheet from '@/app/apply/_sheet/ApplicationSheet';
import type { ApplicationSheet as Sheet } from '@/lib/applications';
import type { Locale } from '@/lib/i18n';

const sheet: Sheet = {
  studentId: '112000001', studentName: '王小明', department: '資工系', degree: '大學部',
  courseBCode: '11520AIA 500300', courseBName: '生成式AI', courseBNameEn: 'Generative AI', courseBTeacher: '李教授', courseBTime: 'W6W7W8', courseBNote: '教師免簽章',
  coursesA: [{ code: '11520BMES424400', name: '高分子導論', nameEn: 'Polymers', teacher: '陳教授', time: 'W7W8W9', barcode: '112000001-11520BMES424400-A' }],
  barcode: '112000001-11520AIA 500300-B', createdAt: '2026-12-24T00:00:00.000Z',
};

// 每個表格轉成「列 → 儲存格文字」
function tables(s: Sheet, locale: Locale): string[][][] {
  const html = renderToStaticMarkup(<ApplicationSheet sheet={s} barcodeSvg="" courseABarcodeSvgs={[]} terms={[]} submitNote="" locale={locale} />);
  return [...html.matchAll(/<table.*?<\/table>/g)].map(([t]) =>
    [...t.matchAll(/<tr>(.*?)<\/tr>/g)].map(r => [...r[1].matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)].map(c => c[1])));
}

describe('ApplicationSheet 表格排版（第一行欄位名、第二行資料）', () => {
  it('中文版', () => {
    expect(tables(sheet, 'zh')).toEqual([
      [['學號', '姓名', '科系', '學部別'], ['112000001', '王小明', '資工系', '大學部']],
      [['#', '科號', '課名', '任課教師', '上課時間'], ['A1', '11520BMES424400', '高分子導論', '陳教授', 'W7W8W9']],
      [['科號', '課程名稱', '授課教師', '上課時間'], ['11520AIA 500300', '生成式AI', '李教授', 'W6W7W8'], ['英文課名', 'Generative AI'], ['備註', '教師免簽章']],
    ]);
  });

  it('英文版順序與中文版相同', () => {
    const [applicant, a, b] = tables(sheet, 'en');
    expect(applicant[0]).toEqual(['Student ID', 'Name', 'Department', 'Program Level']);
    expect(a).toEqual([['#', 'Course No.', 'Course Title', 'Instructor', 'Class Time'], ['A1', '11520BMES424400', 'Polymers', '陳教授', 'W7W8W9']]);
    expect(b[0]).toEqual(['Course No.', 'Title (Chinese)', 'Instructor', 'Class Time']);
  });

  it('沒有英文課名與備註時不印空白行', () => {
    expect(tables({ ...sheet, courseBNameEn: '', courseBNote: '' }, 'zh')[2]).toHaveLength(2);
  });
});
