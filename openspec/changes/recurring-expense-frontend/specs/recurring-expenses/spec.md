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

### Requirement: Effective-cycle estimate management
The frontend SHALL allow users to add or replace an estimated amount effective from a selected monthly cycle.

#### Scenario: Change an estimate from a selected cycle
- **WHEN** the user submits a positive amount and an effective cycle
- **THEN** the frontend saves the estimate and refreshes projections from the affected cycle

#### Scenario: Preserve previous estimates when changing a future estimate
- **WHEN** the user changes an estimate for a later cycle
- **THEN** the frontend continues to show earlier cycles using their previously effective estimates

### Requirement: Forecast presentation in financial views
The frontend SHALL present recurring projections in the dashboard and in payable or receivable accounts according to their nature while visually distinguishing virtual forecasts from persisted transactions.

#### Scenario: Show upcoming forecasts on the dashboard
- **WHEN** recurring projections exist within the dashboard forecast horizon
- **THEN** the dashboard presents their monthly estimated amounts as forecast data distinct from recorded transaction totals

#### Scenario: Show forecasts with payable and receivable accounts
- **WHEN** recurring expense or income projections fall within the corresponding account forecast horizon
- **THEN** the payable or receivable view presents the matching forecasts and does not count a virtual occurrence as a persisted transaction

#### Scenario: Avoid duplicate presentation for a linked transaction
- **WHEN** a projected occurrence already has a linked transaction
- **THEN** the frontend presents that cycle once and uses the persisted transaction as its source of amount and status

#### Scenario: Handle forecast loading failures
- **WHEN** the forecast API request fails
- **THEN** the frontend displays an explicit forecast error and allows retry without reporting an empty successful forecast

### Requirement: Explicit materialization and actualization
The frontend SHALL expose an explicit batch action to materialize all active recurring cycles due today or within the next 30 days and to record the real amount of a generated estimated transaction.

#### Scenario: Select a materialization date range within 30 days
- **WHEN** the user chooses a start and end date for batch generation
- **THEN** the frontend allows dates from today through 30 days ahead, defaults to that full range, and prevents selecting a reversed or out-of-range interval

#### Scenario: Materialize forecasts in the selected range
- **WHEN** the user confirms batch generation for the selected date range
- **THEN** the frontend processes active recurring cycles of the current account nature due within that range, clearly identifies the operation as applying to all matching rules of that nature, and refreshes forecasts and transactions

#### Scenario: Keep forecasts beyond 30 days virtual
- **WHEN** an occurrence's due date is more than 30 days in the future
- **THEN** the frontend leaves it as a projection and does not materialize it in the batch action

#### Scenario: Record the real amount for an estimated transaction
- **WHEN** the user submits the real amount for a persisted estimated transaction
- **THEN** the frontend calls the actualization operation and refreshes the transaction and forecast data
