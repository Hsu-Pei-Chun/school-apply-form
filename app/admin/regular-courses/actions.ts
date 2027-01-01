'use server';

import { revalidatePath } from 'next/cache';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/admin-auth';
import { refreshOnce, RefreshResult } from '@/lib/regular-courses';

export async function refreshNow(): Promise<RefreshResult> {
  await requireAdmin();
  const result = await refreshOnce(await getDb());
  revalidatePath('/admin/regular-courses');
  return result;
}
