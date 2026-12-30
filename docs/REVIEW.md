# PayLink Technical Test — Parts B, C & D (`REVIEW.md`)

---

## Part B: Code Review (`REVIEW.md`)

### 1. Line 5 — Hardcoded live secret (`MOMO_SECRET`)
* **Why it matters:** Committing live credentials to Git exposes them to anyone with repo access or leaked build artifacts; rotating requires a code change and redeploy.
* **Fix:** Load from environment variables (`process.env.MOMO_SECRET`), fail fast at startup if missing, and rotate the exposed key immediately.

### 2. Lines 3 & 7–19 — Missing webhook signature verification & raw body capture
* **Why it matters:** Anyone can spoof `POST /callbacks/momo` with `status: 'SUCCESS'` and credit merchant balances for free.
* **Fix:** Capture `rawBody` in `express.json({ verify })`, verify `X-PayLink-Signature` using HMAC-SHA256 + `crypto.timingSafeEqual`, and return `401` on missing/invalid signatures.

### 3. Line 12 — SQL Injection via string interpolation
* **Why it matters:** `payment_id` is interpolated directly into SQL, allowing attackers to read, alter, or wipe tables.
* **Fix:** Use parameterized queries (`WHERE id = $1`, `[payment_id]`) and validate input types/formats.

### 4. Lines 11–18 — No idempotency, terminal-state guard, or amount check
* **Why it matters:** Duplicate callbacks double-credit shops; mismatched callback amounts can over-credit or corrupt balances; `FAILED` callbacks are ignored.
* **Fix:** Check `payment` exists (`404`), verify `amount === payment.amount` (otherwise mark `flagged` and credit nothing), ignore/return `200` if already `success`/`failed`, and enforce a unique constraint on `provider_txn_id`.

### 5. Lines 13–16 — Money math bugs, race conditions & missing transaction
* **Why it matters:** `parseFloat` + `* 0.99` introduces floating-point rounding errors, ignores PayLink's minimum TZS 100 / floor fee rule, risks string concatenation on `shop.balance`, and allows concurrent callbacks to lose updates.
* **Fix:** Store integer minor units (shillings), compute fee with `Math.max(100, Math.floor(amount * 0.01))`, and wrap balance/ledger + payment status updates in a DB transaction with row locking (`FOR UPDATE`) or atomic conditional SQL.

### 6. Line 9 — Unsanitized callback logging
* **Why it matters:** Logging full payloads can leak customer phone numbers, tokens, or sensitive metadata into log sinks.
* **Fix:** Log structured non-sensitive identifiers (`payment_id`, `provider_txn_id`, `status`) and redact PII.

### 7. Lines 21–23 — Broken Object Level Authorization (IDOR) & missing `404`
* **Why it matters:** Any caller can query `/payments/:id` for arbitrary IDs; `db.one` on missing rows triggers an unhandled `500` instead of `404`.
* **Fix:** Enforce auth/merchant ownership checks, return `404` when not found, and project only safe fields.

### 8. Lines 26–29 — Arbitrary refund amount/recipient & missing guards
* **Why it matters:** Refunding `req.body.amount` to `req.body.phone` instead of the stored `pay` record lets an authenticated user drain funds to any number, and missing checks allow double refunds or crashing on unknown `payment_id`.
* **Fix:** Validate `pay` exists and is refundable, derive `amount` and `phone` from authoritative DB state, record a refund ledger entry with an idempotency key inside a transaction, and reconcile with the provider.

### 9. Line 32 — Stack trace leakage in error handler
* **Why it matters:** Returning `err.stack` exposes file paths, dependencies, and internal architecture to attackers.
* **Fix:** Log the full error server-side with a correlation ID and return a generic JSON error (`{ error: 'Internal server error' }`).[cite: 2, 3, 4, 8]

---

## Part C: System Design (15 min · 20 marks)

### Flow Sketch (10,000 payments/min ≈ 167 TPS, higher bursts at month-end)

```text
[Smartphone App] ──┐
                   ├──▶ [TLS / WAF / API Gateway] ──▶ [Stateless API (Auth + Rate Limit)]
[USSD / Telco GW] ─┘          │                                   │
                               │                                   ▼
                               │                    [PostgreSQL Primary + PgBouncer]
                               │                    (payments, idempotency_keys, ledger)
                               │                                   ▲
[Provider Callbacks] ──────────┴──▶ [HMAC Verify + Raw Log] ──▶ [Queue / Workers]
                                                                   │
                                                    ┌──────────────┴──────────────┐
                                                    ▼                             ▼
                                            [Reconciliation Poller]     [Read Replicas / Cache]

```

## Part D: AI for Fraud (10 min · 15 marks)

1. **Signals to feed the model**
   * **Velocity:** Attempt counts, failure rates, and retry bursts per `phone`, IP, device fingerprint, or `merchant_id` across 1m, 1h, and 24h windows.
   * **Amount & callback anomalies:** Deviation from a shop's rolling baseline, spikes near the TZS 5,000,000 cap, `flagged` callback mismatches, and reused `provider_txn_id` values.
   * **Account & graph cues:** Brand-new merchants requesting rapid payouts, shared payer phones across unrelated shops, and unusual time-of-day activity.

2. **Should you trust a 99.9% accurate model when fraud is ~1 in 1,000?**
   * **No.** Class imbalance makes raw accuracy a trap: a dummy model that predicts "legitimate" on every payment scores `999 / 1000 = 99.9%` accuracy and catches **0%** of fraud.
   * **Better metrics:** Track **Precision**, **Recall at a fixed false-positive rate**, **PR-AUC**, and **expected monetary loss** (comparing fraud loss against lost merchant/customer conversion).

3. **What happens to an honest customer who gets flagged?**
   * Use **tiered friction** instead of an instant permanent ban: clear user messaging, lightweight step-up verification (OTP, PIN/2FA, or extra confirmation), or holding settlement/payout review rather than breaking checkout unnecessarily.
   * Provide a fast appeal/ops-review path with audit trails, and feed confirmed false positives back into retraining and rule tuning so legitimate shops aren't repeatedly penalized[cite: 2, 3, 4, 7].