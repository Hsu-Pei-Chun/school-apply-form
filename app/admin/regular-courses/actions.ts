'use server';

import { revalidatePath } from 'next/cache';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/admin-auth';
import { getLocale } from '@/lib/locale';
import { errorText } from '@/lib/messages';
import { parseRegularImport, planRegularImport, replaceRegularCourses, RegularImportPlan } from '@/lib/regular-courses';

export async function previewRegularImport(text: string): Promise<RegularImportPlan | { error: string }> {
  await requireAdmin();
  try {
    return planRegularImport(parseRegularImport(String(text ?? '')));
  } catch (e) {
    return { error: errorText(await getLocale(), e) };
  }
}

export async function confirmRegularImport(text: string): Promise<{ imported: number } | { error: string }> {
  await requireAdmin();
  try {
    const imported = await replaceRegularCourses(await getDb(), parseRegularImport(String(text ?? '')));
    revalidatePath('/admin/regular-courses');
    revalidatePath('/apply');
    return { imported };
  } catch (e) {
    return { error: errorText(await getLocale(), e) };
  }
}
