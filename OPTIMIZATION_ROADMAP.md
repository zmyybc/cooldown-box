# User-Side Optimization Roadmap

## Goal

Optimize the product from the user's point of view:

- reduce manual input
- reduce missed decisions
- make the app more helpful at the moment of temptation
- make progress feel visible and motivating

This roadmap is based on the current implementation in:

- `app.js`
- `pages/home/index.js`
- `pages/item-create/index.js`
- `pages/item-judgment/index.js`
- `pages/achievements/index.js`
- `cloudfunctions/parseProductFromUrl`
- `cloudfunctions/extractFromImage`
- `cloudfunctions/sendExpiryReminder`

## Priority Framework

Use this order:

1. High impact, low-medium effort
2. High impact, medium-high effort
3. Medium impact, low effort
4. Medium impact, medium effort

The reason is simple: the app's main user value comes from interception, decision follow-through, and behavior feedback. Nice-to-have polish should not come first.

---

## Progress Snapshot

### Implemented in current round

- P0 partially implemented
  - stronger clipboard link matching
  - stronger URL parsing fallback
  - create page autofill banner and source context
  - manual paste flow now calls link parser
- P1 partially implemented
  - reminder state machine improved
  - reminder capability probe added
  - settings page now reflects real reminder readiness
  - batch and single reminder processing paths added
- P2 largely implemented
  - home page now prioritizes `PENDING_JUDGMENT`
  - action card added
  - list split into urgent / cooling / completed sections
- P4 started
  - recommendation analytics added to summary aggregation
  - achievements page now shows a first behavior-insight card

### Still pending from Phase 1

- real OCR provider integration
- real reminder template configuration
- scheduled reminder triggering in production

---

## P0: Improve Auto-Fill Quality

### Why this matters

The current interception flow is the product's strongest hook, but the user still often lands in a form that requires manual cleanup. That weakens the "save me from impulse buying" promise.

### Current code areas

- `app.js`: clipboard interception and routing
- `pages/item-create/index.js`: form prefill and OCR entry
- `cloudfunctions/parseProductFromUrl/index.js`: URL parsing
- `cloudfunctions/extractFromImage/index.js`: screenshot OCR placeholder

### User pain

- user copies a product link
- app detects it
- app still cannot reliably fill title and price
- screenshot import exists but does not truly recognize product details

### Recommended work

1. Upgrade URL parsing quality per platform.
2. Expand supported platforms and short-link handling.
3. Implement real OCR instead of placeholder partial success.
4. Add confidence-aware prefill:
   - fill what is reliable
   - clearly mark uncertain fields for review
5. Preserve the intercepted source context so the create page feels automatic, not manual.

### Suggested implementation tasks

- Improve extractor logic in `cloudfunctions/parseProductFromUrl/index.js`
  - handle short links and redirect-like URL patterns
  - extract more query parameter variants for name and price
  - normalize platform output more consistently
- Implement a real OCR provider in `cloudfunctions/extractFromImage/index.js`
  - start with one provider only
  - return `title`, `price`, `platform`, and a confidence field
- Update `pages/item-create/index.js`
  - surface "auto-filled from link" or "auto-filled from screenshot"
  - visually mark missing fields that need confirmation

### Impact

High impact, medium effort.

### Success metrics

- lower manual edits on create screen
- higher conversion from intercepted link to saved item
- lower abandonment on item creation

### Progress

- Done:
  - broader platform and short-link matching in `app.js`
  - fallback extraction for title/price/item ID in `cloudfunctions/parseProductFromUrl/index.js`
  - autofill banner and source visibility in `pages/item-create/`
  - clipboard paste flow now attempts server-side parsing
- Remaining:
  - real OCR service in `cloudfunctions/extractFromImage/index.js`
  - confidence scoring and stronger incomplete-field guidance

---

## P1: Make Reminders Actually Work

### Why this matters

A cooling-off product fails if the user forgets to come back when the decision moment arrives.

### Current code areas

- `pages/settings/index.js`: subscription permission
- `cloudfunctions/syncExpiredItems/index.js`: status transition
- `cloudfunctions/sendExpiryReminder/index.js`: reminder stub

### User pain

- user saves an item
- waiting period ends
- no effective re-entry trigger exists
- user forgets the item, or never finishes the judgment loop

### Recommended work

1. Configure real subscription templates.
2. Add controlled scheduled triggering for expiry reminders.
3. Track reminder state per item.
4. Prevent duplicate or noisy reminders.
5. Make reminder tap land directly in judgment flow.

