# Spec Delta

## Purpose

Allows users to manage monthly recurring income and expense rules in the frontend and see their forecast occurrences in context, while keeping virtual estimates distinct from persisted and actual transactions.

## ADDED Requirements

### Requirement: Recurring transaction rule management
The frontend SHALL allow users to view active and inactive monthly income and expense rules, create rules, edit rule details, and deactivate active rules.

#### Scenario: View recurring rules
- **WHEN** the user opens the recurring expenses area
- **THEN** the frontend displays the available rules and identifies which are active

#### Scenario: Create a recurring rule
- **WHEN** the user submits a rule with a nature, description, account, first cycle, due day, and positive estimated amount
- **THEN** the frontend creates the rule and refreshes the displayed rule and forecast data

#### Scenario: Choose compatible rule references
- **WHEN** the user selects the rule nature
- **THEN** the frontend offers only compatible categories and customer or supplier references

#### Scenario: Edit or deactivate a recurring rule
- **WHEN** the user saves rule detail changes or confirms deactivation
- **THEN** the frontend updates or deactivates the selected rule and refreshes affected data

#### Scenario: Surface rule operation failures
- **WHEN** a rule request fails
- **THEN** the frontend presents the API error and does not show the operation as successful

### Requirement: Current estimate management
The frontend SHALL allow users to update the current estimated amount for a recurring rule.

#### Scenario: Change the current estimate
- **WHEN** the user submits a positive estimated amount
- **THEN** the frontend updates the rule and refreshes its projections

#### Scenario: Preserve existing transactions when changing an estimate
- **WHEN** the user changes a rule's current estimated amount
- **THEN** the frontend preserves all already materialized transaction values and actual amounts

### Requirement: Forecast presentation in financial views
The frontend SHALL present recurring projections in the dashboard and in payable or receivable accounts according to their nature while visually distinguishing virtual forecasts from persisted transactions.

#### Scenario: Show upcoming forecasts on the dashboard
- **WHEN** recurring projections exist within the dashboard forecast horizon
- **THEN** the dashboard presents their monthly estimated amounts as forecast data distinct from recorded transaction totals

#### Scenario: Show forecasts with payable and receivable accounts
- **WHEN** recurring expense or income projections fall within the corresponding account forecast horizon
- **THEN** the payable or receivable view presents the matching forecasts and does not count a virtual occurrence as a persisted transaction

#### Scenario: Present virtual forecasts with persisted accounts
- **WHEN** a payable or receivable view contains both persisted transactions and virtual recurring forecasts
- **THEN** the frontend presents them in the same list, clearly labels virtual occurrences, and keeps forecast and persisted totals distinct

#### Scenario: Avoid duplicate presentation for a linked transaction
- **WHEN** a projected occurrence already has a linked transaction
- **THEN** the frontend presents that cycle once and uses the persisted transaction as its source of amount and status

#### Scenario: Handle forecast loading failures
- **WHEN** the forecast API request fails
- **THEN** the frontend displays an explicit forecast error and allows retry without reporting an empty successful forecast

### Requirement: Individual materialization and actualization
The frontend SHALL allow the user to explicitly materialize one selected recurring occurrence at a time and to record the real amount of a generated estimated transaction.

#### Scenario: Materialize one selected occurrence
- **WHEN** the user selects and confirms a virtual occurrence due within the next 30 days
- **THEN** the frontend creates only that rule's occurrence, identifies its description, due date, and estimated amount before confirmation, and refreshes forecasts and transactions

#### Scenario: Keep forecasts beyond 30 days virtual
- **WHEN** an occurrence's due date is more than 30 days in the future
- **THEN** the frontend leaves it as a projection and does not offer materialization yet

#### Scenario: Do not generate occurrences for inactive rules
- **WHEN** a virtual occurrence belongs to an inactive recurring rule
- **THEN** the frontend does not offer its materialization

#### Scenario: Record the real amount for an estimated transaction
- **WHEN** the user submits the real amount for a persisted estimated transaction
- **THEN** the frontend calls the actualization operation and refreshes the transaction and forecast data
