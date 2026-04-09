# REVIEW_REPORT

## 1. Executive Summary (overall assessment)

The codebase is not ready for acceptance in its current state.

The highest-risk problems are:
- Multiple page templates use unsupported WXML expressions and page-method calls, which are likely to break rendering or compilation.
- The reminder flow does not match the design: subscription requesting is not wired with a real template ID, the cloud reminder function does not actually send messages, and reminder state is not initialized during item creation.
- `submitDecision` does not enforce the designed state machine and is not concurrency-safe, so duplicate savings / achievement records and partial data inconsistency are possible.
- Several statistics paths rely on full-table `.get()` calls, which become incorrect once record counts exceed the cloud database default return limit.

Positive observations:
- `DESIGN.md` and `STATUS.md` exist and are detailed enough to review against.
- Clipboard read failure is handled non-blockingly in the create page, which matches the design fallback.
- Basic `_openid` ownership checks exist in the main detail / decision paths.

Review scope note:
- I reviewed all files currently present in the repository, including root config/docs, all page `JS/WXML/WXSS/JSON` files, and all cloud function `index.js` / `package.json` files.
- Database indexes cannot be verified from the repository because no index manifest or deployment artifact is present in source control.

## 2. Architecture Consistency findings

- Severity: Critical
- File: pages/home/index.wxml, pages/item-detail/index.wxml, pages/achievements/index.wxml
- Issue: The implementation relies on unsupported template-time JS in WXML, including function calls such as `getStatusText(...)`, `formatTime(...)`, `formatDate(...)`, `isUnlocked(...)`, `getProgressPercent(...)`, `getEventTitle(...)`, and even `items.filter(...)`. This is inconsistent with native Mini Program templating constraints and makes the page layer materially diverge from a runnable design implementation.
- Recommendation: Precompute all display fields in page data before calling `setData`, and keep WXML bindings to plain property access / simple expressions only.

- Severity: High
- File: cloudfunctions/submitDecision/index.js
- Issue: The state machine does not match `DESIGN.md`. The design requires judgment only from `PENDING_JUDGMENT`, but the implementation explicitly accepts `COOLING` as a valid decision state at lines 63-65.
- Recommendation: Reject all decisions unless the current state is exactly `PENDING_JUDGMENT`, and keep the client and server checks aligned.

- Severity: High
- File: cloudfunctions/createItem/index.js
- Issue: Newly created items do not initialize `subscribeTaskStatus`, even though the design and reminder batch query depend on `subscribeTaskStatus = PENDING`.
- Recommendation: Initialize reminder-related fields on creation, for example `subscribeTaskStatus: 'PENDING'` when reminders are enabled or supported.

- Severity: High
- File: cloudfunctions/syncExpiredItems/index.js
- Issue: The design requires expired-item correction plus expiration handling metadata. The implementation updates only `status` and `updatedAt`; it never writes `expiredHandledAt`, and it does not chain into reminder dispatch.
- Recommendation: Update `expiredHandledAt` during expiration correction and explicitly integrate reminder dispatch or record a pending reminder task as part of the same flow.

- Severity: High
- File: cloudfunctions/sendExpiryReminder/index.js
- Issue: The function is presented as the reminder sender, but the actual subscription send call is commented out. Despite that, the code still marks records as `subscribeTaskStatus: 'SENT'`.
- Recommendation: Do not mutate reminder state unless a real send succeeds. Either implement the actual `cloud.openapi.subscribeMessage.send` flow or keep items in a retryable pending/failed state.

- Severity: Medium
- File: pages/item-create/index.js, cloudfunctions/createItem/index.js
- Issue: The front end and cloud function disagree on the “灵魂三问” snapshot text. The page defines one set of questions, while the cloud function rewrites them to different text before persistence. This breaks the design goal of preserving a display snapshot of what the user actually answered.
- Recommendation: Define the question catalog once in shared configuration and persist the exact displayed text / key used by the page.

- Severity: Medium
- File: cloudfunctions/createItem/index.js, cloudfunctions/syncExpiredItems/index.js, cloudfunctions/listItems/index.js
- Issue: Several design-defined schema elements are absent from the implementation path: `imageHint` is never set, `expiredHandledAt` is never set, and `ARCHIVED` is never produced or consumed anywhere in the codebase.
- Recommendation: Either implement the missing schema/state behavior or explicitly revise `DESIGN.md` to reflect the reduced MVP scope.

- Severity: Low
- File: cloudfunctions/createItem/index.js, cloudfunctions/listItems/index.js, cloudfunctions/getItemDetail/index.js, cloudfunctions/submitDecision/index.js, cloudfunctions/getSavingsSummary/index.js, cloudfunctions/listSavingsEvents/index.js, cloudfunctions/sendExpiryReminder/index.js
- Issue: The design specifies a unified response contract with `success`, `message`, and `data`, but success responses frequently omit `message`.
- Recommendation: Normalize all cloud function responses to a single envelope shape.

