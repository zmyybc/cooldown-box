# Flutter Migration Plan

## Goal

Turn the current WeChat Mini Program into one real mobile app codebase for:

- Android
- iOS

without rebuilding the product twice.

The recommendation is:

1. keep the Mini Program as the live product
2. rebuild the app in Flutter
3. keep business rules aligned during migration
4. move users only after the core loop is stable on mobile

---

## Why Flutter

For this repo, Flutter is the strongest fit because:

- one codebase ships to both Android and iOS
- the current WXML/WXSS UI will need a rewrite anyway
- the product depends on guided flows, stateful interaction, and strong UI feedback
- Flutter gives tighter UI control than trying to preserve Mini Program patterns in a native rewrite

Not recommended first:

- separate native Android + iOS apps
- a direct UI-port mindset

The current UI should be re-designed for mobile app conventions, not copied screen-for-screen.

---

## What To Reuse

The reusable assets in this repo are mostly product logic and data design.

### Reuse directly as product spec

- item lifecycle
  - `COOLING`
  - `PENDING_JUDGMENT`
  - `NO_BUY_CONFIRMED`
  - `BUY_CONFIRMED`
- cooldown recommendation rules
- achievement and insight concepts
- reminder state machine
- create-flow structure and question design
- metrics already defined in `getSavingsSummary`

### Reuse with rewrite

- `cloudfunctions/createItem`
- `cloudfunctions/submitDecision`
- `cloudfunctions/getSavingsSummary`
- `cloudfunctions/sendExpiryReminder`

These can remain as backend logic for a first migration phase, but the Flutter app will need a new client layer.

### Rewrite completely

- Mini Program pages under `pages/`
- `app.js`
- WeChat-specific clipboard interception
- WeChat subscription message permission flow

---

## Target Architecture

Recommended Flutter structure:

```text
lib/
  app/
    app.dart
    router.dart
    theme/
  core/
    api/
    error/
    models/
    storage/
    utils/
  features/
    home/
    item_create/
    item_detail/
    item_judgment/
    achievements/
    settings/
  domain/
    entities/
    repositories/
    usecases/
  data/
    repositories/
    datasources/
```

Recommended technical choices:

- state: `Riverpod`
- routing: `go_router`
- networking: `dio`
- local persistence: `Hive` or `Isar`
- notifications: `firebase_messaging` or OneSignal
- analytics: Firebase Analytics or PostHog

If you want a stricter clean architecture, keep domain rules isolated from API details from day one.

---

## Screen Mapping

Current Mini Program screens map cleanly into Flutter features:

### Home

Current source:

- `pages/home/`

Flutter target:

- urgent decision section
- cooling section
- completed/history section
- top action card

### Item Create

Current source:

- `pages/item-create/`

Flutter target:

- form with draft recovery
- recommendation panel
- optional fields collapse
- quick-answer chips
- stronger validation states

### Item Detail

Current source:

- `pages/item-detail/`

Flutter target:

- live countdown
- summary of recommendation and context
- entry into judgment when eligible

### Item Judgment

Current source:

- `pages/item-judgment/`

Flutter target:

- clear dual decision action
- outcome summary
- write-back to savings and insights

### Achievements

Current source:

- `pages/achievements/`

Flutter target:

- primary insight
- recommendation effectiveness
- category insight
- cross-signal insight
- trigger-scene insight
- trend summary

### Settings

Current source:

- `pages/settings/`

Flutter target:

- notification permission state
- reminder diagnostics
- FAQ/about/help

---

## Backend Strategy

Best migration path:

1. keep existing cloud functions during the first Flutter version
2. expose them through a mobile-friendly API layer
3. migrate backend only after the app flow is stable

### Short-term backend option

Keep the current cloud functions and call them through:

- a thin HTTPS gateway
- or a BFF layer that translates mobile auth and request formats

This is the fastest way to avoid rewriting product logic and backend logic at the same time.

### Medium-term backend option

Move to a backend that is not WeChat-specific:

- Firebase
- Supabase
- or a small custom backend

Recommended first target:

- Auth
- items collection
- savings collection
- reminder scheduler
- analytics events

Do not migrate backend and frontend in the same first milestone unless there is a strong platform constraint.

