# Mobile API Spec

## Purpose

This document defines the platform-neutral contract for a future mobile app.

It is derived from the current Mini Program behavior, but it is written as a mobile-facing API spec rather than a WeChat cloud-function spec.

Use this as the contract for:

- Flutter app implementation
- backend gateway design
- future non-WeChat backend migration

This spec intentionally focuses on the core product loop first:

1. list items
2. create item
3. get item detail
4. submit decision
5. get savings summary
6. list savings events

---

## Transport Assumptions

Recommended transport:

- HTTPS JSON API

Recommended response envelope:

```json
{
  "success": true,
  "data": {},
  "message": ""
}
```

Error shape:

```json
{
  "success": false,
  "message": "Human-readable error message",
  "errorCode": "OPTIONAL_MACHINE_CODE"
}
```

Recommended auth:

- bearer token or session token

The mobile client should never depend on WeChat `openid` directly. Backend identity should be abstracted behind a normal authenticated user model.

---

## Shared Enums

### Item Status

- `COOLING`
- `PENDING_JUDGMENT`
- `NO_BUY_CONFIRMED`
- `BUY_CONFIRMED`

### Decision Type

- `NO_BUY`
- `BUY`

### Source Type

- `taobao`
- `jd`
- `xiaohongshu`
- `manual`
- `other`

### Reminder Status

- `COOLING`
- `PENDING`
- `RETRY_PENDING`
- `SENT`
- `CONFIG_MISSING`

### Entry Method

- `manual`
- `clipboard_intercept`
- `clipboard_paste`
- `screenshot`

### Time Bucket

- `late_night`
- `morning`
- `afternoon`
- `evening`

### Day Type

- `weekday`
- `weekend`

### Link Type

- `none`
- `short_link`
- `direct_link`

### Category Code

- `digital`
- `fashion`
- `beauty`
- `home`
- `fitness`
- `food`
- `hobby`
- `other`

### Recommendation Risk Level

- `low`
- `medium`
- `high`
- `unknown`

### Savings Event Type

- `NO_BUY_SAVED`
- `ACHIEVEMENT_UNLOCKED`

---

## Shared Models

### QuestionAnswer

```json
{
  "questionKey": "need_now",
  "questionText": "我真的需要它吗？",
  "answerText": "..."
}
```

### CooldownRecommendation

```json
{
  "recommendedDays": 5,
  "accepted": true,
  "score": 72,
  "riskLevel": "high",
  "riskLabel": "高风险",
  "text": "建议冷静 5 天",
  "reasons": ["价格偏高", "购买欲偏强"],
  "manuallySelected": false,
  "version": "v1",
  "inputs": {
    "price": 799,
    "desireLevel": 5,
    "sourceType": "xiaohongshu",
    "clipboardDetected": true,
    "entryMethod": "clipboard_intercept"
  }
}
```

### CategoryInference

```json
{
  "code": "digital",
  "label": "数码",
  "confidence": "high",
  "inferredFrom": "title_keywords"
}
```

### CreationContext

```json
{
  "entryMethod": "clipboard_intercept",
  "autofillSource": "url_parser",
  "clipboardDetected": true,
  "timeBucket": "evening",
  "dayType": "weekday",
  "linkType": "short_link",
  "sourceHost": "m.tb.cn"
}
```

### Item

```json
{
  "id": "item_xxx",
  "title": "AirPods Pro",
  "sourceType": "taobao",
  "sourceUrl": "https://m.tb.cn/...",
  "price": 1399,
  "currency": "CNY",
  "desireLevel": 5,
  "cooldownDays": 5,
  "cooldownStartAt": "2026-04-08T12:00:00.000Z",
  "cooldownEndAt": "2026-04-13T12:00:00.000Z",
  "status": "COOLING",
  "needReason": "想提升通勤幸福感",
  "questionAnswers": [],
  "clipboardDetected": true,
  "categoryInference": {},
  "cooldownRecommendation": {},
  "creationContext": {},
  "subscribeTaskStatus": "COOLING",
  "decision": null,
  "decisionAt": null,
  "savedAmount": null,
  "actualBuyPrice": null,
  "createdAt": "2026-04-08T12:00:00.000Z",
  "updatedAt": "2026-04-08T12:00:00.000Z"
}
```

### Savings Event