### Suggested implementation tasks

- Finish `cloudfunctions/sendExpiryReminder/index.js`
  - use real template IDs
  - send only for `PENDING_JUDGMENT`
  - persist `lastReminderAt` and send status
- Add scheduled execution around `syncExpiredItems`
  - first transition item state
  - then queue/send reminder
- Update `pages/settings/index.js`
  - explain the benefit of reminders more clearly
  - show whether reminders are truly active, not just permission available

### Impact

High impact, medium effort.

### Success metrics

- higher judgment completion rate
- shorter delay between expiry and final decision
- lower number of stale `PENDING_JUDGMENT` items

### Progress

- Done:
  - `createItem` now initializes reminder state as `COOLING`
  - `syncExpiredItems` now promotes reminder state to `PENDING`
  - `sendExpiryReminder` now supports probe, batch mode, scheduled mode, send-state persistence, and retry/config-missing tracking
  - reminder retries now use backoff with next-attempt timestamps
  - reminder template field names are now configurable via environment variables
  - settings page now exposes whether reminder delivery is actually configured
  - settings page now exposes pending and retry reminder diagnostics
- Remaining:
  - inject real template ID in deployment environment
  - validate field schema against real WeChat subscription template
  - add a real scheduler or cron-style trigger in production

---

## P2: Redesign Home Around "What Needs Action Now"

### Why this matters

Users do not open the app to browse archived objects. They open it to know what needs attention now.

### Current code areas

- `pages/home/index.js`
- related WXML/WXSS under `pages/home/`

### User pain

- pending decisions are not treated as the primary action
- cooling items and completed items compete visually with urgent tasks
- the app feels like a list, not a decision assistant

### Recommended work

1. Put `PENDING_JUDGMENT` items first.
2. Add a top summary block:
   - items waiting for decision
   - total cooling items
   - amount already saved
3. Add one-tap CTAs for urgent items.
4. Visually separate:
   - waiting for judgment
   - cooling
   - completed history
5. Consider a compact "today's decision" card at the top.

### Suggested implementation tasks

- Update `pages/home/index.js`
  - split display groups by status
  - compute a "needs action now" section
- Update home templates/styles
  - give pending items stronger contrast and action affordance
- Optionally extend `listItems`
  - return grouped sections or more complete summary data

### Impact

High impact, low-medium effort.

### Success metrics

- faster navigation into judgment
- more judgments completed per visit
- stronger user understanding of current priorities

### Progress

- Done:
  - home now fetches savings summary alongside item list
  - top action card added
  - `PENDING_JUDGMENT` items surfaced first
  - list split into urgent / cooling / completed sections
- Remaining:
  - optional empty-state copy tuning
  - optional stronger CTA styling after real-device review

---

## P3: Smarter Cool-Down Recommendations

### Why this matters

The app currently asks the user to choose the cooling period manually, but users often do not know what delay is appropriate.

### Current code areas

- `pages/item-create/index.js`
- `cloudfunctions/createItem/index.js`

### User pain

- same fixed options for very different purchase situations
- no guidance for high-risk impulse cases
- the product records choices rather than actively steering better ones

### Recommended work

1. Suggest a default cooldown based on:
   - price
   - desire level
   - source type
   - possibly category or repeat behavior later
2. Explain the recommendation in plain language.
3. Keep user override, but nudge toward safer defaults.

### Suggested implementation tasks

- Add a recommendation helper on the create page
- Recompute suggestion when `price` or `desireLevel` changes
- Show copy such as:
  - "This looks like a high-desire purchase, recommend 7 days"
- Persist whether user accepted or overrode the recommendation for later analytics

### Impact

Medium-high impact, low effort.

### Success metrics

- increased average cooldown for high-risk purchases
- higher no-buy conversion for expensive items
- better user-reported sense of guidance

### Progress

- Done:
  - create page now computes a first-version recommendation from price, desire level, source type, and clipboard interception context
  - recommended cooldown auto-applies until the user manually overrides it
  - recommendation copy and reasons are shown in the UI
  - recommendation UI now exposes risk score and risk level
  - create payload now stores recommendation metadata, whether the user accepted it, and the input snapshot used to compute it
- Remaining:
  - tune recommendation thresholds with real-world usage
  - add more signals such as category, repeated temptation, or historical behavior

---

## P4: Upgrade Savings Feedback Into Behavioral Insight

### Why this matters

Achievements are useful, but users need insight, not just celebration.

### Current code areas

