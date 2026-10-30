# Spec Delta

## Purpose

Defines how the frontend documents and consumes the financial backend API. It keeps existing transaction and category reads aligned with the FastAPI contract without expanding frontend support to new resources or write operations.

## ADDED Requirements

### Requirement: Generated OpenAPI is the frontend contract reference
The frontend SHALL keep a versioned OpenAPI document generated from the backend application as the reference for API paths, schemas, parameters, and responses.

#### Scenario: API documentation is refreshed
- **WHEN** the backend API contract changes
- **THEN** the frontend's documented OpenAPI contract reflects the generated backend schema rather than a separately hand-maintained definition

### Requirement: Transaction reads conform to the backend contract
The frontend SHALL consume transaction list responses using the backend's camelCase fields, status values, and pagination metadata, and SHALL preserve the corresponding transaction meaning when presenting the data.

#### Scenario: Transaction pages are loaded
- **WHEN** the transaction list has multiple pages
- **THEN** the frontend requests pages within the backend's supported size limit and includes all returned page content

#### Scenario: A transaction is normalized
- **WHEN** a transaction response is converted for frontend views
- **THEN** its nature, status, amount, description, transaction date, optional due date, and category are derived from the corresponding backend response fields and enum values

### Requirement: Category reads conform to the backend contract
The frontend SHALL read categories from the backend's category response shape and associate a transaction with the matching category by identifier when category data is available.

#### Scenario: A transaction has a matching category
- **WHEN** the category list contains the transaction's category identifier
- **THEN** the frontend presents the category name from the category response

#### Scenario: Category loading fails
- **WHEN** the category request fails
- **THEN** the failure is surfaced through the existing API error state and is not represented as a successful empty category list
