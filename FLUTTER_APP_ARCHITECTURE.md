# Flutter App Architecture

## Goal

Define a concrete Flutter application structure for rebuilding this product as one Android/iOS codebase.

This document assumes:

- the product logic is defined in `FLUTTER_MIGRATION_PLAN.md`
- the backend contract is defined in `MOBILE_API_SPEC.md`

The architecture goal is not generic purity. It is:

- fast to build
- stable to evolve
- hard to break core product rules
- easy to migrate away from WeChat-specific infrastructure later

---

## Recommended Stack

Use:

- Flutter
- Dart
- `flutter_riverpod`
- `go_router`
- `dio`
- `freezed` + `json_serializable`
- `hive` or `isar`
- `firebase_messaging`
- `flutter_local_notifications`

Why this stack:

- Riverpod is a good fit for feature-scoped state and async data
- `go_router` is stable for app navigation and deep-link entry
- `dio` gives interceptors, retry hooks, and request tracing
- local storage is needed for drafts, cached summaries, and fallback UX
- remote + local notifications are both needed for reminder resilience

---

## Project Structure

Recommended structure:

```text
lib/
  main.dart
  bootstrap.dart

  app/
    app.dart
    router/
      app_router.dart
      route_names.dart
    theme/
      app_theme.dart
      app_colors.dart
      app_text_styles.dart

  core/
    api/
      api_client.dart
      api_error.dart
      api_result.dart
    logging/
      app_logger.dart
    storage/
      secure_store.dart
      local_store.dart
    notifications/
      notification_service.dart
      notification_models.dart
    analytics/
      analytics_service.dart
    utils/
      currency_format.dart
      time_format.dart
      validation.dart

  domain/
    enums/
    entities/
    repositories/
    usecases/

  data/
    dto/
    mappers/
    datasources/
      remote/
      local/
    repositories/

  features/
    app_shell/
    onboarding/
    auth/
    home/
    item_create/
    item_detail/
    item_judgment/
    achievements/
    settings/
    shared/
```

This is intentionally feature-first at the UI layer and domain-first at the business-rule layer.

---

## Layer Responsibilities

## 1. App Layer

Owns:

- app bootstrapping
- global routing
- theme
- app-level dependency wiring

Files:

- `app.dart`
- `app_router.dart`
- theme files

This layer should not know backend payload details.

---

## 2. Core Layer

Owns:

- HTTP client
- local storage primitives
- analytics service
- notification service
- logging
- shared formatting utilities

This layer is infrastructure only.

It should not contain product rules like cooldown recommendation scoring or item state transitions.

---

## 3. Domain Layer

Owns:

- item lifecycle rules
- decision semantics
- recommendation interpretation
- insight data contracts
- repository interfaces
- use cases

This is the layer that protects product logic from backend churn.

Examples:

- `CreateItemUseCase`
- `SubmitDecisionUseCase`
- `GetHomeFeedUseCase`
- `GetSavingsSummaryUseCase`
- `GetCooldownRecommendationUseCase`

If a backend changes from WeChat cloud functions to Firebase or Supabase, this layer should remain mostly unchanged.

---

## 4. Data Layer

Owns:

- DTO models from the HTTP API
- JSON serialization
- mapping DTOs to domain entities
- remote data sources
- local cache/draft data sources
- repository implementations

This layer translates:

- mobile API contract
- into domain entities

and vice versa.

---

## 5. Feature Layer

Owns:

- screens
- controllers/notifiers/providers
- feature-scoped widgets
- UI validation state
- orchestration of use cases

Each feature should expose:

- page/screen
- controller/provider
- view model if needed
- local widgets

Do not let screens talk directly to `dio` or raw JSON.

---

## Domain Model

Core domain entities should mirror the product, not the transport.

Recommended entities:

- `Item`
- `QuestionAnswer`
- `CooldownRecommendation`
- `CategoryInference`
- `CreationContext`
- `SavingsEvent`
- `SavingsSummary`
- `RecommendationStats`
- `TrendStats`
- `SourceInsight`
- `CategoryInsight`
- `CrossSignalInsight`
- `ContextInsight`
- `PrimaryInsight`

Recommended enums:

- `ItemStatus`
- `DecisionType`
- `SourceType`
- `ReminderStatus`
- `EntryMethod`
- `TimeBucket`
- `DayType`
- `LinkType`
- `CategoryCode`
- `RecommendationRiskLevel`
- `SavingsEventType`

