import Card from '@/components/Card';
import PageTitle from '@/components/PageTitle';
import { getDb } from '@/lib/db/client';
import { getFormSettings } from '@/lib/form-settings';
import { getLocale } from '@/lib/locale';
import { dict } from '@/lib/i18n';
import SettingsForm from './SettingsForm';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const locale = await getLocale();
  const t = dict(locale).settings;
  const initial = await getFormSettings(await getDb());
  return (
    <>
      <PageTitle title={t.title} intro={t.intro} className="mb-6" />
      <Card><SettingsForm initial={initial} locale={locale} /></Card>
    </>
  );
}
