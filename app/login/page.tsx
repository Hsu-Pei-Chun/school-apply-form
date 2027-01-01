import { redirect } from 'next/navigation';
import Card from '@/components/Card';
import PageTitle from '@/components/PageTitle';
import { isAdmin, isAdminConfigured } from '@/lib/admin-auth';
import { safeNext } from '@/lib/admin-auth-core';
import { getLocale } from '@/lib/locale';
import { dict } from '@/lib/i18n';
import LoginForm from './LoginForm';

export const dynamic = 'force-dynamic';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await isAdmin()) redirect(next);
  const locale = await getLocale();
  const t = dict(locale).login;
  return (
    <>
      <PageTitle title={t.title} intro={t.intro} className="mb-6" />
      <Card>
        {isAdminConfigured()
          ? <LoginForm next={next} locale={locale} />
          : <p role="alert" className="text-sm text-danger">{t.notConfigured}</p>}
      </Card>
    </>
  );
}