---

## Repository Interfaces

Recommended domain repository interfaces:

```dart
abstract class ItemRepository {
  Future<PagedItems> listItems({
    ItemStatus? status,
    int page = 1,
    int pageSize = 20,
  });

  Future<Item> getItemDetail(String itemId);

  Future<CreateItemResult> createItem(CreateItemCommand command);

  Future<SubmitDecisionResult> submitDecision(
    String itemId,
    SubmitDecisionCommand command,
  );
}

abstract class SavingsRepository {
  Future<SavingsSummary> getSavingsSummary();

  Future<PagedSavingsEvents> listSavingsEvents({
    SavingsEventType? eventType,
    int page = 1,
    int pageSize = 20,
  });
}

abstract class DraftRepository {
  Future<ItemCreateDraft?> loadDraft();
  Future<void> saveDraft(ItemCreateDraft draft);
  Future<void> clearDraft();
}

abstract class ReminderRepository {
  Future<ReminderCapability> getReminderCapability();
  Future<void> registerPushPermission();
}
```

This keeps app code stable while the backend evolves.

---

## State Management

Use Riverpod with this rule:

- long-lived app state in providers
- feature orchestration in `Notifier` / `AsyncNotifier`
- ephemeral widget state remains local in widgets where possible

Recommended provider categories:

### App-scoped providers

- auth/session provider
- api client provider
- analytics provider
- notification service provider

### Feature providers

- home feed provider
- create item form provider
- item detail provider
- judgment provider
- achievements summary provider
- settings/reminder capability provider

### Derived providers

- pending items provider
- next action provider
- recommendation preview provider
- form validation provider

Do not use one giant global app store.

---

## Navigation Graph

Recommended routes:

```text
/
  /home
  /create
  /item/:itemId
  /item/:itemId/judgment
  /achievements
  /settings
  /onboarding
  /auth
```

Navigation rules:

- home is the main landing route after auth
- item detail is reachable from home and notifications
- judgment route must validate eligibility
- create route can accept optional prefill arguments
- reminder notifications should deep-link into `item/:itemId/judgment`

Recommended route extras:

- prefill title
- prefill price
- prefill source url
- prefill source type
- prefill autofill source
- entry method

---

## Feature Architecture

## Home

Responsibilities:

- fetch list items
- split into urgent / cooling / completed sections
- compute top action card
- allow pull-to-refresh

Recommended files:

```text
features/home/
  presentation/
    home_page.dart
    home_controller.dart
    widgets/
  domain/
    get_home_feed_usecase.dart
```

Do not make the page itself compute heavy grouping logic. Keep that in a controller or use case.

---

## Item Create

Responsibilities:

- restore and save draft
- manage required/optional fields
- show recommendation preview
- validate reflection answers
- submit create request

Recommended internal split:

- `ItemCreateFormState`
- `ItemCreateController`
- `ItemCreateDraft`
- `RecommendationPreviewCalculator`

Important rule:

client-side recommendation preview can exist for responsive UX, but backend remains the final authority when persisting recommendation metadata.

---

## Item Detail

Responsibilities:

- fetch item detail
- show countdown
- show recommendation/context summary
- route into judgment when eligible

Use a timer provider or ticker abstraction instead of embedding `Timer.periodic` directly in the widget tree.

---

## Item Judgment

Responsibilities:

- fetch eligibility state
- submit `NO_BUY` or `BUY`
- return result summary
- refresh dependent screens after decision

Important rule:

after decision submission, invalidate:

- home feed
- item detail
- savings summary
- savings events

This should happen centrally in the controller, not be left to ad hoc widget code.

---

## Achievements

Responsibilities:

- fetch `SavingsSummary`
- render primary insight first
- render secondary insight cards defensively
- handle sparse-state UX for new users

This page should accept partial payloads gracefully. New users will often have empty insight blocks.

---

## Settings

Responsibilities:

- notification permission state
- reminder capability diagnostics
- about/help/faq

This feature should talk to:

- `NotificationService`
- `ReminderRepository`

not directly to platform channels.

---

## Data Flow

Recommended request flow:

1. UI triggers controller action
2. controller calls domain use case
3. use case calls repository interface
4. repository implementation calls remote/local data source
5. DTOs map into domain entities
6. controller publishes UI state