- Severity: Low
- File: repository-wide
- Issue: The design includes index recommendations for `items` and `savings`, but no source-controlled index definition or deployment artifact exists, so schema/index consistency cannot be verified from the repo alone.
- Recommendation: Add index documentation or a checked-in deployment manifest for database indexes.

## 3. Boundary/Robustness findings

- Severity: Critical
- File: cloudfunctions/sendExpiryReminder/index.js
- Issue: There is no authorization boundary on reminder sending. Any caller with an `itemId` can cause an arbitrary user's item to be updated to `subscribeTaskStatus: 'SENT'`, and `batchMode` can operate across users because no ownership or privileged-trigger check is enforced.
- Recommendation: Restrict this function to trusted scheduled execution or an admin role, and enforce `_openid` ownership for single-item invocation.

- Severity: Critical
- File: cloudfunctions/submitDecision/index.js
- Issue: Decision submission is not idempotent under concurrency. The code performs a read, then an item update, then separate `savings` inserts without a transaction or conditional update. Concurrent requests can both pass the initial status check and create duplicate `NO_BUY_SAVED` / `ACHIEVEMENT_UNLOCKED` records.
- Recommendation: Use a transaction or a conditional status update as the guard, and enforce uniqueness for `NO_BUY_SAVED` per `itemId` plus achievement uniqueness per user/code.

- Severity: Critical
- File: cloudfunctions/submitDecision/index.js
- Issue: The item is updated to `NO_BUY_CONFIRMED` before the savings event is inserted. If the subsequent write fails, the design invariant “`NO_BUY_CONFIRMED` must have one matching `NO_BUY_SAVED` event” is broken.
- Recommendation: Wrap item update and savings/achievement writes in one transaction so they commit or roll back together.

- Severity: High
- File: cloudfunctions/submitDecision/index.js
- Issue: The server allows decisions during `COOLING`, which bypasses the intended cooldown boundary even if the client page blocks it.
- Recommendation: Enforce the cooldown boundary on the server only; client checks are not sufficient.

- Severity: High
- File: pages/settings/index.js
- Issue: Subscription message requesting is not robust. `wx.requestSubscribeMessage` is called with `tmplIds: []`, which means the reminder opt-in path cannot work in practice.
- Recommendation: Provide a real template ID list, handle reject/ban states explicitly, and persist per-user reminder preference instead of inferring from the global main switch alone.

- Severity: Medium
- File: cloudfunctions/listItems/index.js, cloudfunctions/listSavingsEvents/index.js
- Issue: `page` and `pageSize` are accepted without validation. Negative values, zero, or very large page sizes can produce undefined query behavior or expensive reads.
- Recommendation: Clamp pagination inputs to positive integers and enforce a maximum page size on the server.

- Severity: Medium
- File: cloudfunctions/getItemDetail/index.js
- Issue: Soft-delete boundaries are incomplete. The function checks ownership but does not reject `isDeleted: true` records.
- Recommendation: Apply the same `isDeleted: false` constraint used in list queries when serving item details.

- Severity: Low
- File: pages/item-create/index.js
- Issue: Clipboard read failure is only logged. This does not block the main flow, which is good, but the user receives no feedback that manual entry is now expected.
- Recommendation: Keep the non-blocking behavior, but add a light fallback hint so failure is explicit and diagnosable.

## 4. Performance findings

- Severity: High
- File: cloudfunctions/getSavingsSummary/index.js, cloudfunctions/submitDecision/index.js
- Issue: Savings totals are computed with full collection reads via `.get()` and in-memory reduction. In cloud database queries this will stop being correct once result size exceeds the default return cap, and it scales poorly as history grows.
- Recommendation: Replace full scans with aggregation or maintained summary counters, and page through records if a scan is unavoidable.

- Severity: High
- File: pages/achievements/index.js
- Issue: Page load performs four sequential cloud function calls, including an extra `listItems` call whose result is stored in `items` but never used.
- Recommendation: Remove the unused query and parallelize the remaining independent requests where possible.

- Severity: Medium
- File: cloudfunctions/syncExpiredItems/index.js
- Issue: Expired items are queried in one batch and then updated one-by-one in a loop. This increases latency and cost, and it may time out as expired volume grows.
- Recommendation: Use batched updates where supported, paginate large scans, and minimize per-item writes.

- Severity: Medium
- File: pages/home/index.js
- Issue: `onLoad` calls `loadData()`, then `onShow` immediately calls `refreshData()`, which in turn calls `syncExpiredItems()` and `loadData(true)`. This duplicates work and increases first-open latency.
- Recommendation: Choose one initial load path, or gate `onShow` refresh so it does not immediately repeat the first request cycle.

- Severity: Medium
- File: pages/item-create/index.js
- Issue: `onQuestionAnswer` mutates the entire `questions` array and sends it through `setData` on every keystroke. This is a heavier `setData` pattern than necessary.
- Recommendation: Update only the changed path, such as `questions[${index}].answer`, and avoid mutating `this.data` in place.

