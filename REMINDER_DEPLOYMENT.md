# Reminder Deployment

This project’s reminder code is ready for deployment, but real reminder delivery still depends on environment configuration and a production scheduler.

## Required Env Vars

Configure these for the `sendExpiryReminder` cloud function:

- `EXPIRY_REMINDER_TEMPLATE_ID`
  The real WeChat subscription template ID.
- `EXPIRY_REMINDER_FIELD_TITLE`
  Template field key for the product title.
  Default: `thing1`
- `EXPIRY_REMINDER_FIELD_PRICE`
  Template field key for the price.
  Default: `amount2`
- `EXPIRY_REMINDER_FIELD_MESSAGE`
  Template field key for the reminder message text.
  Default: `thing3`
- `EXPIRY_REMINDER_MESSAGE_TEXT`
  Short message body sent in the reminder.
  Default: `冷静期已结束，等你做最后决定`

Ready-to-copy examples in the repo:

- `REMINDER_ENV.example`
- `REMINDER_SCHEDULER_PAYLOAD.json`

## Verify Template Mapping

Before turning on a scheduler, verify the payload shape via probe mode:

```js
wx.cloud.callFunction({
  name: 'sendExpiryReminder',
  data: { probe: true }
})
```

Expected fields in the response:

- `configured`
- `templateId`
- `templateFields`
- `payloadPreview`
- `pendingCount`
- `retryPendingCount`
- `configMissingCount`

Check that `templateFields` and `payloadPreview` match the real WeChat template.

## Safe Batch Validation

Use dry-run mode first:

```js
wx.cloud.callFunction({
  name: 'sendExpiryReminder',
  data: {
    batchMode: true,
    dryRun: true,
    limit: 10
  }
})
```

This returns candidate items without sending real reminders.

## Scheduled Execution Shape

The production scheduler should call:

```json
{
  "scheduled": true
}
```

Optional scheduler payloads:

- `{ "scheduled": true, "dryRun": true }`
  Validate end-to-end selection without sending.
- `{ "scheduled": true, "force": true, "limit": 20 }`
  Reprocess eligible items manually for recovery/debug scenarios.

## What Scheduled Mode Does

`scheduled: true` runs two steps:

1. Promote expired `COOLING` items into `PENDING_JUDGMENT`.
2. Send reminders for eligible `PENDING` / `RETRY_PENDING` items.

Retry failures are not hammered repeatedly. They use backoff and store:

- `reminderRetryCount`
- `nextReminderAttemptAt`
- `lastReminderError`

## Suggested Rollout Order

1. Deploy the latest `sendExpiryReminder` function.
2. Set all reminder env vars.
3. Run `probe: true` and confirm `payloadPreview`.
4. Run `batchMode: true, dryRun: true`.
5. Run a small real batch.
6. Enable the production scheduler with `scheduled: true`.

## Known Remaining External Work

- Actual WeChat template approval and field mapping
- Production scheduler creation in cloud console
- Live validation that the subscription template accepts the configured field keys
