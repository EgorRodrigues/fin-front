'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Check,
  CreditCard,
  LayoutDashboard,
  Menu,
  Repeat2,
  Settings2,
  Shapes,
  TrendingUp,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { transactionViews, type TransactionViewKey } from '@/lib/transaction-views';

const primaryLinks = [
  { label: 'Visão geral', href: '/', icon: LayoutDashboard },
  { label: 'Previsão financeira', href: '/previsao', icon: TrendingUp },
  { label: 'Transações', href: '/#transactions', icon: ArrowLeftRight },
  { label: 'Recorrências', href: '/recorrencias', icon: Repeat2 },
  { label: 'Cartões de crédito', href: '/cartoes', icon: CreditCard },
  { label: 'Cadastros', href: '/cadastros', icon: Settings2 },
  { label: 'Catálogo de ícones', href: '/documentacao/icones', icon: Shapes },
] satisfies { label: string; href: string; icon: LucideIcon }[];

const accountLinks: { key: TransactionViewKey; icon: LucideIcon }[] = [
  { key: 'payables', icon: ArrowUpFromLine },
  { key: 'paid', icon: Check },
  { key: 'receivables', icon: ArrowDownToLine },
  { key: 'received', icon: Check },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const activeView = accountLinks
    .map(({ key }) => transactionViews[key])
    .find((view) => view.href === pathname);
  const pageTitle = activeView?.title ?? (
    pathname === '/'
      ? 'Visão geral'
      : pathname === '/previsao'
        ? 'Previsão financeira'
      : pathname === '/cadastros'
        ? 'Cadastros'
        : pathname === '/recorrencias'
          ? 'Recorrências'
        : pathname === '/cartoes'
          ? 'Cartões de crédito'
        : pathname === '/documentacao/icones'
          ? 'Catálogo de ícones'
          : 'Financy'
  );

  function closeMenu() {
    setMobileNavOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#f7f8f7] text-[#1b2722]">
      {mobileNavOpen && (
        <button
          className="fixed inset-0 z-40 bg-[#14201a]/35 lg:hidden"
          aria-label="Fechar menu"
          onClick={closeMenu}
        />
      )}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[250px] flex-col border-r border-[#e8ebe9] bg-white transition-transform duration-200 lg:translate-x-0 ${mobileNavOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-3 px-6 py-6">
          <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-[#287c68] text-white">
            <Wallet size={19} strokeWidth={2} />
          </span>
          <Link href="/" onClick={closeMenu} className="text-[18px] font-semibold text-[#1b2722]">
            financy<span className="text-[#287c68]">.</span>
          </Link>
          <button className="ml-auto grid h-8 w-8 place-items-center rounded-md text-[#87918c] hover:bg-[#f1f4f2] lg:hidden" onClick={closeMenu} aria-label="Fechar menu">
            <X size={18} />
          </button>
        </div>

        <nav className="px-4 pt-4" aria-label="Navegação principal">
          <p className="px-3 pb-3 text-[10px] font-semibold uppercase tracking-[0.13em] text-[#a2aaa6]">Principal</p>
          <div className="space-y-1">
            {primaryLinks.map(({ label, href, icon: Icon }) => {
              const active = href === '/'
                ? pathname === '/'
                : href.includes('#')
                  ? false
                  : pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={closeMenu}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] font-medium transition-colors ${active ? 'bg-[#eaf3ef] text-[#287c68]' : 'text-[#77817d] hover:bg-[#f4f6f5] hover:text-[#26342e]'}`}
                >
                  <Icon size={18} strokeWidth={1.8} />
                  {label}
                </Link>
              );
            })}
          </div>
        </nav>

        <nav className="px-4 pt-8" aria-label="Contas">
          <p className="px-3 pb-3 text-[10px] font-semibold uppercase tracking-[0.13em] text-[#a2aaa6]">Contas</p>
          <div className="space-y-1">
            {accountLinks.map(({ key, icon: Icon }) => {
              const view = transactionViews[key];
              const active = pathname === view.href;
              return (
                <Link
                  key={view.href}
                  href={view.href}
                  onClick={closeMenu}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] font-medium transition-colors ${active ? 'bg-[#eaf3ef] text-[#287c68]' : 'text-[#77817d] hover:bg-[#f4f6f5] hover:text-[#26342e]'}`}
                >
                  <Icon size={18} strokeWidth={1.8} />
                  {view.label}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="mt-auto px-5 pb-5">
          <div className="flex items-center gap-2 rounded-lg border border-[#e8ece9] bg-[#fafbfa] p-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#e9ede9] text-[10px] font-semibold text-[#45564c]">EG</span>
            <span className="min-w-0"><span className="block truncate text-xs font-semibold text-[#34423a]">Minha conta</span><span className="block text-[10px] text-[#8c9690]">Pessoal</span></span>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[250px]">
        <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-[#e8ebe9] bg-white/95 px-4 backdrop-blur-sm sm:px-7">
          <div className="flex items-center gap-3">
            <button className="grid h-9 w-9 place-items-center rounded-md text-[#64716a] hover:bg-[#f2f5f3] lg:hidden" onClick={() => setMobileNavOpen(true)} aria-label="Abrir menu">
              <Menu size={20} />
            </button>
            <span className="text-sm font-semibold text-[#34423a] sm:hidden">{pageTitle}</span>
            <span className="hidden text-xs text-[#8c9690] sm:inline">Finanças pessoais <span className="px-1.5">/</span><span className="font-medium text-[#34423a]">{pageTitle}</span></span>
          </div>
          <span className="hidden text-xs text-[#8c9690] sm:block">Seu resumo financeiro</span>
        </header>
        {children}
      </div>
    </div>
  );
}
