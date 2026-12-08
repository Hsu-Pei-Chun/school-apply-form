import type { Locale } from './i18n';

// 使用者看得到的錯誤訊息。lib 丟出 AppError（帶 key），由 action／畫面依目前語系轉成文字；
// Error.message 固定為中文，方便記錄與測試。
type Params = { n?: number; fields?: string[] };

const FIELD_LABELS: Record<Locale, Record<string, string>> = {
  zh: { code: '科號', name: '中文課名', nameEn: '英文課名', time: '上課時間', teacher: '教師', note: '備註' },
  en: { code: 'Course No.', name: 'Chinese Title', nameEn: 'English Title', time: 'Class Time', teacher: 'Instructor', note: 'Note' },
};

const zh = {
  courseUnavailable: () => '課程不存在或已停用',
  studentIdFormat: () => '學號必須為 9 碼數字',
  applicantRequired: () => '姓名、科系皆必填',
  applicantTooLong: (p: Params) => `姓名、科系最多 ${p.n} 字`,
  degreeRequired: () => '請選擇學部別',
  courseARequired: () => '一般課程至少選一門',
  courseATooMany: () => '一般課程最多三門',
  courseCodeFormat: () => '科號必須為 15 碼（英數或空格）',
  timeRequired: () => '上課時間為必填',
  courseExists: () => '課程代碼已存在',
  courseFieldsRequired: () => '代碼、名稱、授課教師、上課時間皆必填',
  headerMissing: (p: Params) => `標題列缺少欄位：${(p.fields ?? []).map(f => FIELD_LABELS.zh[f]).join('、')}`,
  tooManyLines: (p: Params) => `一次最多匯入 ${p.n} 行`,
  importFieldsRequired: () => '課名、授課教師、上課時間皆必填',
  duplicateInBatch: () => '同批內科號重複',
  codeExistsSkip: () => '科號已存在',
  importHasErrors: () => '匯入內容有錯誤，請先修正',
  wrongPassword: () => '密碼錯誤',
  termsRequired: () => '同意事項至少一條',
  settingTooLong: (p: Params) => `每個欄位最多 ${p.n} 字`,
  regularNameRequired: () => '課名必填',
  regularFieldTooLong: () => '欄位過長（課名最多 200 字、教師最多 500 字、時間最多 100 字）',
  regularConflict: () => '同一科號出現不同的課名或上課時間',
  importEmpty: () => '沒有可匯入的課程',
  courseANotInList: () => '一般課程請從課程名單選取；名單裡找不到選取的課程，請重新選擇（名單可能剛更新）',
  courseADuplicate: () => '同一門一般課程選了兩次',
  unexpected: () => '系統暫時無法處理，請稍後再試一次；若持續發生，請聯絡課務組。',
};

export type MessageKey = keyof typeof zh;

const en: Record<MessageKey, (p: Params) => string> = {
  courseUnavailable: () => 'The course does not exist or has been disabled.',
  studentIdFormat: () => 'Student ID must be 9 digits.',
  applicantRequired: () => 'Name and department are required.',
  applicantTooLong: (p) => `Name and department must be at most ${p.n} characters.`,
  degreeRequired: () => 'Please select a program level.',
  courseARequired: () => 'Pick at least one regular course.',
  courseATooMany: () => 'At most three regular courses.',
  courseCodeFormat: () => 'Course No. must be 15 characters (letters, digits or spaces).',
  timeRequired: () => 'Class time is required.',
  courseExists: () => 'This course number already exists.',
  courseFieldsRequired: () => 'Course No., title, instructor and class time are required.',
  headerMissing: (p) => `Header row is missing: ${(p.fields ?? []).map(f => FIELD_LABELS.en[f]).join(', ')}`,
  tooManyLines: (p) => `At most ${p.n} lines per import.`,
  importFieldsRequired: () => 'Title, instructor and class time are required.',
  duplicateInBatch: () => 'Duplicate course number in this batch.',
  codeExistsSkip: () => 'Course number already exists.',
  importHasErrors: () => 'The import contains errors. Please fix them first.',
  wrongPassword: () => 'Incorrect password.',
  termsRequired: () => 'Enter at least one term.',
  settingTooLong: (p) => `Each field must be at most ${p.n} characters.`,
  regularNameRequired: () => 'Title is required.',
  regularFieldTooLong: () => 'A field is too long (title at most 200 characters, instructors 500, time 100).',
  regularConflict: () => 'The same course number has a different title or class time.',
  importEmpty: () => 'There are no courses to import.',
  courseANotInList: () => 'Regular courses must be picked from the course list, and a selected course is not in it. Please pick it again (the list may have just been updated).',
  courseADuplicate: () => 'The same regular course was selected twice.',
  unexpected: () => 'Something went wrong. Please try again later. If this keeps happening, contact the Curriculum Division.',
};

const MESSAGES: Record<Locale, Record<MessageKey, (p: Params) => string>> = { zh, en };

export function msg(locale: Locale, key: MessageKey, params: Params = {}): string {
  return MESSAGES[locale][key](params);
}

export class AppError extends Error {
  constructor(public readonly key: MessageKey, public readonly params: Params = {}) {
    super(msg('zh', key, params));
    this.name = 'AppError';
  }
}

/**
 * 把任意例外轉成給使用者看的文字：AppError 依語系翻譯；其他錯誤（資料庫、網路等）
 * 只在伺服器記錄原始內容，畫面顯示通用訊息，不外洩 SQL 或學生資料。
 */
export function errorText(locale: Locale, e: unknown): string {
  if (e instanceof AppError) return msg(locale, e.key, e.params);
  console.error('[unexpected error]', e);
  return msg(locale, 'unexpected');
}
