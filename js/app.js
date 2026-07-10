/* Expense & Budget Visualizer — js/app.js
 * All modules are IIFE-namespaced objects on the top-level App namespace.
 * No dependencies beyond Chart.js (loaded via CDN in index.html).
 */

/* global App */
var App = App || {};

// ---------------------------------------------------------------------------
// App.Config — constants shared across all modules
// ---------------------------------------------------------------------------
App.Config = (function () {
  return {
    STORAGE_KEYS: {
      TRANSACTIONS: 'ebv_transactions',
      CATEGORIES:   'ebv_categories'
    },
    DEFAULT_CATEGORIES: ['Food', 'Transport', 'Fun'],
    NAME_MAX_LENGTH:     100,
    CATEGORY_MAX_LENGTH: 50,
    MIN_AMOUNT:          0.01
  };
})();

// ---------------------------------------------------------------------------
// App.State — in-memory application state + mutation/query methods
// ---------------------------------------------------------------------------
App.State = (function () {

  var AppState = {
    transactions: [],
    categories:   [],
    currentSort: {
      key: 'dateAdded',
      dir: 'desc'
    },
    selectedMonth: {
      year:  new Date().getFullYear(),
      month: new Date().getMonth() + 1   // 1-indexed
    }
  };

  // ── Mutations ─────────────────────────────────────────────────────────────

  function addTransaction(t) {
    AppState.transactions.push(t);
  }

  function deleteTransaction(id) {
    AppState.transactions = AppState.transactions.filter(function (t) {
      return t.id !== id;
    });
  }

  function addCategory(name) {
    AppState.categories.push(name);
  }

  function setSort(key, dir) {
    AppState.currentSort = { key: key, dir: dir };
  }

  function setSelectedMonth(year, month) {
    AppState.selectedMonth = { year: year, month: month };
  }

  // ── Queries ───────────────────────────────────────────────────────────────

  /**
   * Returns a sorted *copy* of AppState.transactions.
   * Sort keys: 'amount' (numeric), 'category' (case-insensitive string),
   *            'dateAdded' (ISO string).
   * Tiebreaker: dateAdded descending.
   */
  function getSortedTransactions() {
    var key = AppState.currentSort.key;
    var dir = AppState.currentSort.dir;

    var copy = AppState.transactions.slice();

    copy.sort(function (a, b) {
      var cmp = 0;

      if (key === 'amount') {
        cmp = a.amount - b.amount;
      } else if (key === 'category') {
        var ca = a.category.toLowerCase();
        var cb = b.category.toLowerCase();
        if (ca < cb) { cmp = -1; }
        else if (ca > cb) { cmp = 1; }
        else { cmp = 0; }
      } else {
        // 'dateAdded' or any other key — string comparison works for ISO dates
        if (a.dateAdded < b.dateAdded) { cmp = -1; }
        else if (a.dateAdded > b.dateAdded) { cmp = 1; }
        else { cmp = 0; }
      }

      // Apply direction
      if (dir === 'desc') { cmp = -cmp; }

      // Tiebreaker: dateAdded descending (only when not already sorting by dateAdded)
      if (cmp === 0 && key !== 'dateAdded') {
        if (a.dateAdded < b.dateAdded) { cmp = 1; }
        else if (a.dateAdded > b.dateAdded) { cmp = -1; }
      }

      return cmp;
    });

    return copy;
  }

  /**
   * Returns transactions whose dateAdded falls in the currently selected
   * calendar month and year.
   */
  function getMonthlyTransactions() {
    var year  = AppState.selectedMonth.year;
    var month = AppState.selectedMonth.month;  // 1-indexed

    return AppState.transactions.filter(function (t) {
      var d = new Date(t.dateAdded);
      return d.getFullYear() === year && (d.getMonth() + 1) === month;
    });
  }

  /**
   * Returns { [category]: totalAmount } for the given transaction array.
   * Defaults to all transactions when no argument is supplied.
   */
  function getCategoryTotals(txns) {
    var list = txns !== undefined ? txns : AppState.transactions;
    var totals = {};

    list.forEach(function (t) {
      if (totals[t.category] === undefined) {
        totals[t.category] = 0;
      }
      totals[t.category] += t.amount;
    });

    return totals;
  }

  /**
   * Returns the arithmetic sum of all transaction amounts.
   */
  function getTotalBalance() {
    return AppState.transactions.reduce(function (sum, t) {
      return sum + t.amount;
    }, 0);
  }

  // ── Public API ────────────────────────────────────────────────────────────

  return {
    // State accessors (read-only by convention)
    get transactions()   { return AppState.transactions; },
    get categories()     { return AppState.categories; },
    get currentSort()    { return AppState.currentSort; },
    get selectedMonth()  { return AppState.selectedMonth; },

    // Mutations
    addTransaction:    addTransaction,
    deleteTransaction: deleteTransaction,
    addCategory:       addCategory,
    setSort:           setSort,
    setSelectedMonth:  setSelectedMonth,

    // Queries
    getSortedTransactions:  getSortedTransactions,
    getMonthlyTransactions: getMonthlyTransactions,
    getCategoryTotals:      getCategoryTotals,
    getTotalBalance:        getTotalBalance
  };

})();

