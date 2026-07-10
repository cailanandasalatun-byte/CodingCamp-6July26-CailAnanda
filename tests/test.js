/* tests/test.js — Vanilla JS test micro-framework
 * No build tools, no external dependencies.
 * Loadable directly in the browser via tests/index.html.
 * ES5-compatible syntax to match the rest of the project.
 *
 * Globals exposed: describe, it, assert, runTests
 * Requirements: 12.4
 */

(function (global) {

  // -------------------------------------------------------------------------
  // Internal state — collected while describe/it blocks execute
  // -------------------------------------------------------------------------

  var _results = [];          // { label: string, passed: bool, error: string|null }
  var _currentSuite = '';     // label of the currently executing describe block

  // -------------------------------------------------------------------------
  // Deep equality helper (recursive, plain objects and arrays only)
  // -------------------------------------------------------------------------

  function _deepEqual(a, b) {
    // Strict primitive / reference equality short-circuit
    if (a === b) { return true; }

    // Null / undefined checks (after === above, one of them must differ)
    if (a === null || b === null)           { return false; }
    if (a === undefined || b === undefined) { return false; }

    // Type mismatch
    if (typeof a !== typeof b) { return false; }

    // Both must be objects at this point
    if (typeof a !== 'object') { return false; }

    // Array vs non-array
    var aIsArray = Array.isArray(a);
    var bIsArray = Array.isArray(b);
    if (aIsArray !== bIsArray) { return false; }

    if (aIsArray) {
      // Array comparison
      if (a.length !== b.length) { return false; }
      for (var i = 0; i < a.length; i++) {
        if (!_deepEqual(a[i], b[i])) { return false; }
      }
      return true;
    }

    // Plain object comparison
    var aKeys = Object.keys(a);
    var bKeys = Object.keys(b);

    if (aKeys.length !== bKeys.length) { return false; }

    for (var k = 0; k < aKeys.length; k++) {
      var key = aKeys[k];
      if (!Object.prototype.hasOwnProperty.call(b, key)) { return false; }
      if (!_deepEqual(a[key], b[key])) { return false; }
    }

    return true;
  }

  // -------------------------------------------------------------------------
  // assert — public assertion object
  // -------------------------------------------------------------------------

  var assert = {

    /**
     * Throw if actual !== expected (strict equality).
     * @param {*}      actual
     * @param {*}      expected
     * @param {string} [msg]
     */
    equal: function (actual, expected, msg) {
      if (actual !== expected) {
        var detail = msg ? msg + ' ' : '';
        throw new Error(
          detail +
          'Expected ' + JSON.stringify(expected) +
          ' but got '  + JSON.stringify(actual)
        );
      }
    },

    /**
     * Throw if deep structural equality fails (recursive for objects/arrays).
     * @param {*}      actual
     * @param {*}      expected
     * @param {string} [msg]
     */
    deepEqual: function (actual, expected, msg) {
      if (!_deepEqual(actual, expected)) {
        var detail = msg ? msg + ' ' : '';
        throw new Error(
          detail +
          'Deep equality failed.\n' +
          '  Expected: ' + JSON.stringify(expected) + '\n' +
          '  Actual:   ' + JSON.stringify(actual)
        );
      }
    },

    /**
     * Throw if fn() does NOT throw.
     * @param {Function} fn
     * @param {string}   [msg]
     */
    throws: function (fn, msg) {
      var threw = false;
      try {
        fn();
      } catch (e) {
        threw = true;
      }
      if (!threw) {
        var detail = msg ? msg + ' ' : '';
        throw new Error(detail + 'Expected function to throw but it did not.');
      }
    },

    /**
     * Throw if actual === expected (strict equality).
     * @param {*}      actual
     * @param {*}      expected
     * @param {string} [msg]
     */
    notEqual: function (actual, expected, msg) {
      if (actual === expected) {
        var detail = msg ? msg + ' ' : '';
        throw new Error(
          detail +
          'Expected values to differ but both were ' + JSON.stringify(actual)
        );
      }
    }
  };

  // -------------------------------------------------------------------------
  // describe — group tests under a label
  // -------------------------------------------------------------------------

  function describe(label, fn) {
    _currentSuite = label;
    fn();                         // execute immediately — collect it() calls
    _currentSuite = '';
  }

  // -------------------------------------------------------------------------
  // it — define a single test case
  // -------------------------------------------------------------------------

  function it(label, fn) {
    var fullLabel = _currentSuite ? _currentSuite + ' > ' + label : label;
    var passed = false;
    var errorMsg = null;

    try {
      fn();
      passed = true;
    } catch (e) {
      passed = false;
      errorMsg = e && e.message ? e.message : String(e);
    }

    _results.push({
      label:    fullLabel,
      passed:   passed,
      error:    errorMsg
    });
  }

  // -------------------------------------------------------------------------
  // runTests — render collected results to console and DOM
  // -------------------------------------------------------------------------

  function runTests() {
    var passCount = 0;
    var failCount = 0;
    var lines = [];

    for (var i = 0; i < _results.length; i++) {
      var r = _results[i];
      if (r.passed) {
        passCount++;
        lines.push('\u2713 ' + r.label);           // ✓
      } else {
        failCount++;
        lines.push('\u2717 ' + r.label);           // ✗
        lines.push('    ' + r.error);
      }
    }

    var summary = 'Results: ' + passCount + ' passed, ' + failCount + ' failed.';
    var allLines = [summary].concat(lines);

    // ── Write to console ────────────────────────────────────────────────────
    console.log(summary);
    for (var j = 0; j < lines.length; j++) {
      if (lines[j].charAt(0) === '\u2713') {
        console.log(lines[j]);
      } else if (lines[j].charAt(0) === '\u2717') {
        console.error(lines[j]);
      } else {
        // Indented error detail line
        console.error(lines[j]);
      }
    }

    // ── Write to #results DOM element (if present) ──────────────────────────
    var resultsEl = document.getElementById('results');
    if (resultsEl) {
      // Clear previous content
      resultsEl.innerHTML = '';

      // Summary line
      var summaryEl = document.createElement('p');
      summaryEl.className = failCount === 0 ? 'test-summary test-all-pass' : 'test-summary test-has-failures';
      summaryEl.textContent = summary;
      resultsEl.appendChild(summaryEl);

      // Individual result lines
      var ul = document.createElement('ul');
      ul.className = 'test-list';

      for (var k = 0; k < _results.length; k++) {
        var result = _results[k];
        var li = document.createElement('li');
        li.className = result.passed ? 'test-pass' : 'test-fail';

        var icon = document.createTextNode(result.passed ? '\u2713 ' : '\u2717 ');
        var labelNode = document.createTextNode(result.label);

        li.appendChild(icon);
        li.appendChild(labelNode);

        if (!result.passed && result.error) {
          var errorEl = document.createElement('pre');
          errorEl.className = 'test-error';
          errorEl.textContent = result.error;
          li.appendChild(errorEl);
        }

        ul.appendChild(li);
      }

      resultsEl.appendChild(ul);
    }
  }

  // -------------------------------------------------------------------------
  // Expose globals
  // -------------------------------------------------------------------------

  global.describe  = describe;
  global.it        = it;
  global.assert    = assert;
  global.runTests  = runTests;

}(typeof window !== 'undefined' ? window : this));