Recommended write flow:

1. UI submits command object
2. controller validates view-level constraints
3. use case validates domain-level constraints
4. repository sends API request
5. result maps to domain response
6. dependent providers are invalidated/refreshed

---

## DTO Strategy

Use separate DTO classes for the API.

Do not reuse DTOs as UI models.

Recommended mapping direction:

- `ItemDto -> Item`
- `SavingsSummaryDto -> SavingsSummary`
- `CreateItemRequestDto <- CreateItemCommand`
- `SubmitDecisionRequestDto <- SubmitDecisionCommand`

This avoids backend contract leakage into widgets.

---

## Draft Persistence

The create flow needs local durability from day one.

Persist:

- title
- source type
- source url
- price
- desire level
- cooldown days
- need reason
- question answers
- autofill source
- entry method
- recommendation preview state if useful

Do not persist:

- server timestamps
- full remote item payloads

Recommended behavior:

- save on form changes with debounce
- restore on next app open
- clear after successful create

---

## Offline and Caching Strategy

Mobile v1 does not need full offline-first support.

Recommended approach:

- cache last home feed snapshot
- cache last savings summary
- cache item-create draft locally
- show stale data with explicit refresh behavior

Do not attempt complex multi-record sync in the first milestone.

---

## Notifications Architecture

Recommended design:

### Remote notifications

Use:

- FCM for Android
- APNs via Firebase for iOS

### Local notifications

Use:

- local scheduled fallback for item expiry when possible

### Notification payload contract

At minimum:

```json
{
  "type": "item_expired",
  "itemId": "item_xxx",
  "targetRoute": "/item/item_xxx/judgment"
}
```

### Handling rules

- foreground: show in-app banner or dialog
- background tap: deep-link to judgment page
- terminated launch: router consumes pending notification payload

---

## Share and Paste Entry Points

Since mobile cannot rely on WeChat clipboard interception, define explicit capture channels.

Recommended order:

1. in-app paste detection on create page
2. Android share intent
3. deep-link product import
4. iOS share extension later

These should all normalize into one `CreatePrefillInput` model.

```dart
class CreatePrefillInput {
  final String? title;
  final double? price;
  final String? sourceUrl;
  final SourceType? sourceType;
  final String? autofillSource;
  final EntryMethod entryMethod;
}
```

---

## Error Handling Strategy

Use typed failures.

Recommended categories:

- auth failure
- validation failure
- network failure
- backend rejection
- empty state
- unknown failure

UI rule:

- validation errors should be inline where possible
- network/backend failures should use page-level error UI or toasts depending on severity

Do not collapse all failures into one generic message.

---

## Analytics

Track the product loop, not vanity clicks.

Recommended events:

- create_started
- create_autofill_detected
- create_submitted
- recommendation_shown
- recommendation_accepted
- recommendation_overridden
- item_entered_judgment
- decision_submitted_no_buy
- decision_submitted_buy
- reminder_opened
- insight_viewed

Recommended event properties:

- sourceType
- entryMethod
- recommendationRiskLevel
- cooldownDays
- categoryCode

---

## Testing Strategy

### Unit tests

Test:

- mappers
- use cases
- recommendation preview logic
- item grouping logic
- route guards

### Widget tests

Test:

- create form validation
- recommendation panel states
- home action card rendering
- achievements empty state vs populated state

### Integration tests

Test:

- create item flow
- decision flow
- notification deep-link flow

Do not depend on only manual testing for the create/judgment loop.

---

## Release Phases

### Mobile Milestone 1

Ship:

- home
- create
- detail
- judgment
- savings summary basics
- draft persistence

Skip:

- OCR
- advanced reminder delivery
- full insight card set
- share extension

### Mobile Milestone 2

Add:

- richer achievements
- reminder integration
- deeper prefill/import flows

### Mobile Milestone 3

Add:

- OCR
- stronger insight ranking
- refined onboarding

---

## Non-Goals For V1

Do not overbuild:

- multi-account collaboration
- complex offline sync
- chat/social features
- native Android and iOS divergence
- backend rewrite plus app rewrite in the same first sprint

---

## Immediate Next Steps

1. Scaffold the Flutter repo.
2. Define domain entities and enums first.
3. Implement repository interfaces against mocked data.
4. Build the create/home/judgment loop with fake API responses.
5. Add the real API adapter only after the UI flow feels right.
