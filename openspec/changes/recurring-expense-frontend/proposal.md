# Proposal

## Why

Recurring transaction rules and forecasts are available through the backend but cannot yet be accessed from the frontend. Users need a dedicated place to manage income and expense rules and to see upcoming estimates alongside their financial overview and payable and receivable accounts.

## What Changes

- Add a dedicated frontend area to list, create, edit, update estimates for, and deactivate recurring income and expense rules.
- Display monthly projections in the dashboard and payable and receivable accounts, distinguishing virtual forecasts and estimated occurrences from actual transactions.
- Allow users to materialize due recurring cycles explicitly and actualize generated estimates with the real amount.
- Integrate the frontend with the recurring-rule, estimate, projection, processing, and transaction-actualization API operations.

## Capabilities

### New Capabilities

- `recurring-expenses`: Frontend management of recurring expense rules and clear presentation of their projections alongside existing payable and dashboard information.

### Modified Capabilities

## Impact

- Next.js frontend navigation, recurring expense screens, dashboard, and payable account views.
- Frontend API types and client functions for recurring-rule operations and transaction actualization.
- Existing backend recurring transaction and finance APIs; no backend behavior changes are included.
