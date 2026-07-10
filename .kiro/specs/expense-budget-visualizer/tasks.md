# Implementation Plan: Expense & Budget Visualizer

## Overview

Build a zero-dependency, single-page expense tracker as three static files (`index.html`, `css/style.css`, `js/app.js`). The implementation follows the IIFE module pattern defined in the design, progressing from project scaffold through each module in dependency order, finishing with CSS polish and end-to-end wiring.

No build tools, package managers, or test runners are used. Property-based and unit tests are written as a plain vanilla JS test harness loadable directly in the browser via `tests/index.html`.

---

## Tasks

- [x] 1. Scaffold the project files and HTML structure
  - Create `index.html` with the full semantic layout: `<header>` containing `#balance-display`, `<main>` with three `<section>` elements (`#add-transaction-section`, `#transaction-section`, `#visualizer-section`), and `#notification-banner`
  - Create `css/style.css` as an empty file with a UTF-8 charset declaration comment
  - Create `js/app.js` as an empty file with a top-level `const App = {};` placeholder
  - Link Chart.js CDN `<script>` before the app script tag in `index.html`
  - Include all `id` attributes required by the module APIs: `#transaction-form`, `#category-form`, `#sort-controls`, `#transaction-list`, `#chart-container`, `#monthly-summary`
  - _Requirements: 12.1, 12.2, 12.3, 10.1, 10.2_

- [x] 2. Implement Config and State modules
  - [x] 2.1 Implement `App.Config`
    - Define LocalStorage keys (`ebv_transactions`, `ebv_categories`), default categories (`["Food", "Transport", "Fun"]`), field limits (`NAME_MAX_LENGTH: 100`, `CATEGORY_MAX_LENGTH: 50`), and min amount (`0.01`)
    - _Requirements: 1.2, 1.9, 6.1, 9.1, 9.2, 12.1_

  - [x] 2.2 Implement `App.State`
    - Define `AppState` with `transactions: []`, `categories: []`, `currentSort: { key: 'dateAdded', dir: 'desc' }`, `selectedMonth: { year, month }`
    - Implement all public mutation and query methods: `addTransaction`, `deleteTransaction`, `addCategory`, `setSort`, `setSelectedMonth`, `getSortedTransactions`, `getMonthlyTransactions`, `getCategoryTotals`, `getTotalBalance`
    - Tiebreaker for equal sort values: `dateAdded` descending
    - _Requirements: 1.3, 3.3, 4.1, 4.5, 5.2, 7.2, 7.3, 7.4, 7.5, 7.8, 8.2, 8.3, 8.4_

  - [ ]* 2.3 Write property tests for State module
    - **Property 2: Balance is the sum of all transaction amounts** — generate random valid `amount` arrays, assert `getTotalBalance()` equals the arithmetic sum rounded to 2 dp
    - **Property 3: Category totals partition the full balance** — generate random transaction lists, assert sum of `getCategoryTotals` values equals `getTotalBalance` and every amount appears in exactly one bucket
    - **Property 6: Sort ordering is correct in both directions** — generate random transaction lists, verify all four sort key/direction combinations produce correctly ordered consecutive pairs with correct tiebreaker
    - **Property 7: Monthly filter is complete and exclusive** — generate transactions spanning multiple months, assert every returned transaction matches selected year/month and none outside it slips through
    - **Property 8: Month navigation moves by exactly one calendar month** — generate random `{ year, month }` pairs including year boundaries (Jan/Dec), verify prev/next arithmetic
    - **Property 10: Delete removes from both state and storage** — generate lists and random delete targets, assert transaction absent from state and all others unchanged
    - **Validates: Requirements 4.1, 4.5, 5.2, 5.3, 7.2, 7.3, 7.4, 7.5, 7.8, 8.2, 8.3, 8.4, 8.5, 3.3_