---

## Major Platform Differences

These parts need explicit redesign because they depend on WeChat behavior today.

### Clipboard interception

Mini Program strength:

- app-level clipboard checks in `app.js`

Flutter reality:

- no equivalent always-on interception flow by default
- use manual paste detection, share intents, and deep links instead

Recommended replacement:

- Android share target
- iOS share extension later
- in-app paste suggestion when opening create flow

### Reminders

Mini Program today:

- WeChat subscription template model

Flutter replacement:

- push notifications via FCM/APNs
- local notifications as fallback

### Auth

Mini Program today:

- WeChat identity

Flutter replacement:

- phone login
- email magic link
- Apple sign-in
- Google sign-in

Choose one simple auth path first. Do not overbuild account systems early.

---

## Migration Phases

### Phase A: Stabilize Product Rules

Before writing Flutter:

- freeze the item lifecycle
- freeze recommendation metadata shape
- freeze insight summary payload shape
- document reminder states and transitions

Deliverable:

- product/domain spec extracted from current repo

### Phase B: Build Flutter MVP Shell

Build:

- app shell
- navigation
- home
- create
- detail
- judgment
- achievements
- settings

Use mocked local data first so mobile UI iteration is fast.

Deliverable:

- mobile UI flow with fake data

### Phase C: Connect Real Backend

Connect:

- create item
- list items
- get item detail
- submit decision
- get savings summary

Keep reminders and OCR behind feature flags if needed.

Deliverable:

- end-to-end real data flow

### Phase D: Replace WeChat-Only Features

Implement:

- push notification permissions
- reminder delivery
- share-intent item capture
- deep-link into item create flow

Deliverable:

- mobile-native re-entry loop

### Phase E: Store Readiness

Complete:

- app icon
- onboarding
- privacy copy
- crash monitoring
- analytics
- release build pipeline

Deliverable:

- TestFlight + Android internal testing

---

## Priority Order

Do the migration in this order:

1. create a domain model and API contract
2. build the Flutter create/home/judgment loop
3. connect real backend
4. add achievements and insights
5. add reminders
6. add screenshot import / OCR

This order protects the product’s core value:

- capture temptation
- wait
- return
- decide
- feel progress

---

## Data Model To Preserve

At minimum, the Flutter app should preserve these fields:

- item title
- price
- source type
- source url
- cooldown days
- cooldown end time
- item status
- desire level
- question answers
- recommendation metadata
- category inference metadata
- creation context
- reminder state

For savings/insight events, preserve:

- event type
- amount
- item id
- category metadata
- recommendation metadata
- entry context metadata

This is what keeps the current insight layer working.

---

## Biggest Risks

### Risk 1: Rebuilding too much at once

Avoid:

- rewriting backend
- redesigning product rules
- changing notifications
- and changing UI

all in the same milestone.

### Risk 2: Losing the interception advantage

The Mini Program has a strong clipboard-based entry. A mobile app must replace this with:

- share intent
- paste suggestion
- deep links

or the product will feel weaker.

### Risk 3: Weak reminder follow-through

Push permission UX is fragile. Reminder infrastructure must be treated as core product work, not later polish.

---

## Suggested First Milestone

Build a Flutter MVP that supports:

- item list
- create item manually
- cooldown recommendation
- item judgment
- savings summary

Skip in milestone 1:

- OCR
- advanced insights
- fully automated capture
- production reminder delivery

The first proof should be:

"A user can complete the full cool-down loop on Android and iOS from one codebase."

---

## Definition Of Success

The migration is successful when:

- one Flutter codebase ships to Android and iOS
- the core cool-down loop is complete end to end
- recommendation metadata still works
- insights still have usable data inputs
- reminders have a non-WeChat replacement path
- the Mini Program can be retired without losing the main product value

---

## Immediate Next Steps

1. Create a platform-neutral domain spec from the current Mini Program.
2. Define the API contract for:
   - list items
   - create item
   - get item detail
   - submit decision
   - get savings summary
3. Scaffold a Flutter app shell.
4. Rebuild the create/home/judgment loop first.
5. Decide whether the first mobile backend will keep the current cloud functions or sit behind a gateway.
