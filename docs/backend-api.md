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
  dueDate?: string,
  status?: 'pending' | 'paid' | 'overdue'
}
```

### GET /transactions/:id
Retorna uma transação específica.

### PUT /transactions/:id
Atualiza uma transação existente.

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
