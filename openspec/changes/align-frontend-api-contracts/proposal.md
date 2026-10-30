# Proposal

## Why

O frontend mantém tipos e documentação de integração que não cobrem integralmente os contratos expostos pelo FastAPI, dificultando acompanhar mudanças e podendo ocultar falhas de integração. Usar o OpenAPI gerado pelo backend como referência permitirá alinhar a integração existente de transações e categorias com os modelos reais.

## What Changes

- Adicionar em `docs/` uma cópia versionada do OpenAPI gerado pelo FastAPI para servir de referência dos contratos.
- Alinhar os tipos e a integração existentes de transações e categorias com os schemas e comportamentos descritos nesse contrato.
- Manter explícitos os limites da integração atual; novas operações de contas e operações de escrita não fazem parte desta mudança.

## Capabilities

### New Capabilities
- `frontend-api-integration`: Contratos e comportamento de integração do frontend com a API financeira.

### Modified Capabilities
- Nenhuma.

## Impact

- Documentação em `docs/`.
- Tipos de API e cliente de integração em `src/types/` e `src/lib/api.ts`.
- Backend FastAPI como fonte do OpenAPI; nenhuma alteração no backend ou em seus endpoints.