```json
{
  "id": "saving_xxx",
  "itemId": "item_xxx",
  "eventType": "NO_BUY_SAVED",
  "amount": 1399,
  "currency": "CNY",
  "accumulatedSavedAmount": 5200,
  "achievementCode": null,
  "achievementTitle": null,
  "achievementDesc": null,
  "milestoneAmount": null,
  "createdAt": "2026-04-13T12:00:00.000Z",
  "meta": {
    "desireLevel": 5,
    "sourceType": "taobao",
    "cooldownDays": 5,
    "categoryCode": "digital",
    "categoryLabel": "数码",
    "recommendationRiskLevel": "high",
    "recommendationAccepted": true,
    "entryMethod": "clipboard_intercept",
    "autofillSource": "url_parser",
    "timeBucket": "evening",
    "dayType": "weekday",
    "linkType": "short_link",
    "sourceHost": "m.tb.cn"
  }
}
```

### Savings Event List Response

```json
{
  "events": [],
  "total": 0
}
```

---

## Endpoint Spec

## 1. List Items

### Endpoint

- `GET /v1/items`

### Query Params

- `status`: optional `ItemStatus`
- `page`: optional integer, default `1`
- `pageSize`: optional integer, default `20`, max `50`

### Response

```json
{
  "success": true,
  "data": {
    "items": [],
    "total": 42,
    "page": 1,
    "pageSize": 20,
    "summary": {
      "coolingCount": 8,
      "pendingCount": 2
    }
  }
}
```

### Notes

- sort by `createdAt desc`
- only return non-deleted items

---

## 2. Create Item

### Endpoint

- `POST /v1/items`

### Request Body

```json
{
  "title": "AirPods Pro",
  "sourceType": "taobao",
  "sourceUrl": "https://m.tb.cn/...",
  "price": 1399,
  "desireLevel": 5,
  "cooldownDays": 5,
  "recommendedCooldownDays": 5,
  "acceptedRecommendedCooldown": true,
  "cooldownRecommendationScore": 72,
  "cooldownRecommendationRiskLevel": "high",
  "cooldownRecommendationRiskLabel": "高风险",
  "cooldownRecommendationText": "建议冷静 5 天",
  "cooldownRecommendationReasons": ["价格偏高", "购买欲偏强"],
  "cooldownManuallySelected": false,
  "cooldownRecommendationVersion": "v1",
  "autofillSource": "url_parser",
  "entryMethod": "clipboard_intercept",
  "needReason": "想提升通勤幸福感",
  "clipboardDetected": true,
  "questionAnswers": [
    { "answerText": "现在不是必需品" },
    { "answerText": "可以买，但会压缩本月预算" },
    { "answerText": "很可能后悔冲动下单" }
  ]
}
```

### Validation Rules

- `title` required
- `price` must be `> 0` and `<= 999999`
- `desireLevel` must be `1..5`
- `cooldownDays` must be `3..7`
- exactly 3 question answers required
- each answer must be non-empty

### Response

```json
{
  "success": true,
  "data": {
    "itemId": "item_xxx",
    "status": "COOLING",
    "cooldownEndAt": "2026-04-13T12:00:00.000Z"
  }
}
```

### Server-Side Responsibilities

- normalize `sourceType`
- infer `categoryInference`
- generate `creationContext`
- store `cooldownRecommendation`
- initialize:
  - `status = COOLING`
  - `subscribeTaskStatus = COOLING`

---

## 3. Get Item Detail

### Endpoint

- `GET /v1/items/{itemId}`

### Response

```json
{
  "success": true,
  "data": {
    "item": {}
  }
}
```

### Error Cases

- item not found
- unauthorized
- deleted item

---

## 4. Submit Decision

### Endpoint

- `POST /v1/items/{itemId}/decision`

### Request Body

```json
{
  "decision": "NO_BUY",
  "actualBuyPrice": null
}
```

For `BUY`:

```json
{
  "decision": "BUY",
  "actualBuyPrice": 1299
}
```

### Rules

- only allow decision from `PENDING_JUDGMENT`
- if already decided, return current processed result
- if still `COOLING`, reject
- operation must be idempotent for `NO_BUY_SAVED`

### NO_BUY Response

```json
{
  "success": true,
  "data": {
    "itemStatus": "NO_BUY_CONFIRMED",
    "savedAmount": 1399,
    "achievementUnlocked": [],
    "totals": {
      "totalSavedAmount": 5200,
      "savedCount": 14
    }
  }
}
```

