# Gestão Financeira - Frontend

Sistema de gestão financeira construído com Next.js 16, TypeScript e Tailwind CSS 4, conectado ao backend em `http://localhost:8000/api`.

## Stack Tecnológica

- **Next.js 16.3.5** - Framework React com App Router
- **TypeScript** - Tipagem estática
- **Tailwind CSS 4.3.3** - Estilização
- **React Query (@tanstack/react-query)** - Gerenciamento de estado e cache
- **Lucide React** - Ícones
- **Recharts** - Gráficos
- **Class Variance Authority** - Variants de componentes UI

## Estrutura do Projeto

```
src/
├── app/                    # App Router do Next.js
│   ├── layout.tsx         # Layout raiz com QueryProvider
│   ├── page.tsx           # Página inicial com dashboard
│   └── globals.css        # Estilos globais
├── components/
│   ├── ui/                # Componentes UI reutilizáveis
│   │   └── button.tsx     # Botão com variants
│   └── providers/         # Providers do React
│       └── query-provider.tsx # React Query Provider
├── lib/
│   ├── api.ts             # Cliente API para backend
│   └── utils.ts           # Utilitários (formatCurrency, formatDate)
└── types/
    ├── transaction.ts     # Tipos de transação
    ├── shared.ts          # Tipos compartilhados
    └── index.ts           # Re-exportações
```

## Configuração

### Backend

O backend está configurado para rodar em `http://localhost:8000/api`.

### Dependências

Todas as dependências estão instaladas no `package.json`.

## Scripts Disponíveis

- `npm run dev` - Inicia o servidor de desenvolvimento (http://localhost:3000)
- `npm run build` - Cria uma build de produção
- `npm run start` - Inicia o servidor de produção
- `npm run lint` - Executa o ESLint

## Funcionalidades Atuais

### Dashboard Financeiro

- **Período**: Escolha 1, 3, 6, 9 ou 12 meses completos, incluindo o mês atual, ou aplique datas inicial e final personalizadas (inclusive). O filtro afeta o resumo, o fluxo financeiro, as categorias e as transações recentes; os atalhos de contas e a previsão dos próximos seis meses permanecem independentes.
- **Resumo das transações**: Saldo atual, receitas totais e despesas totais
- **Tabela de transações**: Lista com descrição, categoria, data, valor e status
- **Status visuais**: Ícones coloridos para status (pago, pendente, atrasado)
- **Indicadores de tipo**: Receitas em verde, despesas em vermelho

### Previsão financeira

- Acesse **Previsão financeira** para visualizar entradas, saídas e saldo (entradas menos saídas), diários ou acumulados, no mês atual, nos próximos 3, 6, 9 ou 12 meses (incluindo o mês atual), ou em um intervalo personalizado inclusivo de até 118 meses.
- Clique em uma legenda para isolar sua linha e selecione outras para compará-las; desmarque todas para voltar a mostrar as três.
- Transações concluídas usam a data de liquidação, pendentes usam o vencimento e, na ausência destes, usa-se a data da transação. Transações falhas e estornadas são excluídas.
- Faturas abertas contribuem com o saldo pendente no vencimento; seus lançamentos não são somados novamente. Faturas pagas são representadas pelo pagamento registrado. Transferências entre contas não alteram o fluxo.
- Recorrências não materializadas são estimativas, sem duplicar as já registradas. Para recorrências de cartão ainda não registradas, o vencimento é estimado usando a configuração atual do cartão e a data de vencimento da fatura existente com o mesmo fechamento; ciclos históricos alterados podem resultar em outra fatura.
- O resultado é a diferença entre entradas e saídas do período, sem saldo inicial.

### Contas

- **A pagar e a receber**: Exibem transações pendentes e previsões recorrentes, da menor data para a maior.
- **Pagas e recebidas**: Exibem somente transações concluídas, sem previsões ou estimativas, da maior data para a menor.
- Transações e previsões vinculadas a cartões de crédito, inclusive inativos, não aparecem nessas listagens nem nos totais dos atalhos de contas.
- **Transferências**: No dashboard, use “Nova transferência” para movimentar valores entre contas ativas distintas, inclusive cartões. São registradas uma saída e uma entrada vinculadas, incluídas nos indicadores; elas não podem ser alteradas individualmente.

### Cartões de crédito

- Consulte compras e faturas separadas pelo cartão selecionado na transação, incluindo o histórico de cartões inativos.
- As faturas são ordenadas pela data de fechamento, da mais antiga para a mais recente.
- Compras no dia do fechamento entram na fatura seguinte; o vencimento é o primeiro dia de vencimento após o fechamento. Meses sem o dia configurado usam o último dia do mês.
- Estornos reduzem a fatura e estimativas precisam receber um valor real antes do pagamento.
- O pagamento transfere o saldo pendente positivo de uma conta bancária ativa para o cartão e marca as compras pendentes como concluídas. Ao reabrir, a transferência é excluída e apenas as compras quitadas por esse pagamento voltam a ficar pendentes.
- As datas das faturas existentes são inicializadas com a configuração atual do cartão e preservadas em alterações posteriores. Essas faturas começam em aberto, preservando pagamentos individuais já registrados.

Para habilitar as faturas, faça backup do banco, interrompa as escritas e execute `uv run alembic upgrade head` no diretório do backend. Depois, reinicie a API.

### Cadastros

- **Contas**: Criação e edição de contas bancárias, carteiras e cartões; contas podem ser desativadas sem perder o histórico de transações.
- **Categorias**: Criação, edição e exclusão de categorias personalizadas; categorias padrão do sistema são protegidas.
- **Clientes e fornecedores**: Cadastro, edição e exclusão; receitas selecionam clientes e despesas selecionam fornecedores em `merchantOrSource`.

### Recursos Técnicos

- **React Query**: Cache automático e atualização automática
- **Tipagem TypeScript**: Tipagem completa de todas as entidades
- **Responsividade**: Design adaptável a diferentes tamanhos de tela
- **Loading states**: Indicadores de carregamento
- **Error handling**: Tratamento de erros de API

## Configuração do Tailwind

O projeto usa Tailwind CSS 4 com as configurações padrão. Os estilos globais estão em `src/app/globals.css`.

## Próximos Passos

- Adicionar filtros e busca de transações
- Criar página de detalhes de transação
- Implementar CRUD de transações (Create, Read, Update, Delete)
- Adicionar gráficos de evolução financeira
- Implementar paginação no backend
- Adicionar autenticação e autorização
- Melhorar UX com modais e formulários

## Documentação da API

A documentação da API está disponível em [docs/openapi.json](docs/openapi.json), gerado pelo FastAPI.

## Notas Importantes

- O frontend é uma Single Page Application (SPA) que se comunica com o backend via REST API
- Os tipos TypeScript são compartilhados entre frontend e backend
- O cache do React Query é configurado com `staleTime: 5 minutos`
- O backend deve estar rodando em `http://localhost:8000` para o frontend funcionar corretamente
