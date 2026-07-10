# Design Document: Expense & Budget Visualizer

## Overview

The Expense & Budget Visualizer is a pure client-side single-page application (SPA) delivered as three static files: `index.html`, `css/style.css`, and `js/app.js`. It runs entirely in the browser with no backend, no build step, and no framework — including support for `file://` protocol.

All state lives in the browser's LocalStorage. Chart.js is loaded via CDN for pie chart rendering. The JavaScript is structured as a collection of plain modules (IIFE-namespaced objects) to keep concerns separated while staying within a single file constraint.

### Key Design Goals

1. **Zero dependencies at runtime beyond Chart.js CDN** — the app must be self-contained.
2. **Reactive UI without a virtual DOM** — every mutation operation re-renders the affected region immediately using direct DOM manipulation.
3. **Single source of truth** — in-memory `AppState` is the canonical model; LocalStorage is the persistence mirror written synchronously after every mutation.
4. **Defensive persistence** — corrupt LocalStorage data triggers a graceful fallback to empty state with a visible notification.

---

## Architecture

The application follows a simple **State → Render** cycle:

```
User Action
    │
    ▼
Event Handler (in EventHandlers module)
    │
    ▼
State Mutation (in State module)
    │  ├─► Persist to LocalStorage (Storage module)
    │
    ▼
Re-render affected UI regions (Renderer module)
    │  ├─► TransactionList
    │  ├─► BalanceDisplay
    │  ├─► ChartComponent
    │  └─► MonthlySummary
```

### Module Structure inside `js/app.js`

All code lives in `js/app.js` organised as IIFE-returned objects assigned to a top-level `App` namespace:

```
App
├── Config          — constants (localStorage keys, limits, default categories)
├── State           — in-memory model + mutation methods
├── Storage         — read/write LocalStorage with error recovery
├── Validator       — pure validation functions for transactions and categories
├── Formatter       — pure formatting utilities (currency, dates, percentages)
├── Renderer        — DOM-writing functions per UI region
│   ├── renderBalanceDisplay()
│   ├── renderTransactionList()
│   ├── renderChart()
│   ├── renderMonthlySummary()
│   └── renderCategoryOptions()
├── ChartManager    — Chart.js instance lifecycle (create / update / destroy)
├── EventHandlers   — all addEventListener bindings
└── Init            — bootstrap: load from storage, bind events, initial render
```

Each module is a plain object literal returned by an immediately-invoked function so that private helpers are lexically scoped and only the public API is exposed.

### Sequence: Add Transaction

```
User fills form → clicks "Add"
  → EventHandlers.onAddTransaction()
      → Validator.validateTransaction(formData)   // throws on invalid
      → State.addTransaction(transaction)         // mutates in-memory array
      → Storage.saveTransactions()               // writes to LocalStorage
      → Renderer.renderTransactionList()
      → Renderer.renderBalanceDisplay()
      → Renderer.renderChart()
      → Renderer.clearForm()
```

### Sequence: Delete Transaction

```
User clicks "Delete" on a row
  → EventHandlers.onDeleteRequest(id)
      → native confirm() dialog
      → if confirmed:
          → State.deleteTransaction(id)
          → Storage.saveTransactions()
          → Renderer.renderTransactionList()
          → Renderer.renderBalanceDisplay()
          → Renderer.renderChart()
```

### Sequence: Sort

```
User changes sort select
  → EventHandlers.onSortChange(sortKey, direction)
      → State.setSort(sortKey, direction)        // stores in State.currentSort
      → Renderer.renderTransactionList()         // reads State.getSortedTransactions()
```

### Sequence: Month Navigation

```
User clicks prev/next month
  → EventHandlers.onMonthChange(delta)
      → State.setSelectedMonth(year, month)
      → Renderer.renderMonthlySummary()
      → Renderer.renderChart()                   // filtered to selected month
```

---

## Components and Interfaces

### HTML Layout (index.html)

```
<body>
  <header>
    #balance-display          — total balance card
  </header>

  <main>
    <section id="add-transaction-section">
      #transaction-form       — item name, amount, category, add button
      #category-form          — custom category input + add button
    </section>

    <section id="transaction-section">
      #sort-controls          — sort-by select, direction select
      #transaction-list       — <ul> of transaction rows
    </section>

    <section id="visualizer-section">
      #chart-container        — Chart.js canvas
      #monthly-summary        — month nav buttons + summary table
    </section>
  </main>

  <div id="notification-banner">  — error/info notifications
</body>
```

### Public Module APIs

#### `App.State`