### BUY Response

```json
{
  "success": true,
  "data": {
    "itemStatus": "BUY_CONFIRMED",
    "savedAmount": 0,
    "achievementUnlocked": []
  }
}
```

### Server-Side Responsibilities

- transactionally update item status
- create `NO_BUY_SAVED` event when applicable
- unlock milestone achievements when thresholds are reached
- copy item metadata into savings event `meta`

---

## 5. Get Savings Summary

### Endpoint

- `GET /v1/savings/summary`
- `GET /v1/savings/events`

### Response

```json
{
  "success": true,
  "data": {
    "totalSavedAmount": 5200,
    "savedCount": 14,
    "maxSingleSavedAmount": 1399,
    "comparisonText": "相当于一台新手机",
    "latestAchievements": [],
    "recommendationStats": {},
    "trendStats": {},
    "sourceInsight": {},
    "categoryInsight": {},
    "crossSignalInsight": {},
    "contextInsight": {},
    "primaryInsight": {}
  }
}
```

### Summary Payload Blocks

#### recommendationStats

Should include:

- `acceptedCount`
- `overriddenCount`
- `acceptanceRate`
- `highRiskCount`
- `highRiskNoBuyRate`
- `acceptedNoBuyRate`
- `overriddenNoBuyRate`
- `insightText`

#### trendStats

Should include:

- `last7DaysSavedAmount`
- `last30DaysSavedAmount`
- `last7DaysSavedCount`
- `last30DaysSavedCount`
- `trendText`

#### sourceInsight

Should include:

- `topSourceType`
- `topSourceLabel`
- `topSourceSavedAmount`
- `topSourceSavedCount`
- `sourceInsightText`

#### categoryInsight

Should include:

- `topCategoryCode`
- `topCategoryLabel`
- `topCategorySavedAmount`
- `topCategorySavedCount`
- `topCategories`
- `categoryInsightText`

#### crossSignalInsight

Should include:

- `topSourceCategoryKey`
- `topSourceCategoryLabel`
- `topSourceCategorySavedAmount`
- `topSourceCategorySavedCount`
- `topRiskCategoryKey`
- `topRiskCategoryLabel`
- `topRiskCategorySavedAmount`
- `topRiskCategorySavedCount`
- `crossSignalText`

#### contextInsight

Should include:

- `topTimeBucket`
- `topTimeBucketLabel`
- `topTimeBucketSavedAmount`
- `topEntryMethod`
- `topEntryMethodLabel`
- `topEntryMethodSavedCount`
- `contextInsightText`

#### primaryInsight

Should include:

- `code`
- `title`
- `badge`
- `summary`

### Notes

- this endpoint is the main payload for the achievements page
- mobile clients should render defensively because some blocks may be empty for new users

---

## 6. List Savings Events

### Endpoint

- `GET /v1/savings/events`

### Query Params

- `eventType`: optional `SavingsEventType`
- `page`: optional integer, default `1`
- `pageSize`: optional integer, default `20`, max `50`

### Response

```json
{
  "success": true,
  "data": {
    "events": [],
    "total": 25,
    "page": 1,
    "pageSize": 20
  }
}
```

---

## Recommended Mobile Client Models

At minimum, Flutter should define:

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

---

## Recommended Backend Adaptation Layer

The mobile backend should adapt current cloud functions into this shape.

### Keep during transition

- current item statuses
- current savings event types
- current recommendation metadata
- current insight payload concepts

### Remove from mobile-facing contract

- WeChat-only auth assumptions
- Mini Program page-specific response quirks
- cloud-function naming as the public API design

---

## Open Decisions

These should be decided before Flutter implementation starts:

1. Will mobile v1 call a gateway over the existing cloud functions, or replace backend storage directly?
2. What auth model replaces WeChat identity?
3. Will reminder delivery in mobile v1 be:
   - push only
   - local notification only
   - or push + local fallback?
4. Will mobile v1 support screenshot OCR immediately, or keep it behind a feature flag?

---

## Recommended Next Artifact

After this spec, the next useful document is:

- `FLUTTER_APP_ARCHITECTURE.md`

That should define:

- package layout
- state management boundaries
- repository interfaces
- API client contracts
- navigation graph
- notification integration points
