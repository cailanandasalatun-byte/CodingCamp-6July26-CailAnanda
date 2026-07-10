# Requirements Document

## Introduction

The Expense & Budget Visualizer is a client-side web application that allows users to track expenses, manage budgets, and visualize spending patterns through an intuitive interface. The application runs entirely in the browser using HTML, CSS, and vanilla JavaScript, with all data persisted in Local Storage.

## Glossary

- **Application**: The Expense & Budget Visualizer web application
- **Transaction**: A single expense or budget item with a name, amount, and category
- **Transaction_List**: The display component showing all transactions
- **Input_Form**: The user interface for adding new transactions
- **Balance_Display**: The component showing the total balance
- **Chart_Component**: The visual pie chart displaying spending distribution by category
- **Local_Storage**: Browser's Local Storage API for client-side data persistence
- **Category**: A classification for transactions (e.g., Food, Transport, Fun, or custom categories)
- **Monthly_Summary**: A view displaying aggregated transaction data for a specific month

## Requirements

### Requirement 1: Add Transactions

**User Story:** As a user, I want to add expense transactions with a name, amount, and category, so that I can track my spending.

#### Acceptance Criteria

1. THE Input_Form SHALL display fields for Item Name, Amount, and Category
2. THE Input_Form SHALL include the default categories: Food, Transport, and Fun
3. WHEN the user submits the Input_Form with all fields filled, THE Application SHALL create a new Transaction containing the provided Item Name, Amount, and Category
4. WHEN the user submits the Input_Form with all fields filled, THE Application SHALL add the Transaction to Local_Storage
5. WHEN the user submits the Input_Form with all fields filled, THE Application SHALL clear the Input_Form fields
6. IF any field is empty when the user attempts to submit, THEN THE Application SHALL display a validation error message indicating which field is missing
7. IF any field is empty when the user attempts to submit, THEN THE Application SHALL prevent the Transaction from being created
8. IF the Amount field contains a non-numeric value or a value less than 0.01 when the user attempts to submit, THEN THE Application SHALL display a validation error message and prevent the Transaction from being created
9. THE Input_Form SHALL limit the Item Name field to a maximum of 100 characters

### Requirement 2: Display Transaction List

**User Story:** As a user, I want to view all my transactions in a list, so that I can see my spending history.

#### Acceptance Criteria

1. THE Transaction_List SHALL display all transactions from Local_Storage sorted in descending order by date added
2. FOR ALL transactions, THE Transaction_List SHALL show the Item Name (up to 100 characters), Amount (formatted to 2 decimal places), Category, and Date Added (formatted as YYYY-MM-DD)
3. THE Transaction_List SHALL be scrollable when the number of transactions exceeds the visible area of its container
4. WHEN the Transaction_List contains no transactions, THE Application SHALL display an empty-state message indicating no transactions have been added
5. WHEN a new Transaction is added, THE Transaction_List SHALL update automatically within 1 second without a full page reload to include the new Transaction
6. WHEN a Transaction is deleted, THE Transaction_List SHALL update automatically within 1 second without a full page reload to remove the deleted Transaction

### Requirement 3: Delete Transactions

**User Story:** As a user, I want to delete transactions from my list, so that I can remove incorrect or unwanted entries.

#### Acceptance Criteria

1. FOR ALL transactions in the Transaction_List, THE Application SHALL display a delete button associated with each transaction entry
2. WHEN the user clicks a delete button, THE Application SHALL display a confirmation prompt before proceeding with deletion
3. WHEN the user confirms deletion, THE Application SHALL atomically remove the corresponding Transaction from both Local_Storage and the Transaction_List within 300 milliseconds
4. WHEN the user cancels the confirmation prompt, THE Application SHALL leave the Transaction in Local_Storage and the Transaction_List unchanged
5. WHEN a Transaction is deleted, THE Balance_Display SHALL update automatically within 300 milliseconds
6. WHEN a Transaction is deleted, THE Chart_Component SHALL update automatically within 300 milliseconds

### Requirement 4: Display Total Balance

**User Story:** As a user, I want to see my total balance at the top of the page, so that I can quickly understand my spending.

#### Acceptance Criteria

1. THE Balance_Display SHALL show the sum of all transaction amounts formatted to 2 decimal places with a currency symbol
2. WHEN a Transaction is added, THE Balance_Display SHALL recalculate and update automatically within 1 second
3. WHEN a Transaction is deleted, THE Balance_Display SHALL recalculate and update automatically within 1 second
4. THE Balance_Display SHALL be positioned at the top of the Application interface, visible without scrolling on initial page load
5. WHEN there are no transactions, THE Balance_Display SHALL show a value of 0.00

### Requirement 5: Visualize Spending by Category

**User Story:** As a user, I want to see a pie chart of my spending by category, so that I can understand my spending patterns.

#### Acceptance Criteria

1. THE Chart_Component SHALL display a pie chart showing spending distribution by Category using only expense transactions
2. THE Chart_Component SHALL calculate the total amount spent for each Category, merging totals for any duplicate category names
3. THE Chart_Component SHALL display each Category as a distinct labeled segment showing the category name and percentage rounded to 1 decimal place
4. WHEN a Transaction is added, THE Chart_Component SHALL recalculate and update automatically within 1 second
5. WHEN a Transaction is deleted, THE Chart_Component SHALL recalculate and update automatically within 1 second
6. WHERE there are no expense transactions, THE Chart_Component SHALL display an empty-state message instead of a chart
7. WHERE Chart.js or another chart library is used, THE Chart_Component SHALL integrate the library correctly

### Requirement 6: Add Custom Categories

**User Story:** As a user, I want to add custom categories beyond the default ones, so that I can track expenses specific to my needs.