```js
State.transactions          // Transaction[]  — master list, newest first
State.categories            // string[]       — all category names
State.currentSort           // { key: 'amount'|'category', dir: 'asc'|'desc' }
State.selectedMonth         // { year: number, month: number } (1-indexed)

State.addTransaction(t)          // void
State.deleteTransaction(id)      // void
State.addCategory(name)          // void
State.setSort(key, dir)          // void
State.setSelectedMonth(y, m)     // void
State.getSortedTransactions()    // Transaction[] — sorted view
State.getMonthlyTransactions()   // Transaction[] — filtered by selectedMonth
State.getCategoryTotals(txns)    // { [category]: number }
State.getTotalBalance()          // number
```

#### `App.Validator`

```js
Validator.validateTransaction({ name, amount, category })
  // returns { valid: true } or { valid: false, errors: string[] }

Validator.validateCategory(name, existingCategories)
  // returns { valid: true } or { valid: false, error: string }
```

#### `App.Storage`

```js
Storage.loadTransactions()    // Transaction[] | null
Storage.saveTransactions()    // void
Storage.loadCategories()      // string[] | null
Storage.saveCategories()      // void
```

#### `App.Renderer`

```js
Renderer.renderBalanceDisplay()
Renderer.renderTransactionList()
Renderer.renderChart()
Renderer.renderMonthlySummary()
Renderer.renderCategoryOptions()
Renderer.showNotification(message, type)   // type: 'error' | 'info'
Renderer.clearForm()
```

#### `App.ChartManager`

```js
ChartManager.init(canvasEl)       // creates Chart.js instance
ChartManager.update(labels, data) // updates existing chart
ChartManager.destroy()            // cleanup before re-init
```

---

## Data Models

### Transaction Object

```js
{
  id:        string,   // crypto.randomUUID() or Date.now() fallback
  name:      string,   // 1–100 characters
  amount:    number,   // >= 0.01, stored as float
  category:  string,   // one of categories array
  dateAdded: string    // ISO 8601: "YYYY-MM-DDTHH:mm:ss.sssZ"
}
```

### Category

Categories are stored as a plain `string[]`. The default set `["Food", "Transport", "Fun"]` is merged with any custom categories loaded from LocalStorage at init time. The merged array is the single canonical list used throughout the app.

### LocalStorage Schema

| Key | Type | Description |
|-----|------|-------------|
| `ebv_transactions` | `JSON string → Transaction[]` | All transactions, in insertion order |
| `ebv_categories`   | `JSON string → string[]`      | Custom categories only (defaults re-added on each load) |

**Key prefix `ebv_`** avoids collision with other apps on the same origin.

On load, `JSON.parse` is wrapped in try/catch. Any parse failure resets the relevant key to `[]` and shows a notification to the user.

### AppState Shape (in-memory)

