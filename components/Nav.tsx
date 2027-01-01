'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { logoutAction } from '@/app/login/actions';
import { setLocaleAction } from '@/app/locale-actions';
import { MenuIcon, XIcon } from '@/components/icons';
import { dict, Locale } from '@/lib/i18n';

const RING = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40';
const LINK = `inline-flex min-h-11 items-center whitespace-nowrap px-3 text-[15px] transition-colors duration-150 hover:text-primary ${RING}`;

// 寬度不足（lg 以下）只留一行：系統名稱＋語言切換；管理員另有選單按鈕，連結與登出收進展開面板。
// 學生只有「學生申請」一個連結，手機上省略（點系統名稱回首頁就有「開始填寫」，列印頁也有「回申請頁」）。
// /apply 是發給學生的網址：即使管理員已登入，該頁也只顯示學生版導覽（不露出管理頁連結與登出）。
export function isStudentPage(pathname: string): boolean {
  return pathname === '/apply' || pathname.startsWith('/apply/');
}

export default function Nav({ isAdmin: loggedIn, locale }: { isAdmin: boolean; locale: Locale }) {
  const pathname = usePathname();
  const isAdmin = loggedIn && !isStudentPage(pathname);
  const [pending, startTransition] = useTransition();
  const [menuOpen, setMenuOpen] = useState(false);
  const t = dict(locale).site;

  // 換頁後收起選單
  useEffect(() => { setMenuOpen(false); }, [pathname]);

  // 管理頁只給已登入的管理員看；學生的管理員入口在頁尾（SiteFooter）
  const links = [
    { href: '/apply', label: t.navApply },
    ...(isAdmin ? [
      { href: '/admin/courses', label: t.navCourses },
      { href: '/admin/regular-courses', label: t.navRegular },
      { href: '/admin/settings', label: t.navSettings },
      { href: '/admin/syllabus', label: t.navSyllabus },
    ] : []),
  ];
  const isActive = (href: string) => pathname.startsWith(href);

  const langButton = (
    <button type="button" lang={locale === 'zh' ? 'en' : 'zh-Hant'} aria-label={t.switchLabel} disabled={pending}
      onClick={() => startTransition(() => setLocaleAction(locale === 'zh' ? 'en' : 'zh'))}
      className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-full border border-border px-3.5 text-sm font-bold text-primary
        transition-colors duration-150 hover:border-primary hover:bg-background disabled:opacity-60 ${RING}`}>
      <span className="lg:hidden">{t.switchShort}</span>
      <span className="hidden lg:inline">{t.switchTo}</span>
    </button>
  );
  const logout = <button type="submit" className={`min-h-11 cursor-pointer whitespace-nowrap rounded-[var(--radius-control)] px-3 text-[15px] hover:text-primary ${RING}`}>{t.logout}</button>;

  return (
    <header className="no-print border-b border-border bg-surface" onKeyDown={e => { if (e.key === 'Escape') setMenuOpen(false); }}>
      <div className="mx-auto flex min-h-[60px] max-w-[1160px] items-center justify-between gap-2 px-4 py-2 sm:px-5">
        <Link href="/" className={`inline-flex min-h-11 min-w-0 items-center text-base font-bold text-primary hover:text-primary-hover hover:underline sm:text-[17px] ${RING}`}>{t.brand}</Link>
        <div className="flex shrink-0 items-center gap-2">
          <nav aria-label={t.navLabel} className="hidden lg:flex lg:items-center">
            {links.map(l => (
              <Link key={l.href} href={l.href} aria-current={isActive(l.href) ? 'page' : undefined}
                className={`${LINK} ${isActive(l.href) ? 'font-bold text-primary shadow-[inset_0_-3px_0_var(--color-primary)]' : ''}`}>
                {l.label}
              </Link>
            ))}
          </nav>
          {langButton}
          {isAdmin && <form action={logoutAction} className="hidden lg:block">{logout}</form>}
          {isAdmin && (
            <button type="button" aria-label={menuOpen ? t.menuClose : t.menuOpen} aria-expanded={menuOpen} aria-controls="mobile-menu"
              onClick={() => setMenuOpen(o => !o)}
              className={`inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-border text-primary transition-colors duration-150 hover:border-primary hover:bg-background lg:hidden ${RING}`}>
              {menuOpen ? <XIcon className="size-5" /> : <MenuIcon className="size-5" />}
            </button>
          )}
        </div>
      </div>

      {isAdmin && menuOpen && (
        <div id="mobile-menu" className="border-t border-border lg:hidden">
          <nav aria-label={t.navLabel} className="mx-auto flex max-w-[1160px] flex-col px-1 py-2 sm:px-2">
            {links.map(l => (
              <Link key={l.href} href={l.href} aria-current={isActive(l.href) ? 'page' : undefined}
                className={`${LINK} ${isActive(l.href) ? 'rounded-[var(--radius-control)] bg-tint font-bold text-primary' : ''}`}>
                {l.label}
              </Link>
            ))}
            <form action={logoutAction} className="mt-1 border-t border-border pt-1">{logout}</form>
          </nav>
        </div>
      )}
    </header>
  );
}