#### Acceptance Criteria

1. THE Application SHALL provide a mechanism for users to create custom categories with a name between 1 and 50 characters
2. IF the user submits a custom category name that is empty or exceeds 50 characters, THEN THE Application SHALL display a validation error message and prevent the category from being created
3. IF the user submits a custom category name that matches an existing category name (case-insensitive), THEN THE Application SHALL display a duplicate error message and prevent the category from being created
4. WHEN a user successfully creates a custom Category, THE Application SHALL store the custom Category in Local_Storage and include it in the Input_Form category selection
5. WHEN the user reopens the Application, THE Application SHALL load all custom categories from Local_Storage within 500 milliseconds of initialization
6. THE Chart_Component SHALL display spending for custom categories in the same chart format as default categories

### Requirement 7: Sort Transactions

**User Story:** As a user, I want to sort transactions by amount or category, so that I can analyze my spending more effectively.

#### Acceptance Criteria

1. THE Application SHALL provide controls to sort transactions by Amount or Category
2. WHEN the user selects sort by Amount ascending, THE Transaction_List SHALL reorder transactions from lowest to highest amount
3. WHEN the user selects sort by Amount descending, THE Transaction_List SHALL reorder transactions from highest to lowest amount
4. WHEN the user selects sort by Category ascending, THE Transaction_List SHALL reorder transactions alphabetically (A–Z, case-insensitive) by Category
5. WHEN the user selects sort by Category descending, THE Transaction_List SHALL reorder transactions reverse-alphabetically (Z–A, case-insensitive) by Category
6. WHEN transactions are sorted, THE Transaction_List SHALL render the sorted result within 300 milliseconds
7. THE Transaction_List SHALL maintain the selected sort order until the user explicitly changes the sort option or reloads the page
8. WHEN two or more transactions have equal sort values, THE Transaction_List SHALL use the date added (descending) as a tiebreaker

### Requirement 8: Display Monthly Summary

**User Story:** As a user, I want to view a monthly summary of my spending, so that I can track my expenses over time.

#### Acceptance Criteria

1. THE Application SHALL provide a Monthly_Summary view
2. THE Monthly_Summary SHALL display the total spending for the selected calendar month and year
3. THE Monthly_Summary SHALL display the spending breakdown by Category for the selected month, showing only categories that have at least one transaction in that month
4. THE Monthly_Summary SHALL allow users to navigate to the previous or next calendar month, changing the selected period by exactly one calendar month per navigation action
5. WHEN transactions are filtered by month, THE Chart_Component SHALL display data only for transactions whose date falls within the selected calendar month and year boundary
6. WHEN the selected month changes, THE Monthly_Summary and Chart_Component SHALL update within 500 milliseconds

### Requirement 9: Data Persistence

**User Story:** As a user, I want my transactions to be saved automatically, so that I don't lose my data when I close the browser.

#### Acceptance Criteria

1. THE Application SHALL store all transactions in Local_Storage under a single consistent key
2. THE Application SHALL store all custom categories in Local_Storage under a single consistent key
3. WHEN the user reopens the Application, THE Application SHALL load all transactions from Local_Storage within 500 milliseconds of initialization
4. WHEN the user reopens the Application, THE Application SHALL load all custom categories from Local_Storage within 500 milliseconds of initialization
5. THE Application SHALL save transaction changes to Local_Storage within 500 milliseconds after any transaction is added or deleted
6. THE Application SHALL save category changes to Local_Storage within 500 milliseconds after any custom category is created
7. IF Local_Storage data is corrupt or unparseable on load, THEN THE Application SHALL fall back to an empty state and display a notification to the user

### Requirement 10: User Interface Design

**User Story:** As a user, I want a clean and intuitive interface, so that I can use the application without confusion.

#### Acceptance Criteria

1. THE Application SHALL organize content into at most 3 distinct sections per screen, each separated by at least 8px of whitespace
2. THE Application SHALL maintain a clear visual hierarchy with the Balance_Display at the top, visible without scrolling
3. THE Application SHALL use a minimum font size of 14px for body text and 18px for headings throughout
4. THE Application SHALL respond to user interactions within 100 milliseconds
5. THE Application SHALL load within 2 seconds on a connection of 25 Mbps or higher
6. IF the Application does not complete loading within 2 seconds, THEN THE Application SHALL display a visible loading indicator until loading completes

### Requirement 11: Browser Compatibility

**User Story:** As a user, I want the application to work in my browser, so that I can access it on any device.

#### Acceptance Criteria

1. THE Application SHALL function correctly in the two most recent major versions of Chrome, Firefox, and Edge on desktop
2. THE Application SHALL function correctly in the two most recent major versions of Safari on both desktop and mobile
3. IF the Application is opened in an unsupported browser version, THEN THE Application SHALL display an informational message recommending the user upgrade or switch to a supported browser
4. THE Application SHALL use only Local_Storage API features available in the two most recent major versions of all supported browsers, without requiring browser extensions or plugins
5. THE Application SHALL render all UI elements, charts, and data tables consistently across all supported browsers

### Requirement 12: Technical Architecture

**User Story:** As a developer, I want a simple and maintainable codebase, so that the project is easy to understand and modify.

#### Acceptance Criteria

1. THE Application SHALL consist of exactly one HTML file (index.html), one CSS file (css/style.css), and one JavaScript file (js/app.js)
2. THE Application SHALL use only HTML, CSS, and vanilla JavaScript — no UI frameworks, build tools, or transpilers
3. IF the Application is opened via the file:// protocol without a local server, THEN all features SHALL be fully operational
4. THE Application SHALL not depend on any build tools, package managers, compilation steps, or test runners to function
 