- [x] 3. Implement Storage module
  - [x] 3.1 Implement `App.Storage`
    - Implement `loadTransactions()`: read `ebv_transactions` from `localStorage`, `JSON.parse` in try/catch — on failure reset key to `"[]"` and return `[]`
    - Implement `saveTransactions()`: `JSON.stringify(AppState.transactions)` wrapped in try/catch; on `QuotaExceededError` call `Renderer.showNotification`
    - Implement `loadCategories()` and `saveCategories()` with same pattern for `ebv_categories`
    - Store only custom categories in `ebv_categories` (defaults are re-merged on each init)
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7_

  - [ ]* 3.2 Write property tests for Storage module
    - **Property 1: Transaction persistence round-trip** — generate random valid transaction objects, save then load, assert loaded array contains element with same `id`, `name`, `amount`, `category`, `dateAdded`
    - **Property 9: Category persistence round-trip** — generate random lists of custom category names, save then load using mock `localStorage`, assert loaded array contains exactly the same names (order-independent)
    - **Property 11: Corrupt LocalStorage data is recovered gracefully** — inject arbitrary non-JSON strings for both keys, call load functions, assert they return `[]` without throwing and key is overwritten with valid JSON
    - **Validates: Requirements 9.1, 9.2, 9.3, 9.4, 9.7_

- [x] 4. Implement Validator and Formatter modules
  - [x] 4.1 Implement `App.Validator`
    - `validateTransaction({ name, amount, category })`: reject empty/whitespace name, name > 100 chars, non-numeric amount, amount < 0.01, missing category; return `{ valid: true }` or `{ valid: false, errors: string[] }`
    - `validateCategory(name, existingCategories)`: reject empty name, name > 50 chars, case-insensitive duplicate; return `{ valid: true }` or `{ valid: false, error: string }`
    - _Requirements: 1.6, 1.7, 1.8, 1.9, 6.1, 6.2, 6.3_

  - [ ]* 4.2 Write property tests for Validator module
    - **Property 4: Invalid transaction inputs are consistently rejected** — generate whitespace-only names, names > 100 chars, amounts < 0.01, non-numeric amounts; assert `valid === false` for all generated inputs and `State.transactions` does not grow
    - **Property 5: Invalid category inputs are consistently rejected** — generate empty names, names > 50 chars, and case variants of existing categories; assert `valid === false` and `State.categories` does not grow
    - **Validates: Requirements 1.6, 1.7, 1.8, 1.9, 6.1, 6.2, 6.3_

  - [x] 4.3 Implement `App.Formatter`
    - `formatCurrency(value)`: return string with currency symbol and exactly 2 decimal digits (use `toLocaleString` or `Intl.NumberFormat` with appropriate fallback)
    - `formatDate(isoString)`: return `"YYYY-MM-DD"` substring from ISO 8601 string
    - `formatPercentage(value, total)`: return string with value rounded to 1 decimal place and `%` suffix
    - _Requirements: 2.2, 4.1, 5.3_

  - [ ]* 4.4 Write unit tests for Formatter module
    - Test `formatCurrency` always contains a currency symbol and exactly 2 decimal digits across integers, floats, and zero
    - Test `formatDate` extracts correct `YYYY-MM-DD` for known ISO strings
    - Test `formatPercentage` rounds to 1 dp correctly
    - _Requirements: 2.2, 4.1, 5.3_

- [x] 5. Checkpoint — ensure modules 2–4 are consistent
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Implement Renderer module
  - [-] 6.1 Implement `Renderer.renderBalanceDisplay()`
    - Read `State.getTotalBalance()`, format with `Formatter.formatCurrency()`, write to `#balance-display`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

  - [-] 6.2 Implement `Renderer.renderTransactionList()`
    - Read `State.getSortedTransactions()`, generate `<li>` elements showing item name (truncated to 100 chars), formatted amount, category, formatted date, and a delete button with `data-id` attribute
    - When list is empty render an empty-state message
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1_

  - [-] 6.3 Implement `Renderer.renderMonthlySummary()`
    - Read `State.getMonthlyTransactions()`, compute per-category totals, render the month label, total, and per-category breakdown; render prev/next navigation buttons
    - Show only categories with at least one transaction in the selected month
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_

  - [-] 6.4 Implement `Renderer.renderCategoryOptions()`
    - Populate `<select>` in `#transaction-form` with all current categories from `State.categories`
    - _Requirements: 1.1, 1.2, 6.4, 6.5_

  - [-] 6.5 Implement `Renderer.showNotification(message, type)` and `Renderer.clearForm()`
    - `showNotification`: insert dismissible banner in `#notification-banner` with `error` / `info` styling; auto-dismiss after a reasonable timeout
    - `clearForm`: reset all fields in `#transaction-form`
    - _Requirements: 1.5, 1.6, 1.8, 9.7, 10.4_

  - [ ]* 6.6 Write unit tests for Renderer helpers
    - Test `showNotification` inserts an element into the DOM and removes it after timeout
    - Test `clearForm` resets form field values
    - Test `renderTransactionList` with empty state shows empty-state message
    - _Requirements: 2.4, 1.5_

