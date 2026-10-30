# Tasks

## 1. Capture the generated backend contract

- [x] 1.1 Generate the FastAPI OpenAPI document into `docs/openapi.json`; verify it parses as JSON and includes the backend's transaction, category, and account paths and schemas.
- [x] 1.2 Verify how the backend's `/api` root path maps to its served routes and the frontend API base URL; keep endpoint paths relative to that base and verify a representative request uses the correct resulting URL.
- [x] 1.3 Update the README API documentation reference to `docs/openapi.json`; verify the linked file exists.

## 2. Align existing transaction and category reads

- [x] 2.1 Align the API wire types with the generated transaction and category schemas while preserving the UI-facing `Transaction` type; verify TypeScript compilation succeeds.
- [x] 2.2 Align transaction pagination and response normalization with the backend fields and enums, and let category request errors reach the existing query error UI; verify lint and a production build succeed.

## 3. Verify the integrated contract

- [x] 3.1 Compare the frontend's transaction and category request/response assumptions with `docs/openapi.json`, and verify lint and production build pass with the final changes.
