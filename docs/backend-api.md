# Backend API Reference

O backend está rodando em `http://localhost:8000/api`

## Endpoints Disponíveis

### GET /transactions
Retorna a lista de transações com paginação.

**Resposta:**
```typescript
{
  transactions: Transaction[],
  total: number,
  page: number,
  limit: number,
  totalPages: number
}
```

### POST /transactions
Cria uma nova transação.

**Corpo da requisição:**
```typescript
{
  type: 'expense' | 'income',
  category: string,
  amount: number,
  description: string,
  date: string,
  dueDate?: string
}
```

### GET /transactions/:id
Retorna uma transação específica.

### PUT /transactions/:id
Substitui os dados de uma transação existente. O campo `status` é opcional; se omitido,
o status atual é preservado. Além dos dados da transação, pode receber
`status: 'PENDING' | 'COMPLETED' | 'REFUNDED' | 'FAILED'`.

### PATCH /transactions/:id
Atualiza apenas os campos enviados. Exemplo para efetivar uma transação:

```json
{
  "status": "COMPLETED",
  "clearingDate": "2026-10-24"
}
```

Regras de status:

- `PENDING`: remove automaticamente `clearingDate`.
- `COMPLETED`: exige `clearingDate`.
- `REFUNDED`: exige `clearingDate`.
- `FAILED`: remove automaticamente `clearingDate`.

Ao voltar de `COMPLETED` ou `REFUNDED` para `PENDING`/`FAILED`, a data de efetivação é removida.
`PUT` segue as mesmas regras de consistência.

### DELETE /transactions/:id
Remove uma transação.

## Tipos de Transação

- **income**: Receita
- **expense**: Despesa

## Status de Transação

- **pending**: Pendente
- **paid**: Pago
- **overdue**: Atrasado

## Currency

Todas as transações são em Reais (BRL).
