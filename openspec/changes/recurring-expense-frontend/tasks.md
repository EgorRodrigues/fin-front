# Tasks

## 1. Recurring API integration

- [x] 1.1 Add typed frontend contracts and API functions for recurring rules, estimates, projections, processing, and transaction actualization; verify TypeScript compilation succeeds.
- [x] 1.2 Extend transaction presentation data with recurrence and estimated status from API responses; verify lint and production build succeed.

## 2. Recurring rule management

- [x] 2.1 Add the recurring expenses route and navigation entry with active/inactive rule listing, rule creation, editing, and deactivation; verify the page handles loading, empty, and API error states and the production build succeeds.
- [x] 2.2 Add current estimate updates and refresh affected rule and forecast data after save; verify the new amount appears in virtual projections while existing transactions remain unchanged.

## 3. Forecast integration

- [x] 3.1 Add a labeled forecast view to the dashboard for the current and upcoming six-month horizon while keeping forecast amounts separate from recorded transaction totals; verify linked transactions are not counted twice.
- [x] 3.2 Add upcoming virtual occurrences to payable and receivable lists alongside persisted accounts, scoped to the current view's nature, and individual confirmed materialization for one eligible active rule/cycle at a time; verify linked transactions are not duplicated, unrelated occurrences are untouched, and later cycles stay projected.
- [x] 3.3 Add an estimated indicator and real-amount actualization action for persisted estimated payables; verify success refreshes transactions and forecasts and failures remain visible.

## 4. Integration verification

- [x] 4.1 Run frontend lint and production build, smoke-test read endpoints, and verify rule creation, estimate updates, individual occurrence materialization, and actualization with isolated backend tests rather than writing to the persistent local database; verify forecast values remain separate from recorded totals and API errors are visible.

## 5. Income and expense support

- [x] 5.1 Add nature to recurring API types and the rule form, filter categories and business partners by the selected nature, and distinguish income from expenses in the rule list.
- [x] 5.2 Show virtual projections in both payable and receivable views, scope individual materialization to the selected occurrence, and include virtual recurring income and expenses separately in dashboard forecasts.
- [x] 5.3 Verify recurring income and expense creation, projections, and materialization with focused backend tests; run frontend lint, TypeScript, and production build.
