# Anam Networks Security Specification

## 1. Data Invariants
1. **Role Integrity**: No client may self-assign `role: "admin"` or `role: "technician"` on `users/{uid}` creation unless a matching verified `staffInvites/{email}` document created by an existing Admin exists. Otherwise, `role` MUST equal `"customer"`.
2. **PII Isolation**: Customer PII (`users`, `customerProfiles`, `addresses`, `orders`, `invoices`, `payments`) is strictly restricted to the owning `customerId`/`userId` or a verified Admin. Technicians only see job-scoped contact details inside `technicianJobs`, `tickets`, and `appointments` explicitly assigned to their `technicianId`.
3. **Immutable Ownership & Timestamps**: `customerId`, `userId`, `createdAt`, and `createdBy` are immutable after document creation. All `createdAt` and `updatedAt` fields must equal `request.time`.
4. **Terminal State Locking**: Once a `technicianJobs` status reaches `Completed` or `Cancelled`, or a `payments` status reaches `verified` or `rejected`, or an `invoices` status reaches `paid` or `void`, non-admin clients cannot mutate those documents.
5. **Financial & Stock Integrity**: Customers cannot mark their own `payments` as `verified`, modify `invoices` totals/status, or directly mutate `products.stockQty` or `inventoryTransactions`. Only Admins (or controlled checkout atomic flows where verified) manage stock and payment verification.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Privilege Escalation**: Customer sends `POST /users/{uid}` with `{ "role": "admin", "isActive": true }`.
2. **Role Tampering**: Customer updates `/users/{uid}` with `{ "role": "technician" }`.
3. **Cross-Tenant Ticket Read**: Customer A attempts `get` or `list` on `/tickets` where `customerId == Customer B`.
4. **Technician Unrelated Customer Read**: Technician attempts `list` on `/customerProfiles` or `/orders`.
5. **Shadow Update (Ghost Field)**: Customer updates `/addresses/{id}` adding `{ "isVerifiedByAdmin": true }`.
6. **Email Spoofing**: Unverified user (`email_verified: false`) attempts write with `email: "anamnetworks@gmail.com"`.
7. **Payment Self-Verification**: Customer creates `/payments/{id}` with `{ "status": "verified" }`.
8. **Invoice Tampering**: Customer updates `/invoices/{id}` setting `balanceDueInr: 0, status: "paid"`.
9. **Resource Poisoning**: Client writes document with 200-char invalid ID `..//$$bad_id` or 10KB string in `subject`.
10. **Timestamp Spoofing**: Client creates `/tickets/{id}` with backdated `createdAt: "2020-01-01T00:00:00Z"`.
11. **Terminal State Bypass**: Technician attempts to revert a `Completed` job back to `Work Started`.
12. **Blanket Query Scraping**: Any non-admin client runs an unscoped `getDocs(collection(db, "orders"))` without `where("customerId", "==", uid)`.
