# Unified Real Estate Monolith - BUSINESS_RULES

This document details the core business rules and calculations for the Unified Real Estate Ecosystem.

---

## 1. CRM Lead Lifecycle Rules

- **Status Transitions:** Leads progress through: `New Lead` ➔ `Assigned` ➔ `Contacted` ➔ `Interested` ➔ `Site Visit Scheduled` ➔ `Site Visit Completed` ➔ `Negotiation` ➔ `Booking` or `Lost Lead`.
- **Assignment Logic:** 
  - New leads are routed using a **Round-Robin** algorithm among active sales agents in the matching branch.
  - Inactive agents are skipped.
- **Site Visit Completion:** A lead cannot progress to `Negotiation` unless a `SiteVisit` record is logged as `COMPLETED` with manager notes.

---

## 2. Property Unit Status Enums

A unit's lifecycle status is stored as a direct enum property field on the `Unit` entity:

```typescript
export enum UnitStatus {
  AVAILABLE = 'AVAILABLE', // Unit is open for purchase
  RESERVED = 'RESERVED',   // Locked for 48 hours for booking agreements
  SOLD = 'SOLD',           // Purchase agreement signed, sold
  BLOCKED = 'BLOCKED',     // Management hold (builder quota)
}
```

---

## 3. Pricing Formulation Rules

The customized breakdown pricing of a property unit is calculated using:

$$\text{Total Cost} = \text{Base Price} + \text{Floor Rise Charge} + \text{Preferential Location Charge (PLC)} + \text{GST}$$

- **Base Price:** Unit area $\times$ project base rate.
- **Floor Rise Charge:** Floor number $\times$ floor rise coefficient (e.g. 5,000 per floor level above ground).
- **PLC:** Flat fee applied for units with premium views (e.g. pool-facing, corner units).
- **GST:** Calculated as $5\%$ of the sum of Base + Floor Rise + PLC.

---

## 4. Bookings & Reservation Locks

- **48-Hour TTL Lock:** Reserving a unit creates a Redis cache key: `unit:reserve:{unitId}` with a Time-To-Live (TTL) of 172,800 seconds (48 hours).
- **Auto-Release:** If the customer does not sign the booking agreement and post the down-payment confirmation within the 48-hour window, the cache key expires, a background worker updates the Unit state back to `AVAILABLE`, and dispatches a Slack alert to the sales manager.

---

## 5. Double-Entry Accounting Rules

- **Post Verification:** posting transactions to the accounting ledger requires re-validation of administrative security headers (`x-verification-password`).
- **Credit/Debit Alignment:** All ledger postings must contain matching debits and credits:
  
  $$\sum \text{Debits} = \sum \text{Credits}$$