- [x] 7. Implement ChartManager and Renderer.renderChart
  - [x] 7.1 Implement `App.ChartManager`
    - `init(canvasEl)`: create a new `Chart` instance (pie type) with empty data; store reference internally
    - `update(labels, data)`: call `chart.data.labels = labels`, `chart.data.datasets[0].data = data`, `chart.update()`
    - `destroy()`: call `chart.destroy()` if instance exists, null the reference
    - Guard all methods against `window.Chart` being undefined
    - _Requirements: 5.1, 5.7, 11.1, 11.2_

  - [x] 7.2 Implement `Renderer.renderChart()`
    - Compute category totals for `State.getMonthlyTransactions()` via `State.getCategoryTotals()`
    - If no transactions: call `ChartManager.destroy()` and display empty-state message in `#chart-container`
    - Otherwise: call `ChartManager.update(labels, data)` with category names and totals
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 8.5_

  - [ ]* 7.3 Write unit tests for ChartManager
    - Test `init` creates an instance when `window.Chart` is defined
    - Test `update` passes correct labels and data arrays
    - Test `destroy` sets internal reference to null
    - Test that all methods are no-ops when `window.Chart` is absent
    - _Requirements: 5.1, 5.7_

- [x] 8. Implement EventHandlers module
  - [x] 8.1 Implement `EventHandlers.bindAll()`
    - Bind `#transaction-form` submit → `onAddTransaction()`: call `Validator.validateTransaction`, on failure call `Renderer.showNotification`; on success call `State.addTransaction`, `Storage.saveTransactions`, `Renderer.renderTransactionList`, `Renderer.renderBalanceDisplay`, `Renderer.renderChart`, `Renderer.clearForm`
    - Bind `#category-form` submit → `onAddCategory()`: call `Validator.validateCategory`; on success call `State.addCategory`, `Storage.saveCategories`, `Renderer.renderCategoryOptions`
    - Bind `#transaction-list` click (event delegation) → `onDeleteRequest(id)`: call `window.confirm`; if confirmed call `State.deleteTransaction`, `Storage.saveTransactions`, `Renderer.renderTransactionList`, `Renderer.renderBalanceDisplay`, `Renderer.renderChart`
    - Bind sort controls change → `onSortChange(key, dir)`: call `State.setSort`, `Renderer.renderTransactionList`
    - Bind month navigation buttons click → `onMonthChange(delta)`: call `State.setSelectedMonth`, `Renderer.renderMonthlySummary`, `Renderer.renderChart`
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 3.2, 3.3, 3.4, 3.5, 3.6, 6.4, 7.1, 7.6, 8.4, 8.6_

- [x] 9. Implement Init module
  - [x] 9.1 Implement `App.Init.bootstrap()`
    - Check `window.localStorage` and `Promise`; if absent render unsupported-browser full-page banner and abort
    - Check `window.Chart`; if absent replace `#chart-container` canvas with static "Chart unavailable" message
    - Load transactions via `Storage.loadTransactions()`, merge into `State.transactions`
    - Load categories via `Storage.loadCategories()`, merge with defaults into `State.categories`
    - Call `Renderer.renderCategoryOptions()`, `Renderer.renderBalanceDisplay()`, `Renderer.renderTransactionList()`, `Renderer.renderChart()`, `Renderer.renderMonthlySummary()`
    - Call `EventHandlers.bindAll()`
    - Invoke `App.Init.bootstrap()` on `DOMContentLoaded`
    - Generate transaction `id` using `crypto.randomUUID()` with `Date.now().toString()` fallback
    - _Requirements: 9.3, 9.4, 9.7, 11.3, 12.3_

