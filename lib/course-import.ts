import { inArray } from 'drizzle-orm';
import { Db } from './db/client';
import { courses } from './db/schema';
import { createCourse, COURSE_CODE_RE } from './courses';
import { AppError, MessageKey } from './messages';

export type ParsedRow = { line: number; code: string; name: string; nameEn: string; teacher: string; time: string; note: string; raw: string };
export type PlanRow = ParsedRow & ({ status: 'add' } | { status: 'skip'; reason: MessageKey } | { status: 'error'; reason: MessageKey });
export type ImportPlan = { rows: PlanRow[]; addCount: number; skipCount: number; errorCount: number };

export const MAX_IMPORT_LINES = 2000;

export type Field = 'code' | 'name' | 'nameEn' | 'time' | 'teacher' | 'note';
const HEADER_ALIASES: Record<Field, string[]> = {
  code: ['科號', '課號', 'C_KEY'], name: ['中文課名', '中文名稱', '課名', '課程名稱', '課程中文名稱', '科目中文名稱'],
  nameEn: ['英文課名', '英文名稱', '課程英文名稱', '科目英文名稱', 'C_NAME_EN'], time: ['上課時間', '時間'], teacher: ['教師', '授課教師', '任課教師'],
  note: ['備註'],
};
const REQUIRED: Field[] = ['code', 'name', 'time', 'teacher'];
const DEFAULT_ORDER: Field[] = ['code', 'name', 'nameEn', 'time', 'teacher', 'note'];

function splitCsv(line: string): string[] {
  const out: string[] = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out.map(s => s.trim());
}
function splitLine(line: string): string[] {
  return line.includes('\t') ? line.split('\t').map(s => s.trim()) : splitCsv(line);
}
function headerMap(cells: string[], required: Field[]): Partial<Record<Field, number>> | null {
  if (!cells.some(c => HEADER_ALIASES.code.includes(c))) return null;
  const map: Partial<Record<Field, number>> = {};
  cells.forEach((c, i) => {
    for (const f of Object.keys(HEADER_ALIASES) as Field[]) {
      if (map[f] === undefined && HEADER_ALIASES[f].some(a => c === a)) map[f] = i;
    }
  });
  const missing = required.filter(f => map[f] === undefined);
  if (missing.length) throw new AppError('headerMissing', { fields: missing });
  return map;
}

export type ParseOptions = { maxLines?: number; required?: Field[] };

export function parseCourseImport(text: string, { maxLines = MAX_IMPORT_LINES, required = REQUIRED }: ParseOptions = {}): ParsedRow[] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  if (lines.length > maxLines) throw new AppError('tooManyLines', { n: maxLines });
  const rows: ParsedRow[] = [];
  let map: Partial<Record<Field, number>> | null = null;
  let first = true;
  lines.forEach((raw, idx) => {
    if (!raw.trim()) return;
    const cells = splitLine(raw);
    if (first) {
      first = false;
      const m = headerMap(cells, required);
      if (m) { map = m; return; }
    }
    const get = (f: Field) => {
      const i = map ? map[f] : DEFAULT_ORDER.indexOf(f);
      return i === undefined || i < 0 ? '' : (cells[i] ?? '');
    };
    rows.push({ line: idx + 1, code: get('code'), name: get('name'), nameEn: get('nameEn'), teacher: get('teacher'), time: get('time'), note: get('note'), raw });
  });
  return rows;
}

export async function planCourseImport(db: Db, rows: ParsedRow[]): Promise<ImportPlan> {
  const codes = [...new Set(rows.map(r => r.code).filter(Boolean))];
  const existing = new Set<string>();
  // 分批查詢：遠端資料庫（Turso）單一查詢的參數數量有上限
  for (let i = 0; i < codes.length; i += 500) {
    const found = await db.select({ code: courses.code }).from(courses).where(inArray(courses.code, codes.slice(i, i + 500))).all();
    for (const r of found) existing.add(r.code);
  }
  const seen = new Set<string>();
  const out: PlanRow[] = rows.map(r => {
    if (!COURSE_CODE_RE.test(r.code)) return { ...r, status: 'error', reason: 'courseCodeFormat' };
    if (!r.name || !r.teacher || !r.time) return { ...r, status: 'error', reason: 'importFieldsRequired' };
    if (seen.has(r.code)) return { ...r, status: 'error', reason: 'duplicateInBatch' };
    seen.add(r.code);
    if (existing.has(r.code)) return { ...r, status: 'skip', reason: 'codeExistsSkip' };
    return { ...r, status: 'add' };
  });
  return {
    rows: out,
    addCount: out.filter(r => r.status === 'add').length,
    skipCount: out.filter(r => r.status === 'skip').length,
    errorCount: out.filter(r => r.status === 'error').length,
  };
}

export async function applyCourseImport(db: Db, plan: ImportPlan): Promise<number> {
  if (plan.errorCount > 0) throw new AppError('importHasErrors');
  return db.transaction(async (tx) => {
    let n = 0;
    for (const r of plan.rows) {
      if (r.status !== 'add') continue;
      await createCourse(tx, { code: r.code, name: r.name, nameEn: r.nameEn, teacher: r.teacher, time: r.time, note: r.note });
      n++;
    }
    return n;
  });
}