// ---------------------------------------------------------------------------
// App.Storage — localStorage read/write with error recovery
// ---------------------------------------------------------------------------
App.Storage = (function () {

  /**
   * Attempt to notify the user via App.Renderer if it is available.
   * Called lazily so Storage doesn't depend on Renderer being defined first.
   */
  function _notify(message, type) {
    if (
      typeof App.Renderer !== 'undefined' &&
      typeof App.Renderer.showNotification === 'function'
    ) {
      App.Renderer.showNotification(message, type);
    }
  }

  // -------------------------------------------------------------------------
  // Transactions
  // -------------------------------------------------------------------------

  /**
   * Load transactions from localStorage.
   * On JSON parse failure: reset the key to '[]', show a notification, return [].
   * @returns {Array} Transaction[]
   */
  function loadTransactions() {
    var raw = localStorage.getItem(App.Config.STORAGE_KEYS.TRANSACTIONS);
    if (raw === null) {
      return [];
    }
    try {
      return JSON.parse(raw);
    } catch (e) {
      localStorage.setItem(App.Config.STORAGE_KEYS.TRANSACTIONS, '[]');
      _notify('Data could not be loaded \u2014 starting fresh.', 'error');
      return [];
    }
  }

  /**
   * Persist App.State.transactions to localStorage.
   * On QuotaExceededError: show a notification. In-memory state is NOT reverted.
   */
  function saveTransactions() {
    try {
      localStorage.setItem(
        App.Config.STORAGE_KEYS.TRANSACTIONS,
        JSON.stringify(App.State.transactions)
      );
    } catch (e) {
      if (e.name === 'QuotaExceededError' || e.code === 22) {
        _notify('Storage quota exceeded \u2014 data could not be saved.', 'error');
      }
    }
  }

  // -------------------------------------------------------------------------
  // Categories
  // -------------------------------------------------------------------------

  /**
   * Load custom categories from localStorage.
   * On JSON parse failure: reset the key to '[]', show a notification, return [].
   * Default categories are NOT stored here — they are merged at init time.
   * @returns {Array} string[]
   */
  function loadCategories() {
    var raw = localStorage.getItem(App.Config.STORAGE_KEYS.CATEGORIES);
    if (raw === null) {
      return [];
    }
    try {
      return JSON.parse(raw);
    } catch (e) {
      localStorage.setItem(App.Config.STORAGE_KEYS.CATEGORIES, '[]');
      _notify('Data could not be loaded \u2014 starting fresh.', 'error');
      return [];
    }
  }

  /**
   * Persist custom categories to localStorage.
   * Default categories are filtered out before saving so that on next load
   * they are re-merged from App.Config.DEFAULT_CATEGORIES rather than doubled.
   * On QuotaExceededError: show a notification. In-memory state is NOT reverted.
   */
  function saveCategories() {
    try {
      var defaults = App.Config.DEFAULT_CATEGORIES.map(function (c) {
        return c.toLowerCase();
      });
      var customOnly = App.State.categories.filter(function (c) {
        return defaults.indexOf(c.toLowerCase()) === -1;
      });
      localStorage.setItem(
        App.Config.STORAGE_KEYS.CATEGORIES,
        JSON.stringify(customOnly)
      );
    } catch (e) {
      if (e.name === 'QuotaExceededError' || e.code === 22) {
        _notify('Storage quota exceeded \u2014 data could not be saved.', 'error');
      }
    }
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------
  return {
    loadTransactions:  loadTransactions,
    saveTransactions:  saveTransactions,
    loadCategories:    loadCategories,
    saveCategories:    saveCategories
  };

})();

// ---------------------------------------------------------------------------
// App.Validator — pure validation functions (no side-effects, no DOM access)
// ---------------------------------------------------------------------------
App.Validator = (function () {

  /**
   * Validate a transaction input object.
   *
   * Rules (all errors are collected before returning):
   *   1. name must not be empty or whitespace-only
   *   2. name must not exceed App.Config.NAME_MAX_LENGTH (100) characters
   *   3. amount must be a finite numeric value
   *   4. amount must be >= App.Config.MIN_AMOUNT (0.01)
   *   5. category must be a non-empty string
   *
   * @param {Object} input  — { name: string, amount: any, category: string }
   * @returns {{ valid: true } | { valid: false, errors: string[] }}
   */
  function validateTransaction(input) {
    var errors = [];

    var name     = input.name;
    var amount   = input.amount;
    var category = input.category;

    // Rule 1: name required (non-empty after trimming)
    if (typeof name !== 'string' || name.trim().length === 0) {
      errors.push('Item name is required.');
    } else if (name.length > App.Config.NAME_MAX_LENGTH) {
      // Rule 2: name length (only checked when name is non-empty)
      errors.push('Item name must not exceed 100 characters.');
    }

    // Rule 3: amount must be a finite number
    var parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || !isFinite(parsedAmount)) {
      errors.push('Amount must be a valid number.');
    } else if (parsedAmount < App.Config.MIN_AMOUNT) {
      // Rule 4: amount minimum (only checked when it is a valid number)
      errors.push('Amount must be at least 0.01.');
    }

    // Rule 5: category required
    if (typeof category !== 'string' || category.trim().length === 0) {
      errors.push('Category is required.');
    }

    if (errors.length > 0) {
      return { valid: false, errors: errors };
    }
    return { valid: true };
  }

  /**
   * Validate a new custom category name.
   *
   * Rules (fail-fast — return on first error):
   *   1. name must not be empty
   *   2. name must not exceed App.Config.CATEGORY_MAX_LENGTH (50) characters
   *   3. name must not case-insensitively match any entry in existingCategories
   *
   * @param {string}   name               — the proposed category name
   * @param {string[]} existingCategories — array of already-known category names
   * @returns {{ valid: true } | { valid: false, error: string }}
   */
  function validateCategory(name, existingCategories) {
    // Rule 1: name required
    if (typeof name !== 'string' || name.trim().length === 0) {
      return { valid: false, error: 'Category name is required.' };
    }

    // Rule 2: length limit
    if (name.length > App.Config.CATEGORY_MAX_LENGTH) {
      return { valid: false, error: 'Category name must not exceed 50 characters.' };
    }

    // Rule 3: no case-insensitive duplicate
    var lowerName = name.toLowerCase();
    var existing  = Array.isArray(existingCategories) ? existingCategories : [];
    for (var i = 0; i < existing.length; i++) {
      if (existing[i].toLowerCase() === lowerName) {
        return { valid: false, error: 'Category already exists.' };
      }
    }

    return { valid: true };
  }

  // ── Public API ────────────────────────────────────────────────────────────
  return {
    validateTransaction: validateTransaction,
    validateCategory:    validateCategory
  };

})();

