import { sqliteTable, text, integer, check } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const courses = sqliteTable(
  'courses',
  {
    code: text('code').primaryKey(),
    name: text('name').notNull(),
    nameEn: text('name_en').notNull().default(''),
    teacher: text('teacher').notNull(),
    time: text('time').notNull(),
    note: text('note').notNull().default(''),
    isActive: integer('is_active').notNull().default(1),
    createdAt: text('created_at').notNull(),
  },
  (t) => [check('courses_code_len', sql`length(${t.code}) = 15`)]
);

// 一般課程（Course A）名單：課務組匯入當學期全部開課資料，學生從清單搜尋選取 A 課程。
// 每次匯入都整批取代（先清空再寫入），不保留舊學期資料。
export const regularCourses = sqliteTable(
  'regular_courses',
  {
    code: text('code').primaryKey(),
    name: text('name').notNull(),
    nameEn: text('name_en').notNull().default(''),
    teacher: text('teacher').notNull().default(''),
    time: text('time').notNull().default(''),
    importedAt: text('imported_at').notNull(),
  },
  (t) => [check('regular_courses_code_len', sql`length(${t.code}) = 15`)]
);

export type RegularCourse = typeof regularCourses.$inferSelect;

// 申請表是一次性產出，不存資料庫（原本的 applications／application_courses_a 已在 0004 migration 移除）。

export type Course = typeof courses.$inferSelect;

// 可由管理員修改的申請表文字（同意事項、送交說明）；沒有資料列時使用 lib/form-settings.ts 的預設值。
export const formSettings = sqliteTable('form_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

// 課綱 PDF 文字索引：由 /admin/syllabus 讀取校方課綱總表網址，逐一下載 PDF 並擷取文字存起來，之後搜尋關鍵字不必再下載。
export const syllabi = sqliteTable('syllabi', {
  code: text('code').primaryKey(),
  name: text('name').notNull().default(''),
  nameEn: text('name_en').notNull().default(''),
  teacher: text('teacher').notNull().default(''),
  time: text('time').notNull().default(''),
  pdfUrl: text('pdf_url').notNull(),
  // 用來判斷 PDF 是否有更新（伺服器回傳的 ETag／Last-Modified），沒變就不重新下載
  etag: text('etag').notNull().default(''),
  lastModified: text('last_modified').notNull().default(''),
  pages: integer('pages').notNull().default(0),
  text: text('text').notNull().default(''),
  // 去掉所有空白並轉小寫的文字，搜尋用（PDF 擷取的中文常在詞中間斷行或插空白）
  compact: text('compact').notNull().default(''),
  error: text('error').notNull().default(''),
  indexedAt: text('indexed_at').notNull(),
});

export type Syllabus = typeof syllabi.$inferSelect;