- [x] 10. Checkpoint — full JS wiring smoke test
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Write the browser-loadable test harness
  - [x] 11.1 Create `tests/test.js` with a minimal `assert` helper and test runner
    - Implement a micro-framework: `describe(label, fn)`, `it(label, fn)`, `assert.equal`, `assert.deepEqual`, `assert.throws`; collect pass/fail counts; output results to `console` and to a `<div id="results">` element
    - _Requirements: 12.4_

  - [ ]* 11.2 Write unit tests covering all Validator and Formatter cases from the design testing table
    - Cover all rows in the Unit Tests table in the design document (Validator and Formatter columns)
    - _Requirements: 1.6, 1.7, 1.8, 1.9, 6.1, 6.2, 6.3, 4.1, 5.3_

  - [ ]* 11.3 Write unit tests covering State mutation and query methods
    - Cover balance sum, category totals, delete correctness, sort ordering (all 4 combos + tiebreaker), monthly filter, month nav year-boundary wraparound
    - _Requirements: 4.1, 4.5, 5.2, 7.2, 7.3, 7.4, 7.5, 7.8, 8.2, 8.4, 8.5, 3.3_

  - [ ]* 11.4 Write property-loop tests for Storage round-trips and corrupt-data recovery
    - Run 50 random trials for Property 1 (transaction round-trip), Property 9 (category round-trip), and Property 11 (corrupt data recovery) using a mock `localStorage` object
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.7_

  - [x] 11.5 Create `tests/index.html` to load and run the test harness in the browser
    - Create a minimal HTML page that loads `../js/app.js` and `test.js`, renders the test results in `#results`
    - _Requirements: 12.4_

- [x] 12. Apply CSS styling
  - [x] 12.1 Style layout and visual hierarchy
    - Implement CSS for the three-section layout with at least 8px section spacing, `#balance-display` pinned to top, readable font sizes (body ≥ 14px, headings ≥ 18px)
    - _Requirements: 10.1, 10.2, 10.3_

  - [x] 12.2 Style components: forms, transaction list, chart container, monthly summary
    - Style `#transaction-form`, `#category-form`, `#sort-controls`, `#transaction-list` (scrollable), `#chart-container`, `#monthly-summary`, delete buttons, notification banner
    - _Requirements: 2.3, 3.1, 5.1, 8.1_

  - [x] 12.3 Implement responsive layout
    - Add media queries so layout remains usable on mobile viewports (≥ 320px width); ensure chart and summary stack vertically on small screens
    - _Requirements: 11.2_

- [x] 13. Final checkpoint — end-to-end integration verification
  - Open `index.html` via `file://` in a supported browser and manually walk through the smoke-test checklist in the design document (add transaction, delete with confirm/cancel, add duplicate category, sort, navigate months, corrupt localStorage key, reload with existing data)
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Checkpoints at tasks 5, 10, and 13 provide incremental validation gates
- Properties 1–11 from the design document map to optional test sub-tasks in tasks 2, 3, 4, and 11
- Unit tests and property-loop tests are vanilla JS loaded directly in the browser — no Node, no npm, no test runner required (Requirement 12.4)

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["2.1"] },
    { "id": 1, "tasks": ["2.2", "3.1"] },
    { "id": 2, "tasks": ["2.3", "3.2", "4.1"] },
    { "id": 3, "tasks": ["4.2", "4.3"] },
    { "id": 4, "tasks": ["4.4", "6.1", "6.2", "6.3", "6.4", "6.5", "7.1"] },
    { "id": 5, "tasks": ["6.6", "7.2", "8.1"] },
    { "id": 6, "tasks": ["7.3", "9.1"] },
    { "id": 7, "tasks": ["11.1", "12.1", "12.2", "12.3"] },
    { "id": 8, "tasks": ["11.2", "11.3", "11.4"] },
    { "id": 9, "tasks": ["11.5"] }
  ]
}
```