- Severity: Low
- File: repository-wide
- Issue: No local image assets are present, so there is no current image optimization problem to flag.
- Recommendation: No action required for this category at present.

## 5. Code Quality findings

- Severity: Medium
- File: pages/home/index.js, pages/item-detail/index.js, pages/achievements/index.js
- Issue: Formatting/status-display helpers are duplicated across pages (`formatDate`, status text mapping, etc.), which increases divergence risk.
- Recommendation: Centralize shared presentation helpers in a utility module and pass preformatted values into page state.

- Severity: Medium
- File: pages/achievements/index.js
- Issue: `items` is loaded and stored at lines 92-100 but is never consumed by the page.
- Recommendation: Remove the dead fetch and state field.

- Severity: Medium
- File: cloudfunctions/createItem/index.js, cloudfunctions/listItems/index.js, cloudfunctions/getItemDetail/index.js, cloudfunctions/syncExpiredItems/index.js, cloudfunctions/submitDecision/index.js, cloudfunctions/getSavingsSummary/index.js, cloudfunctions/listSavingsEvents/index.js, cloudfunctions/sendExpiryReminder/index.js
- Issue: Each cloud function repeats the same initialization and context boilerplate, but there is no shared utility for common concerns such as `openid` validation, response formatting, or pagination guards.
- Recommendation: Extract shared cloud helpers to reduce duplication and make security/validation rules consistent.

- Severity: Low
- File: pages/home/index.js, pages/item-create/index.js, pages/item-detail/index.js, pages/item-judgment/index.js, pages/achievements/index.js, pages/settings/index.js
- Issue: `const app = getApp()` is declared but unused across multiple pages.
- Recommendation: Remove unused variables to reduce noise.

- Severity: Low
- File: pages/achievements/index.js
- Issue: `COMPARISON_ITEMS` and `getEventIcon` are defined but unused.
- Recommendation: Delete dead code or wire it into rendering intentionally.

- Severity: Low
- File: repository-wide
- Issue: Naming is mostly consistent and readable. The main maintainability problem is not naming; it is duplicated logic and inconsistent implementation of design contracts.
- Recommendation: No naming refactor is required before fixing the higher-risk issues.

## 6. Critical Issues (Blockers)

- Severity: Critical
- File: pages/home/index.wxml, pages/item-detail/index.wxml, pages/achievements/index.wxml
- Issue: Unsupported WXML expressions / method calls create a likely compile-time or runtime blocker for core pages.
- Recommendation: Move all computed presentation values into page data and keep templates declarative.

- Severity: Critical
- File: cloudfunctions/sendExpiryReminder/index.js
- Issue: Reminder sending is unauthorized and can mutate other users' records.
- Recommendation: Restrict invocation context and enforce ownership / privileged execution checks.

- Severity: Critical
- File: cloudfunctions/submitDecision/index.js
- Issue: Final decision submission is not transaction-safe or concurrency-safe, so duplicate savings / achievement records and broken item-to-savings invariants are possible.
- Recommendation: Rework decision submission around a transaction with uniqueness guarantees.

- Severity: Critical
- File: cloudfunctions/submitDecision/index.js
- Issue: The server accepts judgments while the item is still `COOLING`, violating the core product rule.
- Recommendation: Enforce `PENDING_JUDGMENT` as the only valid decision state on the server.

- Severity: Critical
- File: pages/settings/index.js, cloudfunctions/sendExpiryReminder/index.js, cloudfunctions/createItem/index.js, cloudfunctions/syncExpiredItems/index.js
- Issue: The subscription reminder feature is incomplete end-to-end: no usable template ID request, no real send call, no reliable reminder-state initialization, and no expiration handling metadata.
- Recommendation: Implement the full reminder pipeline before claiming reminder support.

## 7. Recommendations for fixes

1. Fix the page layer first.
Replace all WXML method calls and array-method expressions with precomputed fields in page `data`, because the current templates are a release blocker.

2. Rebuild `submitDecision` around a transaction.
Enforce `PENDING_JUDGMENT` only, conditionally update the item status once, create `NO_BUY_SAVED` at most once per `itemId`, and award achievements with per-user uniqueness.

3. Make savings statistics scalable and correct.
Stop relying on full `.get()` scans for totals; use aggregation or maintained counters so totals remain correct beyond the first page of history.

4. Complete or disable reminders.
Until real template IDs, real send calls, and authorization checks exist, the current reminder feature should not mark anything as sent.

5. Normalize server-side validation.
Add server guards for pagination, deleted-record access, allowed enums, and reminder invocation context so boundary behavior is enforced centrally rather than inferred from the page code.

6. Reduce unnecessary client round trips.
Remove the unused achievements-page `listItems` request, parallelize independent requests, and avoid duplicate initial-load fetches on the home page.

7. Align implementation with the design contract.
Either add the missing schema/state fields (`subscribeTaskStatus`, `expiredHandledAt`, optional archival handling) or revise `DESIGN.md` to the narrower implemented scope so future work is not built on a false baseline.
