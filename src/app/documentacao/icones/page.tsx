import type { Metadata } from 'next';
import { categoryIconCatalog } from '@/lib/category-icons';
import { CategoryIcon } from '@/components/ui/category-icon';

export const metadata: Metadata = {
  title: 'Catálogo de ícones | Financy',
  description: 'Ícones disponíveis para identificar as categorias financeiras.',
};

export default function IconCatalogPage() {
  return (
    <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 sm:py-8">
      <div className="mb-7">
        <div className="mb-2 flex items-center gap-2 text-[11px] font-medium text-[#87918c]">
          <span>Início</span><span>/</span><span>Documentação</span><span>/</span>
          <span className="text-[#287c68]">Ícones</span>
        </div>
        <h1 className="text-[25px] font-semibold leading-tight text-[#1b2722]">Catálogo de ícones</h1>
        <p className="mt-1.5 max-w-2xl text-[13px] leading-6 text-[#7c8781]">
          Escolha um identificador abaixo e informe-o no campo “Identificador do ícone” ao criar ou editar uma conta
          ou categoria. A chave é exatamente o texto exibido em cada cartão.
        </p>
      </div>

      <div className="mb-6 rounded-lg border border-[#dce9e2] bg-[#f0f7f3] px-4 py-3 text-sm leading-6 text-[#52655a]">
        <strong className="font-semibold text-[#287c68]">Como usar:</strong>{' '}
        por exemplo, informe <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-[#34423a]">wallet</code>{' '}
        para exibir o ícone de carteira. Se o campo ficar vazio ou receber uma chave desconhecida, será exibido o ícone genérico.
      </div>

      <section aria-label="Ícones disponíveis" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {categoryIconCatalog.map(({ key, name, description }) => (
          <article key={key} className="flex items-start gap-4 rounded-lg border border-[#e6e9e7] bg-white p-4 shadow-[0_2px_8px_rgba(26,43,37,0.03)]">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[#eaf3ef] text-[#287c68]">
              <CategoryIcon iconKey={key} size={20} />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[#34423a]">{name}</h2>
              <p className="mt-1 text-xs leading-5 text-[#7c8781]">{description}</p>
              <code className="mt-2 inline-block rounded bg-[#f3f5f4] px-2 py-1 font-mono text-xs text-[#287c68]">{key}</code>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