// ---------------------------------------------------------------------------
// App.Formatter — pure formatting utilities (no side-effects, no DOM access)
// ---------------------------------------------------------------------------
App.Formatter = (function () {

  /**
   * Format a numeric value as a currency string with exactly 2 decimal places.
   * Uses Intl.NumberFormat when available; falls back to '$' + toFixed(2).
   *
   * @param {number} value
   * @returns {string}  e.g. "$1,234.56"
   */
  function formatCurrency(value) {
    try {
      return new Intl.NumberFormat(undefined, {
        style:                 'currency',
        currency:              'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(value);
    } catch (e) {
      return '$' + Number(value).toFixed(2);
    }
  }

  /**
   * Extract the calendar date portion from an ISO 8601 string.
   * Returns the first 10 characters, which are always "YYYY-MM-DD".
   *
   * @param {string} isoString  e.g. "2024-07-06T12:34:56.000Z"
   * @returns {string}          e.g. "2024-07-06"
   */
  function formatDate(isoString) {
    return isoString.substring(0, 10);
  }

  /**
   * Format a category's amount as a percentage of the total.
   * Returns "0.0%" when total is 0 to avoid division by zero.
   * Result is rounded to 1 decimal place.
   *
   * @param {number} value  — the category subtotal
   * @param {number} total  — the grand total
   * @returns {string}      e.g. "42.7%"
   */
  function formatPercentage(value, total) {
    if (total === 0) {
      return '0.0%';
    }
    return (value / total * 100).toFixed(1) + '%';
  }

  // ── Public API ────────────────────────────────────────────────────────────
  return {
    formatCurrency:   formatCurrency,
    formatDate:       formatDate,
    formatPercentage: formatPercentage
  };

})();

// ---------------------------------------------------------------------------
// App.Renderer — DOM-writing functions per UI region
// ---------------------------------------------------------------------------
App.Renderer = (function () {

  // ── 6.1 renderBalanceDisplay ─────────────────────────────────────────────

  /**
   * Read the current total balance from State, format it, and write it into
   * the #balance-amount element inside #balance-display.
   * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5
   */
  function renderBalanceDisplay() {
    var el = document.getElementById('balance-amount');
    if (!el) { return; }
    var balance = App.State.getTotalBalance();
    el.textContent = App.Formatter.formatCurrency(balance);
  }

  // ── 6.2 renderTransactionList ────────────────────────────────────────────

  /**
   * Read sorted transactions from State and rebuild the #transaction-list <ul>.
   * Each <li> shows: name (truncated), amount, category, date, delete button.
   * When no transactions exist an empty-state message is shown instead.
   * Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1
   */
  function renderTransactionList() {
    var ul = document.getElementById('transaction-list');
    if (!ul) { return; }

    var transactions = App.State.getSortedTransactions();

    // Clear existing content
    ul.innerHTML = '';

    if (transactions.length === 0) {
      var emptyLi = document.createElement('li');
      emptyLi.className = 'empty-state';
      emptyLi.textContent = 'No transactions yet. Add one above to get started.';
      ul.appendChild(emptyLi);
      return;
    }

    transactions.forEach(function (t) {
      var li = document.createElement('li');
      li.className = 'transaction-item';

      // Name — truncated to 100 chars (should already be enforced by validator,
      // but we guard defensively here too)
      var displayName = t.name.length > 100 ? t.name.substring(0, 100) : t.name;

      // Build inner HTML via DOM operations to avoid XSS from user-supplied data
      var nameSpan = document.createElement('span');
      nameSpan.className = 'transaction-name';
      nameSpan.textContent = displayName;

      var amountSpan = document.createElement('span');
      amountSpan.className = 'transaction-amount';
      amountSpan.textContent = App.Formatter.formatCurrency(t.amount);

      var categorySpan = document.createElement('span');
      categorySpan.className = 'transaction-category';
      categorySpan.textContent = t.category;

      var dateSpan = document.createElement('span');
      dateSpan.className = 'transaction-date';
      dateSpan.textContent = App.Formatter.formatDate(t.dateAdded);

      var deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn-delete';
      deleteBtn.dataset.id = t.id;
      deleteBtn.setAttribute('aria-label', 'Delete transaction: ' + displayName);
      deleteBtn.textContent = 'Delete';

      li.appendChild(nameSpan);
      li.appendChild(amountSpan);
      li.appendChild(categorySpan);
      li.appendChild(dateSpan);
      li.appendChild(deleteBtn);

      ul.appendChild(li);
    });
  }

  // ── 6.3 renderMonthlySummary ─────────────────────────────────────────────

  /**
   * Read the currently selected month's transactions from State, compute
   * per-category totals, then write the month label, grand total, and
   * per-category breakdown into #monthly-summary.
   * Prev/next navigation buttons already exist in the HTML; we update the
   * month label and summary content only.
   * Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6
   */
  function renderMonthlySummary() {
    var labelEl   = document.getElementById('month-label');
    var contentEl = document.getElementById('summary-content');
    if (!labelEl || !contentEl) { return; }

    var selectedMonth = App.State.selectedMonth;
    var year  = selectedMonth.year;
    var month = selectedMonth.month;  // 1-indexed

    // Build a human-readable month label using Date
    var monthDate  = new Date(year, month - 1, 1);
    var monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    var monthLabel = monthNames[monthDate.getMonth()] + ' ' + year;
    labelEl.textContent = monthLabel;

    var monthlyTxns = App.State.getMonthlyTransactions();
    var total = monthlyTxns.reduce(function (sum, t) { return sum + t.amount; }, 0);

    // Clear previous summary
    contentEl.innerHTML = '';

    if (monthlyTxns.length === 0) {
      var emptyP = document.createElement('p');
      emptyP.className = 'empty-state';
      emptyP.textContent = 'No transactions for this month.';
      contentEl.appendChild(emptyP);
      return;
    }

    // Total row
    var totalEl = document.createElement('p');
    totalEl.className = 'summary-total';
    totalEl.textContent = 'Total: ' + App.Formatter.formatCurrency(total);
    contentEl.appendChild(totalEl);

    // Per-category breakdown — only categories present in this month
    var categoryTotals = App.State.getCategoryTotals(monthlyTxns);
    var categories = Object.keys(categoryTotals);

    var breakdownList = document.createElement('ul');
    breakdownList.className = 'summary-category-list';

    categories.forEach(function (cat) {
      var catTotal = categoryTotals[cat];
      var li = document.createElement('li');
      li.className = 'summary-category-item';

      var nameSpan = document.createElement('span');
      nameSpan.className = 'category-name';
      nameSpan.textContent = cat;

      var amountSpan = document.createElement('span');
      amountSpan.className = 'category-total';
      amountSpan.textContent = App.Formatter.formatCurrency(catTotal);

      var pctSpan = document.createElement('span');
      pctSpan.className = 'summary-category-pct';
      pctSpan.textContent = App.Formatter.formatPercentage(catTotal, total);

      li.appendChild(nameSpan);
      li.appendChild(amountSpan);
      li.appendChild(pctSpan);
      breakdownList.appendChild(li);
    });

    contentEl.appendChild(breakdownList);
  }

  // ── 6.4 renderCategoryOptions ────────────────────────────────────────────

  /**
   * Rebuild the <select> options inside #transaction-form from the current
   * App.State.categories array.
   * Requirements: 1.1, 1.2, 6.4, 6.5
   */
  function renderCategoryOptions() {
    var select = document.querySelector('#transaction-form #category');
    if (!select) { return; }

    // Remember which value was selected so we can try to restore it
    var previousValue = select.value;

    // Clear all options except the first placeholder option
    while (select.options.length > 1) {
      select.remove(1);
    }

    var categories = App.State.categories;
    categories.forEach(function (cat) {
      var option = document.createElement('option');
      option.value = cat;
      option.textContent = cat;
      select.appendChild(option);
    });

    // Restore previous selection if still valid
    if (previousValue) {
      select.value = previousValue;
      // If the value is no longer present the browser resets to '' automatically
    }
  }

  // ── 6.5 showNotification & clearForm ─────────────────────────────────────

  // Track the active auto-dismiss timer so multiple rapid calls don't stack
  var _notificationTimer = null;

  /**
   * Insert a dismissible notification banner into #notification-banner.
   * Styled with class 'notification-error' or 'notification-info'.
   * Auto-dismisses after 5 seconds. User can dismiss manually by clicking × .
   * Requirements: 1.5, 1.6, 1.8, 9.7, 10.4
   *
   * @param {string} message — text to display
   * @param {string} type    — 'error' | 'info'
   */
  function showNotification(message, type) {
    var banner = document.getElementById('notification-banner');
    if (!banner) { return; }

    // Cancel any pending auto-dismiss from a previous notification
    if (_notificationTimer !== null) {
      clearTimeout(_notificationTimer);
      _notificationTimer = null;
    }

    // Clear prior content
    banner.innerHTML = '';

    // Determine CSS class
    var cssClass = (type === 'error') ? 'notification-error' : 'notification-info';

    var wrapper = document.createElement('div');
    wrapper.className = 'notification-wrapper ' + cssClass;
    wrapper.setAttribute('role', 'alert');

    var msgSpan = document.createElement('span');
    msgSpan.className = 'notification-message';
    msgSpan.textContent = message;

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'notification-close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = '\u00D7';  // ×

    // Manual dismiss
    closeBtn.addEventListener('click', function () {
      _dismiss(banner);
    });

    wrapper.appendChild(msgSpan);
    wrapper.appendChild(closeBtn);
    banner.appendChild(wrapper);

    // Make the banner visible
    banner.style.display = 'block';

    // Auto-dismiss after 5 seconds
    _notificationTimer = setTimeout(function () {
      _dismiss(banner);
    }, 5000);
  }

  /** Internal helper — clear the banner and reset the timer reference. */
  function _dismiss(banner) {
    if (_notificationTimer !== null) {
      clearTimeout(_notificationTimer);
      _notificationTimer = null;
    }
    banner.innerHTML = '';
    banner.style.display = 'none';
  }

  /**
   * Reset all fields in #transaction-form to their default (empty) state.
   * Requirements: 1.5
   */
  function clearForm() {
    var form = document.getElementById('transaction-form');
    if (!form) { return; }
    form.reset();
  }

  // ── 7.2 renderChart ──────────────────────────────────────────────────────

  /**
   * Compute category totals for the currently selected month's transactions
   * and delegate to ChartManager to update the pie chart.
   *
   * - When there are no transactions for the selected month:
   *     • destroy any existing chart instance via ChartManager.destroy()
   *     • display an empty-state message inside #chart-container
   * - When transactions exist:
   *     • ensure the Chart.js canvas is present (re-create if needed)
   *     • initialise ChartManager if no instance exists yet
   *     • call ChartManager.update(labels, data) with category names and totals
   *
   * Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 8.5
   */
  function renderChart() {
    var container = document.getElementById('chart-container');
    if (!container) { return; }

    var monthlyTxns  = App.State.getMonthlyTransactions();
    var totals       = App.State.getCategoryTotals(monthlyTxns);
    var categories   = Object.keys(totals);

    if (categories.length === 0) {
      // No data for this month — destroy existing chart and show empty state
      App.ChartManager.destroy();

      // Remove the canvas and replace it with an empty-state message
      container.innerHTML = '';
      var emptyMsg = document.createElement('p');
      emptyMsg.className = 'empty-state';
      emptyMsg.textContent = 'No expense data for this month.';
      container.appendChild(emptyMsg);
      return;
    }

    // Ensure we have a <canvas> element to draw on
    var canvas = container.querySelector('canvas');
    if (!canvas) {
      // Previous renderChart call may have replaced canvas with empty-state text
      container.innerHTML = '';
      canvas = document.createElement('canvas');
      canvas.id = 'spending-chart';
      container.appendChild(canvas);
      // Force a fresh init since the old instance (if any) is gone
      App.ChartManager.destroy();
    }

    // Initialise ChartManager if no Chart instance exists yet
    if (!App.ChartManager.hasInstance()) {
      App.ChartManager.init(canvas);
    }

    // Build parallel arrays of labels and data values
    var labels = [];
    var data   = [];
    categories.forEach(function (cat) {
      labels.push(cat);
      data.push(totals[cat]);
    });

    App.ChartManager.update(labels, data);
  }

  // ── Public API ────────────────────────────────────────────────────────────
  return {
    renderBalanceDisplay:   renderBalanceDisplay,
    renderTransactionList:  renderTransactionList,
    renderMonthlySummary:   renderMonthlySummary,
    renderCategoryOptions:  renderCategoryOptions,
    renderChart:            renderChart,
    showNotification:       showNotification,
    clearForm:              clearForm
  };

})();

// ---------------------------------------------------------------------------
// App.ChartManager — Chart.js instance lifecycle (create / update / destroy)
// ---------------------------------------------------------------------------
App.ChartManager = (function () {

  // Private reference to the current Chart.js instance
  var _chartInstance = null;

  /**
   * Predefined palette for chart segments. Cycles for more categories than
   * the palette length.
   */
  var COLORS = [
    'rgba(255, 99, 132, 0.8)',
    'rgba(54, 162, 235, 0.8)',
    'rgba(255, 206, 86, 0.8)',
    'rgba(75, 192, 192, 0.8)',
    'rgba(153, 102, 255, 0.8)',
    'rgba(255, 159, 64, 0.8)',
    'rgba(199, 199, 199, 0.8)',
    'rgba(83, 102, 255, 0.8)',
    'rgba(255, 130, 64, 0.8)',
    'rgba(100, 200, 150, 0.8)'
  ];

  /**
   * Create a new Chart.js pie chart instance on the given canvas element.
   * Stores the instance internally. Guarded against window.Chart being absent.
   *
   * @param {HTMLCanvasElement} canvasEl
   */
  function init(canvasEl) {
    if (typeof window.Chart === 'undefined') { return; }
    if (_chartInstance !== null) { destroy(); }

    _chartInstance = new window.Chart(canvasEl, {
      type: 'pie',
      data: {
        labels: [],
        datasets: [{
          data:            [],
          backgroundColor: COLORS,
          borderWidth:     1
        }]
      },
      options: {
        responsive:          true,
        maintainAspectRatio: true,
        plugins: {
          legend: {
            position: 'bottom'
          },
          tooltip: {
            callbacks: {
              label: function (context) {
                var label   = context.label || '';
                var value   = context.parsed;
                var total   = context.dataset.data.reduce(function (s, v) {
                  return s + v;
                }, 0);
                var pct = total > 0
                  ? (value / total * 100).toFixed(1)
                  : '0.0';
                return label + ': ' + App.Formatter.formatCurrency(value) +
                       ' (' + pct + '%)';
              }
            }
          }
        }
      }
    });
  }

  /**
   * Update the existing Chart.js instance with new labels and data.
   * Adjusts the background-color array to match the number of segments.
   * Guarded against window.Chart being absent and against no instance existing.
   *
   * @param {string[]} labels   — category names
   * @param {number[]} data     — corresponding totals
   */
  function update(labels, data) {
    if (typeof window.Chart === 'undefined') { return; }
    if (_chartInstance === null) { return; }

    // Extend or slice the color palette to match the number of segments
    var colors = [];
    for (var i = 0; i < labels.length; i++) {
      colors.push(COLORS[i % COLORS.length]);
    }

    _chartInstance.data.labels                       = labels;
    _chartInstance.data.datasets[0].data             = data;
    _chartInstance.data.datasets[0].backgroundColor  = colors;
    _chartInstance.update();
  }

  /**
   * Destroy the current Chart.js instance and null the reference.
   * Safe to call when no instance exists.
   */
  function destroy() {
    if (_chartInstance !== null) {
      _chartInstance.destroy();
      _chartInstance = null;
    }
  }

  /**
   * Returns true when a Chart instance currently exists.
   * Used by Renderer.renderChart to decide whether to call init().
   *
   * @returns {boolean}
   */
  function hasInstance() {
    return _chartInstance !== null;
  }

  // ── Public API ────────────────────────────────────────────────────────────
  return {
    init:        init,
    update:      update,
    destroy:     destroy,
    hasInstance: hasInstance
  };

})();

// ---------------------------------------------------------------------------
// App.EventHandlers — all addEventListener bindings
// ---------------------------------------------------------------------------
App.EventHandlers = (function () {

  // ── Private helpers ───────────────────────────────────────────────────────

  /**
   * Generate a unique ID for a new transaction.
   * Uses crypto.randomUUID() when available; falls back to Date.now().toString().
   * @returns {string}
   */
  function _generateId() {
    if (
      typeof crypto !== 'undefined' &&
      typeof crypto.randomUUID === 'function'
    ) {
      return crypto.randomUUID();
    }
    return Date.now().toString();
  }

  // ── 8.1 onAddTransaction ──────────────────────────────────────────────────

  /**
   * Handle #transaction-form submit.
   * Reads name/amount/category from the form, validates, then mutates state,
   * persists, and re-renders the affected UI regions.
   *
   * Requirements: 1.3, 1.4, 1.5, 1.6
   *
   * @param {Event} event
   */
  function onAddTransaction(event) {
    event.preventDefault();

    var form     = event.target;
    var name     = form.querySelector('#item-name').value;
    var amount   = form.querySelector('#amount').value;
    var category = form.querySelector('#category').value;

    var result = App.Validator.validateTransaction({ name: name, amount: amount, category: category });

    if (!result.valid) {
      App.Renderer.showNotification(result.errors.join(', '), 'error');
      return;
    }

    var transaction = {
      id:        _generateId(),
      name:      name.trim(),
      amount:    parseFloat(amount),
      category:  category,
      dateAdded: new Date().toISOString()
    };

    App.State.addTransaction(transaction);
    App.Storage.saveTransactions();
    App.Renderer.renderTransactionList();
    App.Renderer.renderBalanceDisplay();
    App.Renderer.renderChart();
    App.Renderer.clearForm();
  }

  // ── 8.2 onAddCategory ────────────────────────────────────────────────────

  /**
   * Handle #category-form submit.
   * Validates the new category name, then mutates state, persists, and
   * re-renders the category dropdown.
   *
   * Requirements: 6.4
   *
   * @param {Event} event
   */
  function onAddCategory(event) {
    event.preventDefault();

    var form = event.target;
    var name = form.querySelector('#category-name').value;

    var result = App.Validator.validateCategory(name, App.State.categories);

    if (!result.valid) {
      App.Renderer.showNotification(result.error, 'error');
      return;
    }

    App.State.addCategory(name.trim());
    App.Storage.saveCategories();
    App.Renderer.renderCategoryOptions();

    // Clear the category name field after successful add
    form.reset();
  }

  // ── 8.3 onDeleteRequest ───────────────────────────────────────────────────

  /**
   * Handle clicks inside #transaction-list via event delegation.
   * Targets elements with a data-id attribute (the delete buttons).
   * Shows a native confirm() dialog before proceeding.
   *
   * Requirements: 3.2, 3.3, 3.4, 3.5, 3.6
   *
   * @param {Event} event
   */
  function onDeleteRequest(event) {
    var id = event.target.dataset.id;
    if (!id) { return; }  // click was not on a delete button

    var confirmed = window.confirm('Delete this transaction?');
    if (!confirmed) { return; }

    App.State.deleteTransaction(id);
    App.Storage.saveTransactions();
    App.Renderer.renderTransactionList();
    App.Renderer.renderBalanceDisplay();
    App.Renderer.renderChart();
  }

  // ── 8.4 onSortChange ─────────────────────────────────────────────────────

  /**
   * Handle changes to either sort control (#sort-key or #sort-dir).
   * Reads both selects and updates State + re-renders the list.
   *
   * Requirements: 7.1, 7.6
   */
  function onSortChange() {
    var keyEl = document.getElementById('sort-key');
    var dirEl = document.getElementById('sort-dir');
    if (!keyEl || !dirEl) { return; }

    var key = keyEl.value;
    var dir = dirEl.value;

    App.State.setSort(key, dir);
    App.Renderer.renderTransactionList();
  }

  // ── 8.5 onMonthChange ────────────────────────────────────────────────────

  /**
   * Handle prev/next month navigation button clicks.
   * Computes the new year/month from the current selectedMonth with proper
   * January/December boundary wraparound.
   *
   * Requirements: 8.4, 8.6
   *
   * @param {number} delta  — -1 for previous month, +1 for next month
   */
  function onMonthChange(delta) {
    var current = App.State.selectedMonth;
    var year    = current.year;
    var month   = current.month;   // 1-indexed

    month += delta;

    if (month < 1) {
      month = 12;
      year  -= 1;
    } else if (month > 12) {
      month = 1;
      year  += 1;
    }

    App.State.setSelectedMonth(year, month);
    App.Renderer.renderMonthlySummary();
    App.Renderer.renderChart();
  }

  // ── bindAll — public entry point ──────────────────────────────────────────

  /**
   * Attach all event listeners to their respective DOM elements.
   * Called once by App.Init after the DOM is ready.
   *
   * Requirements: 1.3, 1.4, 1.5, 1.6, 3.2, 3.3, 3.4, 3.5, 3.6,
   *               6.4, 7.1, 7.6, 8.4, 8.6
   */
  function bindAll() {
    // 1. Transaction form submit
    var txForm = document.getElementById('transaction-form');
    if (txForm) {
      txForm.addEventListener('submit', onAddTransaction);
    }

    // 2. Category form submit
    var catForm = document.getElementById('category-form');
    if (catForm) {
      catForm.addEventListener('submit', onAddCategory);
    }

    // 3. Delete via event delegation on the transaction list
    var txList = document.getElementById('transaction-list');
    if (txList) {
      txList.addEventListener('click', onDeleteRequest);
    }

    // 4. Sort controls — fire on change for either select
    var sortKey = document.getElementById('sort-key');
    var sortDir = document.getElementById('sort-dir');
    if (sortKey) { sortKey.addEventListener('change', onSortChange); }
    if (sortDir) { sortDir.addEventListener('change', onSortChange); }

    // 5. Month navigation buttons
    var prevBtn = document.getElementById('prev-month');
    var nextBtn = document.getElementById('next-month');
    if (prevBtn) {
      prevBtn.addEventListener('click', function () { onMonthChange(-1); });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function () { onMonthChange(+1); });
    }
  }

  // ── Public API ────────────────────────────────────────────────────────────
  return {
    bindAll: bindAll
  };

})();

// ---------------------------------------------------------------------------
// App.Init — bootstrap: load from storage, bind events, initial render
// ---------------------------------------------------------------------------
App.Init = (function () {

  /**
   * Bootstrap the application.
   *
   * Steps:
   *   1. Browser compatibility check (localStorage + Promise)
   *   2. Chart.js availability check (non-fatal)
   *   3. Load transactions from storage into State
   *   4. Load and merge categories (defaults first, then unique custom ones)
   *   5. Initial render of all UI regions
   *   6. Bind event handlers
   *
   * Requirements: 9.3, 9.4, 9.7, 11.3, 12.3
   */
  function bootstrap() {

    // ── Step 1: Browser compatibility check ────────────────────────────────
    // Require localStorage and Promise as a proxy for a reasonably modern browser.
    if (!window.localStorage || !window.Promise) {
      var banner = document.createElement('div');
      banner.setAttribute('role', 'alert');
      banner.style.cssText = [
        'position:fixed',
        'top:0',
        'left:0',
        'width:100%',
        'height:100%',
        'background:#fff',
        'color:#333',
        'display:flex',
        'flex-direction:column',
        'align-items:center',
        'justify-content:center',
        'font-family:sans-serif',
        'font-size:1.1rem',
        'text-align:center',
        'padding:2rem',
        'box-sizing:border-box',
        'z-index:99999'
      ].join(';');
      banner.innerHTML =
        '<h1 style="font-size:1.5rem;margin-bottom:1rem;">Browser Not Supported</h1>' +
        '<p>This application requires a modern browser with LocalStorage and Promise support.</p>' +
        '<p>Please upgrade to a recent version of Chrome, Firefox, Edge, or Safari.</p>';
      document.body.appendChild(banner);
      return;  // Abort all further initialisation
    }

    // ── Step 2: Chart.js availability check (non-fatal) ────────────────────
    if (!window.Chart) {
      var chartContainer = document.getElementById('chart-container');
      if (chartContainer) {
        chartContainer.innerHTML = '';
        var unavailableMsg = document.createElement('p');
        unavailableMsg.className = 'empty-state';
        unavailableMsg.textContent = 'Chart unavailable \u2014 please check your connection.';
        chartContainer.appendChild(unavailableMsg);
      }
      // Do NOT abort — all other features continue to work
    }

    // ── Step 3: Load transactions ───────────────────────────────────────────
    // App.Storage.loadTransactions() never returns null (try/catch returns []).
    // We splice into the live array that App.State.transactions getter returns
    // because the getter exposes the actual AppState.transactions reference.
    var loadedTransactions = App.Storage.loadTransactions() || [];
    var txArr = App.State.transactions;
    txArr.splice.apply(txArr, [0, txArr.length].concat(loadedTransactions));

    // ── Step 4: Load and merge categories ──────────────────────────────────
    // Defaults are always first; custom categories that are not already
    // present (case-insensitive) are appended after the defaults.
    var loadedCategories = App.Storage.loadCategories() || [];

    var defaultLower = App.Config.DEFAULT_CATEGORIES.map(function (c) {
      return c.toLowerCase();
    });

    var mergedCategories = App.Config.DEFAULT_CATEGORIES.slice();  // defaults first

    loadedCategories.forEach(function (custom) {
      var isDuplicate = mergedCategories.some(function (existing) {
        return existing.toLowerCase() === custom.toLowerCase();
      });
      if (!isDuplicate) {
        mergedCategories.push(custom);
      }
    });

    // Splice merged result into the live categories array
    var catArr = App.State.categories;
    catArr.splice.apply(catArr, [0, catArr.length].concat(mergedCategories));

    // ── Step 5: Initial render ──────────────────────────────────────────────
    App.Renderer.renderCategoryOptions();
    App.Renderer.renderBalanceDisplay();
    App.Renderer.renderTransactionList();
    App.Renderer.renderChart();
    App.Renderer.renderMonthlySummary();

    // ── Step 6: Bind events ─────────────────────────────────────────────────
    App.EventHandlers.bindAll();
  }

  // ── Public API ────────────────────────────────────────────────────────────
  return {
    bootstrap: bootstrap
  };

})();

// ---------------------------------------------------------------------------
// Entry point — run bootstrap once the DOM is fully parsed
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', function () {
  App.Init.bootstrap();
});
