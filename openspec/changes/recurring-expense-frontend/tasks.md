# Tasks

## 1. Recurring API integration

- [ ] 1.1 Add typed frontend contracts and API functions for recurring rules, estimates, projections, processing, and transaction actualization; verify TypeScript compilation succeeds.
- [ ] 1.2 Extend transaction presentation data with recurrence and estimated status from API responses; verify lint and production build succeed.

## 2. Recurring rule management

- [ ] 2.1 Add the recurring expenses route and navigation entry with active/inactive rule listing, rule creation, editing, and deactivation; verify the page handles loading, empty, and API error states and the production build succeeds.
- [ ] 2.2 Add effective-cycle estimate updates and refresh affected rule and forecast data after save; verify an estimate change is reflected from its selected cycle without changing earlier displayed cycles.

## 3. Forecast integration

- [ ] 3.1 Add a labeled forecast view to the dashboard for the current and upcoming six-month horizon while keeping forecast amounts separate from recorded transaction totals; verify linked transactions are not counted twice.
- [ ] 3.2 Add upcoming virtual occurrences to the payable view as a distinct forecast section, with a selected-cycle materialization action only for due occurrences; verify future occurrences cannot be materialized from the UI and existing linked transactions are not duplicated.
- [ ] 3.3 Add an estimated indicator and real-amount actualization action for persisted estimated payables; verify success refreshes transactions and forecasts and failures remain visible.

## 4. Integration verification

- [ ] 4.1 Run the frontend lint and production build, then exercise rule creation, estimate updates, dashboard/payable forecasts, due-cycle materialization, and actualization against the backend; verify forecast values remain separate from recorded totals and API errors are visible.
