import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Course } from '@/lib/db/schema';

vi.mock('@/app/admin/courses/actions', () => ({
  deleteSelectedCourses: vi.fn(), toggleCourse: vi.fn(), addCourse: vi.fn(), previewImport: vi.fn(), confirmImport: vi.fn(),
}));

const { default: CourseARows } = await import('@/app/apply/CourseARows');
const { default: CoursesTable } = await import('@/app/admin/courses/CoursesTable');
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

  it('已選的列只送科號，畫面顯示課名、時間、教師與「重選」', () => {
    const html = renderToStaticMarkup(<CourseARows rows={[row(1, '11520EE  201001')]} max={5} onChange={() => {}} locale="zh" options={options} />);
    expect(html).toContain('<input type="hidden" name="courseA[0][code]" value="11520EE  201001"/>');
    for (const v of ['電路學', 'M3M4', '王大明', '重選']) expect(html).toContain(v);
    expect(html).not.toContain('role="combobox"');
  });

  it('名單尚未匯入時顯示提示，不能選課', () => {
    const html = renderToStaticMarkup(<CourseARows rows={[row(1)]} max={5} onChange={() => {}} locale="zh" options={[]} />);
    expect(html).toContain('尚未匯入本學期一般課程名單');
    expect(html).not.toContain('role="combobox"');
  });
});

describe('courseAMissing', () => {
  it('算還沒選的門數', async () => {
    const { courseAMissing } = await import('@/app/apply/CourseARows');
    expect(courseAMissing([row(1), row(2, '11520EE  201001'), row(3)])).toBe(2);
  });
});
