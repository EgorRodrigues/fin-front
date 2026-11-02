# Design

## Context

See `proposal.md` for motivation and `specs/recurring-expenses/spec.md` for observable behavior. The frontend uses a shared `fetchAPI` client, React Query for server state, and separate dashboard and payable views. The backend exposes rule CRUD, current estimate updates, date-bounded projections, explicit due-cycle processing, and transaction actualization. Existing dashboard totals and payable records are based on persisted transactions only.

## Goals / Non-Goals

**Goals:**
- Keep backend wire contracts typed separately from UI presentation models.
- Reuse existing account, category, and business-partner options and the shared API error handling.
- Refresh rule, projection, and transaction queries after operations that affect them.
- Avoid counting or presenting a linked transaction and its projection twice.

**Non-Goals:**
- Add automatic/background materialization of recurring transactions.
- Include virtual forecast amounts in totals labeled as recorded income, expenses, balance, or payables.
- Add recurrence beyond monthly expense rules or change backend behavior.

## Decisions

1. **Add a dedicated `/recorrencias` screen.** Put rule listing and management in a distinct area linked from the main navigation. Keep creation/editing and estimate changes in focused forms or dialogs using the existing management-page and transaction-modal interaction patterns. This avoids overloading the regular transaction form, which represents individual persisted transactions.

2. **Model recurring API responses independently.** Add frontend wire types for rule nature and its current estimated amount, projections, and process payloads, plus functions that call the backend routes. Do not mix projections into the existing `Transaction` list response: a virtual occurrence has no transaction ID and cannot support ordinary transaction actions.

3. **Use React Query for rules and date-bounded projections.** Query keys include projection start and end dates. The dedicated screen requests its visible forecast horizon; the dashboard requests the current month through the next six months; payable and receivable views request their upcoming forecast horizon. Mutations invalidate recurring rules, relevant projection queries, and transactions when materialization or actualization changes persisted data.

4. **Present only virtual occurrences in a separate forecast section.** The projections endpoint may return a cycle backed by a linked transaction. Existing transaction lists already show persisted transactions, so payable and receivable forecast sections filter out projections with a transaction ID and only show matching nature. Persisted estimated transactions remain in the regular list and receive an estimated indicator and an action to enter their real amount. This avoids duplicate rows while preserving a clear distinction between forecast and recorded transaction.

5. **Keep dashboard forecasts separate from recorded totals.** Continue deriving existing balance and recorded transaction cards from persisted transactions. Add forecast values as a separate monthly series/section, combining persisted amounts with only virtual recurring projections where appropriate; a linked projection is not added again. Use the existing six-month chart horizon as the reference for upcoming months, clearly labeling forecast values.

6. **Expose materialization as an individual action on each eligible projection.** The batch process endpoint cannot target one rule or occurrence, so add an operation that accepts a rule and recurrence cycle. Show the action only for active rules with due dates from today through 30 days ahead, and confirm the selected description, due date, and estimated amount before creating it. The backend validates the rule, cycle, active state, and 30-day maximum; repeated requests return the same occurrence without duplicating it. Refresh transactions and projections afterward, and leave later cycles virtual. Keep the existing batch API available for compatibility, but do not expose batch generation in the account screens.

7. **Actualize estimated transactions before ordinary payment.** For persisted transactions marked estimated, provide an explicit real-amount action that calls the actualization endpoint. Refresh transactions and projections after success; do not silently treat an edited estimated value as actual.

## Risks / Trade-offs

- [Dashboard aggregates and transaction-backed projections can overlap] → Add only projections without a linked transaction to virtual forecast totals and test mixed virtual/materialized cycles.
- [A client may try to materialize an inactive rule, a different cycle, or a distant occurrence] → Validate the selected rule and cycle on the backend, limit the UI action to active occurrences due within 30 days, and make materialization idempotent.
- [A client may try to materialize beyond the intended horizon] → Enforce the 30-day maximum in the backend and surface API errors.
- [Projection data can become stale after current estimate or rule edits] → Invalidate rule and projection queries after every relevant mutation.
- [A rule API failure could otherwise look like an empty state] → Use explicit loading, error, retry, and empty states for recurring data.
- [Existing payable totals have established meaning] → Keep forecast sums separate and label both recorded and forecast values.

## Migration Plan

No database migration or backend deployment is required when the recurring API is available. Implement typed client operations first, then the management screen and forecast surfaces. Roll back by removing the frontend route, navigation entry, and API integration; persisted rules and transactions remain unchanged.
