import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Course } from '@/lib/db/schema';

vi.mock('@/app/admin/courses/actions', () => ({
  deleteSelectedCourses: vi.fn(), toggleCourse: vi.fn(), addCourse: vi.fn(), previewImport: vi.fn(), confirmImport: vi.fn(),
}));

const { default: CourseARows } = await import('@/app/apply/CourseARows');
const { default: CoursesTable } = await import('@/app/admin/courses/CoursesTable');
vi.mock('@/app/admin/regular-courses/actions', () => ({ refreshNow: vi.fn() }));
const { default: RegularCoursesList } = await import('@/app/admin/regular-courses/RegularCoursesList');
const { default: CoursesPanels } = await import('@/app/admin/courses/CoursesPanels');

const row = (key: number, code = '') => ({ key, code, name: code ? '電路學' : '', time: code ? 'M3M4' : '', teacher: code ? '王大明' : '' });
const options = [{ code: '11520EE  201001', name: '電路學', nameEn: 'Circuits', teacher: '王大明', time: 'M3M4' }];

describe('CourseARows', () => {
  it('只有一門時不顯示刪除鈕', () => {
    const html = renderToStaticMarkup(<CourseARows rows={[row(1)]} max={5} onChange={() => {}} locale="zh" options={options} />);
    expect(html).not.toContain('刪除第 1 門');
  });

  it('多門時刪除鈕為灰色圖示按鈕（不再是紅框），保留 aria-label 與 44px 觸控區', () => {
    const html = renderToStaticMarkup(<CourseARows rows={[row(1), row(2)]} max={5} onChange={() => {}} locale="zh" options={options} />);
    const btn = html.match(/<button[^>]*aria-label="刪除第 2 門"[^>]*>/)?.[0];
    expect(btn).toBeDefined();
    expect(btn).toContain('size-11');
    expect(btn).toContain('text-muted-fg');
    expect(btn).not.toContain('border-danger');
  });

  it('未選的列是可搜尋的下拉選單（必填），沒有自行輸入的欄位', () => {
    const html = renderToStaticMarkup(<CourseARows rows={[row(1)]} max={5} onChange={() => {}} locale="zh" options={options} />);
    expect(html).toMatch(/<input[^>]*required=""[^>]*role="combobox"/);
    for (const f of ['code', 'name', 'time', 'teacher']) expect(html).not.toContain(`name="courseA[0][${f}]"`);
    expect(html).not.toContain('自行填寫');
    expect(html).toContain('共 1 門');
    expect(html).toContain('請洽課務組');
  });

  it('已選的列只送科號，畫面顯示課名、時間、教師與「更換」', () => {
    const html = renderToStaticMarkup(<CourseARows rows={[row(1, '11520EE  201001')]} max={5} onChange={() => {}} locale="zh" options={options} />);
    expect(html).toContain('<input type="hidden" name="courseA[0][code]" value="11520EE  201001"/>');
    for (const v of ['電路學', 'M3M4', '王大明', '更換']) expect(html).toContain(v);
    expect(html).not.toContain('role="combobox"');
  });

  it('沒有名單時顯示提示，不能選課', () => {
    const html = renderToStaticMarkup(<CourseARows rows={[row(1)]} max={5} onChange={() => {}} locale="zh" options={[]} />);
    expect(html).toContain('目前沒有本學期一般課程名單');
    expect(html).not.toContain('role="combobox"');
  });
});

describe('courseAMissing', () => {
  it('算還沒選的門數', async () => {
    const { courseAMissing } = await import('@/app/apply/CourseARows');
    expect(courseAMissing([row(1), row(2, '11520EE  201001'), row(3)])).toBe(2);
  });
});

describe('CourseARows（錯誤與上限）', () => {
  it('送出過還沒選時，搜尋框標成錯誤並附說明', () => {
    const html = renderToStaticMarkup(<CourseARows rows={[row(1)]} max={3} onChange={() => {}} locale="zh" options={options} showErrors />);
    expect(html).toMatch(/<input id="courseA-0-search"[^>]*aria-invalid="true"/);
    expect(html).toContain('請選擇一般課程 A');
  });
  it('選到上限就不再顯示「再加一門」', () => {
    const rows = [row(1), row(2), row(3)];
    expect(renderToStaticMarkup(<CourseARows rows={rows.slice(1)} max={3} onChange={() => {}} locale="zh" options={options} />)).toContain('再加一門');
    expect(renderToStaticMarkup(<CourseARows rows={rows} max={3} onChange={() => {}} locale="zh" options={options} />)).not.toContain('再加一門');
  });
});

describe('RegularCoursesList', () => {
  const many = Array.from({ length: 120 }, (_, i) => ({ ...options[0], code: `11520EE  ${200000 + i}`, time: i ? 'M3M4' : '' }));
  it('每頁 50 門，標出範圍與總數；沒有時間的課顯示「無固定時間」', () => {
    const html = renderToStaticMarkup(<RegularCoursesList locale="zh" rows={many} />);
    expect(html.match(/<tr/g)).toHaveLength(51);
    expect(html).toContain('第 1–50 門，共 120 門');
    expect(html).toContain('無固定時間');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>上一頁/);
  });
  it('一頁放得下就沒有翻頁鈕', () => {
    expect(renderToStaticMarkup(<RegularCoursesList locale="zh" rows={many.slice(0, 50)} />)).not.toContain('下一頁');
  });
});

describe('CoursesTable（手機）', () => {
  it('手機是一門一列、開關直接看得到，表格只在 md 以上顯示', () => {
    const c = { code: '11510AIA 200100', name: '統計學', nameEn: '', teacher: '王', time: 'M1', note: '', isActive: 1, createdAt: '2027-01-01T00:00:00Z' } as Course;
    const html = renderToStaticMarkup(<CoursesTable locale="zh" rows={[c]} />);
    const list = html.slice(html.indexOf('<ul class="md:hidden"'), html.indexOf('</ul>'));
    expect(list).toContain('role="switch"');
    expect(html).toContain('hidden overflow-x-auto md:block');
  });
});