```js
const AppState = {
  transactions: [],          // Transaction[]
  categories: [],            // string[] (default + custom)
  currentSort: {
    key: 'dateAdded',        // initial: sort by date
    dir: 'desc'
  },
  selectedMonth: {
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1   // 1-indexed
  }
};
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Transaction persistence round-trip

*For any* valid transaction object, after calling `Storage.saveTransactions()` and then `Storage.loadTransactions()`, the resulting array shall contain an element equal to the original transaction (same id, name, amount, category, dateAdded).

**Validates: Requirements 1.3, 1.4, 9.1, 9.3**

### Property 2: Balance is the sum of all transaction amounts

*For any* list of transactions (including the empty list), `State.getTotalBalance()` shall equal the arithmetic sum of all `amount` fields rounded to 2 decimal places, and `Formatter.formatCurrency()` applied to this value shall always produce a string containing a currency symbol and exactly 2 decimal digits.

**Validates: Requirements 4.1, 4.2, 4.3, 4.5**

### Property 3: Category totals partition the full balance

*For any* list of transactions, the sum of all values in `State.getCategoryTotals(transactions)` shall equal `State.getTotalBalance()` (when computed over the same transaction set), every transaction's amount shall appear in exactly one category bucket, and the percentage for each category rounded to 1 decimal place shall be calculated as `(categoryTotal / totalBalance) * 100`.

**Validates: Requirements 5.2, 5.3**

### Property 4: Invalid transaction inputs are consistently rejected

*For any* transaction input where (a) the name is composed entirely of whitespace or is empty, (b) the name exceeds 100 characters, (c) the amount is non-numeric, or (d) the amount is less than 0.01 — `Validator.validateTransaction()` shall return `{ valid: false, errors: [...] }` and `State.transactions` shall not grow.

**Validates: Requirements 1.6, 1.7, 1.8, 1.9**

### Property 5: Invalid category inputs are consistently rejected

*For any* category name input where (a) the name is empty, (b) the name exceeds 50 characters, or (c) the name case-insensitively matches any existing category — `Validator.validateCategory()` shall return `{ valid: false }` and `State.categories` shall not grow.

**Validates: Requirements 6.1, 6.2, 6.3**

### Property 6: Sort ordering is correct in both directions

*For any* list of transactions and any sort key (`amount` or `category`) with either direction (`asc` or `desc`), `State.getSortedTransactions()` shall produce an ordering where every consecutive pair `(t[i], t[i+1])` satisfies the comparison predicate: for `amount asc` — `t[i].amount <= t[i+1].amount`; for `amount desc` — `t[i].amount >= t[i+1].amount`; for `category asc` — `t[i].category.toLowerCase() <= t[i+1].category.toLowerCase()`; for `category desc` — the reverse. Tied entries shall be ordered by `dateAdded` descending.

**Validates: Requirements 7.2, 7.3, 7.4, 7.5, 7.8**

### Property 7: Monthly filter is complete and exclusive

*For any* selected month `(year, month)` and any list of transactions spanning multiple months, every transaction returned by `State.getMonthlyTransactions()` shall have a `dateAdded` whose calendar year equals `year` and calendar month equals `month`; and no transaction outside that year-month boundary shall appear in the result.

**Validates: Requirements 8.2, 8.3, 8.5**

### Property 8: Month navigation moves by exactly one calendar month

*For any* current `{ year, month }` value, calling the previous-month action shall produce `{ year: y, month: m-1 }` (with year decrement and month wrap to 12 when `m === 1`), and calling the next-month action shall produce `{ year: y, month: m+1 }` (with year increment and month wrap to 1 when `m === 12`).

**Validates: Requirements 8.4**

### Property 9: Category persistence round-trip

*For any* list of custom category names, after `Storage.saveCategories()` and `Storage.loadCategories()`, the loaded array shall contain exactly the same category names (order-independent), and no default category shall be stored in the custom-categories key.

**Validates: Requirements 6.4, 6.5, 9.2, 9.4**

### Property 10: Delete removes from both state and storage

*For any* transaction `t` present in `State.transactions`, after calling `State.deleteTransaction(t.id)` followed by `Storage.saveTransactions()`, neither `State.transactions` nor `Storage.loadTransactions()` shall contain an entry with `id === t.id`, and all other transactions shall remain unmodified.

**Validates: Requirements 3.3, 9.5**

### Property 11: Corrupt LocalStorage data is recovered gracefully

*For any* string value that is not valid JSON, when that string is set as the value of `ebv_transactions` or `ebv_categories` in `localStorage` and `Storage.loadTransactions()` or `Storage.loadCategories()` is called, the function shall return `[]` (empty array) without throwing, and the corrupted key shall be overwritten with a valid empty-array JSON string.

**Validates: Requirements 9.7**

---

## Error Handling

### Validation Errors

`Validator.validateTransaction` and `Validator.validateCategory` return structured error objects rather than throwing. The caller (EventHandler) reads `valid` and passes `errors` to `Renderer.showNotification()`, which inserts a dismissible banner near the triggering form. The form is not submitted and no state mutation occurs.

### LocalStorage Parse Errors

All `JSON.parse` calls in `Storage.loadTransactions()` and `Storage.loadCategories()` are wrapped in try/catch. On failure:
1. The corrupted key is overwritten with `"[]"` to self-heal.
2. The in-memory array resets to `[]`.
3. `Renderer.showNotification('Data could not be loaded — starting fresh.', 'error')` is called.

### LocalStorage Write Errors

`localStorage.setItem()` can throw `QuotaExceededError`. `Storage.saveTransactions()` and `Storage.saveCategories()` wrap their writes in try/catch and call `Renderer.showNotification()` if an error is caught, without reverting the in-memory state (the operation already succeeded in memory; only persistence failed).

### Chart.js Unavailable

`Init` checks for `window.Chart` after the CDN script tag. If absent (offline or CDN blocked), a static message replaces the canvas: "Chart unavailable — please check your connection." All other features continue to function.

### Unsupported Browser

`Init` checks for `window.localStorage` and `Promise` (as a proxy for reasonably modern browsers). If absent, a full-page banner recommends upgrading; the rest of init is aborted.

---

## Testing Strategy

### Constraints

This project uses no build tools or test runner (Requirement 12.4). Automated tests therefore cannot be run via `npm test`. The testing strategy is split into:

1. **Manual in-browser verification** — the primary acceptance test method.
2. **Standalone test script** — an optional `tests/test.js` file loadable directly in the browser via a `tests/index.html` harness, using no external libraries. This is suitable for running in any supported browser without a server.

### Unit Tests (example-based, vanilla JS)

Cover the pure modules (`Validator`, `Formatter`, `State` mutation methods, `Storage` round-trips against a mocked `localStorage`):

| Test | Module | Criteria |
|------|--------|----------|
| Accepts valid transaction | Validator | 1.3 |
| Rejects empty name | Validator | 1.6 |
| Rejects whitespace-only name | Validator | 1.6 |
| Rejects amount < 0.01 | Validator | 1.8 |
| Rejects non-numeric amount | Validator | 1.8 |
| Rejects name > 100 chars | Validator | 1.9 |
| Accepts valid category (1–50 chars) | Validator | 6.1 |
| Rejects empty category name | Validator | 6.2 |
| Rejects category > 50 chars | Validator | 6.2 |
| Rejects duplicate category (case-insensitive) | Validator | 6.3 |
| Balance of empty list is 0.00 | State | 4.5 |
| Balance sum is correct | State | 4.1 |
| formatCurrency always includes currency symbol and 2dp | Formatter | 4.1 |
| Category totals sum equals total balance | State | 5.2 |
| Category percentages sum to ~100% | Formatter | 5.3 |
| Delete removes correct entry, others unchanged | State | 3.3 |
| Sort amount asc produces non-decreasing sequence | State | 7.2 |
| Sort amount desc produces non-increasing sequence | State | 7.3 |
| Sort category asc produces A–Z order | State | 7.4 |
| Sort category desc produces Z–A order | State | 7.5 |
| Tiebreaker uses dateAdded desc | State | 7.8 |
| Monthly filter returns only correct month | State | 8.2, 8.5 |
| Month nav prev decrements correctly at year boundary | State | 8.4 |
| Month nav next increments correctly at year boundary | State | 8.4 |
| loadTransactions returns [] on corrupt data | Storage | 9.7 |
| saveTransactions → loadTransactions round-trip | Storage | 9.1, 9.3 |
| saveCategories → loadCategories round-trip | Storage | 9.2, 9.4 |

### Property-Based Tests

The following properties from the Correctness Properties section are well-suited for property-based testing if a test runner is added in future:

- **Property 1** (persistence round-trip): generate random valid transactions
- **Property 2** (balance = sum + formatting): generate random amount arrays; verify sum and format
- **Property 3** (category totals partition balance): generate random transaction lists
- **Property 4** (invalid transaction inputs rejected): generate whitespace names, long names, negative/zero amounts, non-numeric amounts
- **Property 5** (invalid category inputs rejected): generate empty names, long names, case variants of existing categories
- **Property 6** (sort ordering both directions): generate random transaction lists; verify all four sort combinations
- **Property 7** (monthly filter complete and exclusive): generate transactions across multiple months; test random month selections
- **Property 8** (month navigation step): generate random year/month pairs; verify prev/next delta including year-boundary wraparound
- **Property 9** (category round-trip): generate random category name lists
- **Property 10** (delete round-trip): generate transaction lists and random delete targets
- **Property 11** (corrupt data recovery): generate arbitrary non-JSON strings as localStorage values

Since the project explicitly disallows test runners (Requirement 12.4), these are documented here as the intended coverage goals. A browser-loadable micro-harness in `tests/` can exercise them with a simple loop-and-assert pattern using `Math.random()` seeded inputs.

### Integration / Smoke Tests (manual browser checklist)

| Scenario | Expected Result |
|----------|----------------|
| Open `index.html` via `file://` | App loads, balance shows 0.00 |
| Add transaction with all fields | Row appears, balance updates, chart updates |
| Add transaction with empty name | Error message shown, no row added |
| Add transaction with amount 0 | Error message shown |
| Delete transaction, confirm | Row gone, balance updates, chart updates |
| Delete transaction, cancel | No change |
| Add custom category | Appears in dropdown |
| Add duplicate category | Error message shown |
| Sort by amount asc | Rows reorder correctly |
| Navigate months | Summary and chart update |
| Corrupt localStorage key manually | Notification shown, app starts empty |
| Load page with existing data | Transactions and categories restored |
| Disconnect from internet, reload | App works; chart shows unavailable message if Chart.js cached from prior load |
