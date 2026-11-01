# Design

## Context

See `proposal.md` for motivation and `specs/recurring-expenses/spec.md` for observable behavior. The frontend uses a shared `fetchAPI` client, React Query for server state, and separate dashboard and payable views. The backend exposes rule CRUD, effective-cycle estimate updates, date-bounded projections, explicit due-cycle processing, and transaction actualization. Existing dashboard totals and payable records are based on persisted transactions only.

## Goals / Non-Goals

**Goals:**
- Keep backend wire contracts typed separately from UI presentation models.
- Reuse existing account, category, and supplier options and the shared API error handling.
- Refresh rule, projection, and transaction queries after operations that affect them.
- Avoid counting or presenting a linked transaction and its projection twice.

**Non-Goals:**
- Add automatic/background materialization of recurring transactions.
- Include virtual forecast amounts in totals labeled as recorded income, expenses, balance, or payables.
- Add recurrence beyond monthly expense rules or change backend behavior.

## Decisions

1. **Add a dedicated `/recorrencias` screen.** Put rule listing and management in a distinct area linked from the main navigation. Keep creation/editing and estimate changes in focused forms or dialogs using the existing management-page and transaction-modal interaction patterns. This avoids overloading the regular transaction form, which represents individual persisted transactions.

2. **Model recurring API responses independently.** Add frontend wire types for rule, estimate, projection, and process payloads and functions that call the existing backend routes. Do not mix projections into the existing `Transaction` list response: a virtual occurrence has no transaction ID and cannot support ordinary transaction actions.

3. **Use React Query for rules and date-bounded projections.** Query keys include projection start and end dates. The dedicated screen requests its visible forecast horizon; the dashboard requests the current month through the next six months; the payable view requests its upcoming forecast horizon. Mutations invalidate recurring rules, relevant projection queries, and transactions when materialization or actualization changes persisted data.

4. **Present only virtual occurrences in a separate forecast section.** The projections endpoint may return a cycle backed by a linked transaction. Existing transaction lists already show persisted transactions, so the payable forecast section filters out projections with a transaction ID. Persisted estimated transactions remain in the regular list and receive an estimated indicator and an action to enter their real amount. This avoids duplicate rows while preserving a clear distinction between forecast and payable.

5. **Keep dashboard forecasts separate from recorded totals.** Continue deriving existing balance and recorded transaction cards from persisted transactions. Add forecast values as a separate monthly series/section, combining persisted amounts with only virtual recurring projections where appropriate; a linked projection is not added again. Use the existing six-month chart horizon as the reference for upcoming months, clearly labeling forecast values.

6. **Expose materialization as an explicit batch action.** The existing process endpoint accepts a date range and processes every matching cycle for all active rules; it cannot target one rule or occurrence. Provide a clearly labeled action for the currently selected date range, explain that all matching active rules are included, and cap the request's end date at today. Require confirmation before processing and refresh transactions and projections afterward. Do not present a per-occurrence generation action.

7. **Actualize estimated transactions before ordinary payment.** For persisted transactions marked estimated, provide an explicit real-amount action that calls the actualization endpoint. Refresh transactions and projections after success; do not silently treat an edited estimated value as actual.

## Risks / Trade-offs

- [Dashboard aggregates and transaction-backed projections can overlap] → Add only projections without a linked transaction to virtual forecast totals and test mixed virtual/materialized cycles.
- [Batch processing may materialize cycles for several rules] → State the selected date range and all-rules scope before confirmation; process only the explicitly selected range capped at today.
- [The backend may reject materialization for a cycle that is not yet due] → Cap the process request's end date at the current date and surface API errors.
- [Projection data can become stale after estimate or rule edits] → Invalidate rule and projection queries after every relevant mutation.
- [A rule API failure could otherwise look like an empty state] → Use explicit loading, error, retry, and empty states for recurring data.
- [Existing payable totals have established meaning] → Keep forecast sums separate and label both recorded and forecast values.

## Migration Plan

No database migration or backend deployment is required when the recurring API is available. Implement typed client operations first, then the management screen and forecast surfaces. Roll back by removing the frontend route, navigation entry, and API integration; persisted rules and transactions remain unchanged.