- `pages/achievements/index.js`
- `cloudfunctions/getSavingsSummary/index.js`
- `cloudfunctions/listSavingsEvents/index.js`
- `cloudfunctions/submitDecision/index.js`

### User pain

- milestone badges are passive
- users cannot easily tell what patterns drive their spending
- the app says "you saved money" but not "here is how you tend to overspend"

### Recommended work

1. Add monthly and weekly summaries.
2. Show top saved categories or source types.
3. Show largest avoided purchases.
4. Add behavior framing:
   - "electronics are your highest-risk category"
   - "late-night link captures lead to more no-buy outcomes"
5. Add streaks only if they reinforce healthy behavior and do not create noise.

### Suggested implementation tasks

- Extend data captured in `savings.meta`
- Add aggregate queries to `getSavingsSummary`
- Update achievements page to show insights before badges

### Impact

Medium impact, medium effort.

### Success metrics

- improved repeat engagement with achievements page
- better user recall of savings patterns
- stronger retention through self-awareness

### Progress

- Done:
  - `getSavingsSummary` now aggregates recommendation adoption and override behavior
  - high-risk recommendation outcomes are now summarized
  - achievements page now surfaces a first insight card instead of only milestones
  - recent 7-day and 30-day savings trends are now summarized
  - source-platform insight is now surfaced from existing savings metadata
  - item creation now writes lightweight category inference metadata
  - savings events now carry category and recommendation-risk metadata for aggregation
  - category-based insight is now surfaced on the achievements page
  - achievements page now ranks the top saved categories
  - recommendation effectiveness is now compared between accepted and overridden suggestions
  - cross-signal insight is now surfaced for source/category and risk/category combinations
  - item creation now captures richer trigger context at input time
  - trigger-scene insight is now surfaced for time bucket and entry method
  - the achievements page now ranks one primary takeaway across the strongest signals
- Remaining:
  - weekly/monthly trend breakdowns
  - stronger narrative ranking of the user's main impulse patterns

---

## P5: Reduce Create-Flow Friction

### Why this matters

Even with better parsing, the form should still feel light.

### Current code areas

- `pages/item-create/index.js`
- create page WXML/WXSS

### Recommended work

1. Collapse optional fields by default.
2. Preserve draft state if the user leaves mid-flow.
3. Auto-focus next missing field.
4. Add clearer validation around the three reflection questions.
5. Consider quick-answer chips for common responses.

### Impact

Medium impact, low-medium effort.

### Progress

- Done:
  - create page now restores the latest local draft
  - leaving the page now persists in-progress input
  - optional fields can now be collapsed
  - the three reflection questions now offer quick-answer chips
  - the form now auto-focuses the next missing field
  - reflection answers now show clearer validation hints

---

## P6: Add Lightweight Re-Engagement and Review Loops

### Why this matters

Users benefit from periodic reflection, not only per-item judgment.

### Recommended work

1. Weekly summary card on home:
   - how much saved this week
   - how many purchases avoided
2. Monthly review:
   - biggest avoided purchase
   - most frequent source platform
   - pending decisions still unresolved
3. Gentle cleanup prompts for stale items.

### Impact

Medium impact, medium effort.

---

## Recommended Execution Order

### Phase 1

- P0 Improve Auto-Fill Quality
- P1 Make Reminders Actually Work
- P2 Redesign Home Around Action

### Phase 2

- P3 Smarter Cool-Down Recommendations
- P5 Reduce Create-Flow Friction

### Phase 3

- P4 Upgrade Savings Feedback
- P6 Add Review Loops

---

## Fast Wins

These are the best short-term wins with strong user impact:

1. Put pending-judgment items at the top of home.
2. Improve URL parsing for title and price.
3. Turn reminder scaffolding into a working notification flow.
4. Add recommended cooldown defaults on create page.
5. Show a stronger "needs decision now" summary on app open.

---

## What Not To Prioritize Yet

Do not prioritize these before the above:

- adding many new badge types
- broad visual polish without flow improvement
- expanding settings surface area
- complex social or sharing mechanics
- browser-extension polish before Mini Program core loop is strong

These are secondary because they do not solve the main user problem: resisting and resolving impulse purchases with low friction.

---

## Product Principle

If a user copies a tempting product link, the app should feel like it immediately takes over the hard part:

- recognize the product
- save most fields automatically
- choose a sensible delay
- remind the user at the right time
- help them make a final decision
- show them what they learned from the pattern

Any roadmap item that does not strengthen one of those steps is lower priority.
