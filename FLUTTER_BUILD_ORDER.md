# Flutter Build Order

## Goal

Turn the Flutter migration plan into a practical implementation sequence.

This document answers:

- what to build first
- what to delay
- what each milestone must prove
- what can be reused from the current Mini Program

The priority is simple:

1. prove the core cool-down loop works on mobile
2. avoid rebuilding too many systems at once
3. keep backend migration optional in the first mobile milestone

---

## Build Principles

Use these rules during implementation:

1. Build the product loop before platform polish.
2. Use mocked data before real API integration.
3. Keep the Mini Program live while mobile is immature.
4. Do not combine backend rewrite and app rewrite in the same first sprint.
5. Treat reminders as milestone 2, not milestone 1.

---

## Scope Order

Build in this order:

1. app shell
2. domain models
3. mocked repositories
4. create flow
5. home flow
6. item detail and judgment
7. real API adapter
8. achievements basics
9. reminders
10. OCR and advanced import

This order preserves the product’s real value:

- capture temptation
- hold it
- bring the user back
- force a decision
- show progress

---

## Milestone 0: Project Skeleton

### Objective

Create a Flutter project that is structurally ready, even before real product logic is wired in.

### Deliverables

- Flutter repo scaffold
- package structure from `FLUTTER_APP_ARCHITECTURE.md`
- app theme
- router
- Riverpod setup
- placeholder pages for:
  - home
  - create
  - detail
  - judgment
  - achievements
  - settings

### Definition of Done

- app launches on simulator/emulator
- navigation between placeholder routes works
- project can run on Android and iOS targets

### Do Not Build Yet

- real backend calls
- push notifications
- auth
- OCR

---

## Milestone 1: Domain and Mocked Core Loop

### Objective

Prove that the cool-down product loop works end to end in Flutter with fake data.

### Deliverables

- domain entities and enums
- repository interfaces
- in-memory/mock repository implementations
- create item form
- draft persistence
- cooldown recommendation preview
- item list with grouped sections
- item detail
- final judgment flow

### Pages Included

- home
- create
- item detail
- item judgment

### Definition of Done

- user can create a mock item
- item appears on home
- item can move from `COOLING` to `PENDING_JUDGMENT`
- user can submit `BUY` or `NO_BUY`
- home updates correctly after decision

### Why This Comes First

If this loop is weak, everything else is secondary.

---

## Milestone 2: Real API Integration

### Objective

Replace mocked repositories with the real mobile API adapter.

### Deliverables

- Dio API client
- DTO classes
- mappers
- repository implementations against `MOBILE_API_SPEC.md`
- remote error handling
- stale data refresh strategy

### Endpoints To Integrate First

- list items
- create item
- get item detail
- submit decision

### Definition of Done

- Flutter app reads real item data
- Flutter app creates real items
- Flutter app submits real decisions
- core loop works against real backend

### Keep Deferred

- savings events list
- advanced achievements UI
- reminders

---

## Milestone 3: Achievements and Insight Basics

### Objective

Bring over the behavior-feedback loop without blocking earlier shipping.

### Deliverables

- savings summary screen
- total saved amount
- saved count
- max single saved amount
- comparison text
- primary insight
- recommendation insight
- trend block

### Nice-to-Have But Not Required

- every secondary card from the Mini Program

### Definition of Done

- users can see meaningful savings feedback after decisions
- new-user empty state is handled well

---

## Milestone 4: Mobile-Native Capture Improvements

### Objective

Replace the Mini Program’s interception advantage with mobile-native entry points.

### Deliverables

- create-page paste detection
- Android share intent
- normalized prefill model
- route extras for import

### Later Additions

- deep links
- iOS share extension

### Definition of Done

- user can import a shopping link without manually retyping everything

---

## Milestone 5: Reminder System

### Objective

Rebuild the “come back and decide” loop in mobile-native form.

### Deliverables

- push permission flow
- local notification fallback
- reminder capability surface in settings
- notification deep-link into judgment page

### Recommended v1 Reminder Strategy

- local notification fallback first
- remote push second

This reduces backend dependency early.

### Definition of Done

- at least one reliable reminder path exists on mobile
- notification taps route into the correct item judgment screen

---

## Milestone 6: Advanced Insights and Import

### Objective

Bring over the richer product differentiation after the core loop is stable.

### Deliverables

- full achievements screen
- source insight
- category insight
- cross-signal insight
- context insight
- savings event history
- screenshot import flow
- OCR integration if available

### Definition of Done

- Flutter app matches or exceeds the Mini Program’s current insight depth

---

## Suggested Sprint Sequence

## Sprint 1

- scaffold Flutter app
- add router and theme
- define enums and entities
- create mock repositories

## Sprint 2

- build create flow
- add draft persistence
- build home grouping
- build detail page

## Sprint 3

- add judgment flow
- add provider invalidation strategy
- finish mock end-to-end loop

## Sprint 4

- integrate real item APIs
- add DTO mapping
- add error handling and loading states

## Sprint 5

- build achievements basics
- integrate savings summary API

## Sprint 6

- add mobile-native capture paths
- begin reminder integration

This is a better sequence than trying to “finish the whole app” at once.

---

## Reuse Map From Current Repo

### Reuse as-is conceptually

- item statuses
- decision rules
- recommendation metadata shape
- insight categories
- reminder state model

### Rebuild in Flutter

- page components
- route/navigation structure
- local draft storage
- UI feedback system

### Adapt through API layer

- `createItem`
- `listItems`
- `getItemDetail`
- `submitDecision`
- `getSavingsSummary`
- `listSavingsEvents`

---

## First Release Scope

The first release should include only what is necessary to validate the app version of the product.

### Include

- home
- create
- detail
- judgment
- basic savings summary
- local draft restore
- recommendation preview

### Exclude

- OCR
- full insight card set
- advanced reminder diagnostics
- deep category analytics
- iOS share extension

This keeps the first mobile release tight enough to ship.

---

## Main Risks To Watch

### Risk 1

Trying to recreate every Mini Program detail before shipping mobile.

### Risk 2

Letting API/DTO shapes leak directly into UI code.

### Risk 3

Building push/reminder infrastructure before the core create-to-judgment loop feels good.

### Risk 4

Over-investing in import automation before manual create flow is smooth.

---

## Exit Criteria Before Scaffolding

Before starting the real Flutter repo, these docs should exist:

- `FLUTTER_MIGRATION_PLAN.md`
- `MOBILE_API_SPEC.md`
- `FLUTTER_APP_ARCHITECTURE.md`
- `FLUTTER_BUILD_ORDER.md`

That baseline is now complete.

---

## Recommended Immediate Next Step

Scaffold the Flutter project in a new directory and implement:

1. app shell
2. route graph
3. domain enums/entities
4. mock repositories
5. create/home/judgment loop

That is the first point where planning should stop and code should begin.
