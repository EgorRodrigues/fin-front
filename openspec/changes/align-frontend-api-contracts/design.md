# Design

## Context

See `proposal.md` for motivation and `specs/frontend-api-integration/spec.md` for required behavior. The frontend currently has a generic fetch helper and a transaction adapter in `src/lib/api.ts`; its API types live beside the presentation `Transaction` type. The backend defines the actual routes and Pydantic response models in its FastAPI application. The frontend currently requests up to 100 transaction records per page and treats category failures as an empty list.

## Goals / Non-Goals

**Goals:**
- Keep a generated OpenAPI snapshot in the frontend as a readable, reviewable contract reference.
- Keep wire-format types and mapping logic consistent with the FastAPI transaction and category schemas.
- Preserve the current presentation model consumed by the dashboard and transaction views.

**Non-Goals:**
- Add account screens, transaction/category write operations, or new API endpoints.
- Change backend behavior or introduce a client-generation dependency.
- Redesign transaction status or overdue business rules.

## Decisions

1. **Store the generated contract as JSON in `docs/openapi.json`.** Generate it from the FastAPI application or its served OpenAPI document, rather than translating the backend's separately maintained YAML descriptions. This keeps the snapshot tied to the schemas FastAPI actually exposes and avoids adding a generator dependency. Confirm the runtime URL prefix while capturing it: the backend sets `root_path="/api"`, while OpenAPI paths and the frontend's configured base URL are separate concerns.
2. **Keep API wire types distinct from the existing view model.** Model the camelCase response fields, nullable fields, enums, and page envelope used by the frontend, then map those values into `Transaction`. This preserves UI-facing types while making backend contract changes visible to TypeScript.
3. **Keep pagination bounded by the backend contract.** Continue collecting all pages using the response's `totalPages`, with a requested page size no greater than the backend maximum of 100.
4. **Propagate category request failures.** Remove the success-shaped empty-list fallback so React Query can route the failure to the existing error UI. Keep the existing payment-type label fallback only for transactions without a matching category, not for a failed category request.

## Risks / Trade-offs

- [The OpenAPI snapshot can drift from backend code] -> Regenerate it from the FastAPI application when backend contracts change and review the snapshot with the integration changes.
- [The local or deployed API prefix may not match the OpenAPI paths] -> Verify the backend's served path and configured frontend base URL together before changing the base URL or snapshot.
- [Surfacing category errors can make the transaction view fail where it previously displayed fallback labels] -> Reuse the existing query error state so users can see and retry the failed integration.

## Migration Plan

No backend or database migration is needed. Add the generated snapshot and update frontend API types and mapping together. Roll back by reverting those frontend documentation and integration changes as one unit.
