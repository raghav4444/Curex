# Regulatory & Privacy Design (India)

AetherRx separates workflows with distinct regulatory implications under the **Drugs and Cosmetics Act, 1940 & Rules, 1945**:

1. **Medicine Catalog Discovery**
   - Shows store-declared availability labels (`Available`, `Limited Stock`, `Out of Stock`, `Contact Store`), pack details, and statutory retail pricing (`Selling Price <= MRP`).
   - Automatically excludes expired batches (`expiry_date <= CURRENT_DATE`) and disposed batches from public availability.
   - Never exposes private admin cost prices (`purchase_price_paise`) or raw warehouse counts.

2. **Customer Enquiries & Advisory Pickup Reservations**
   - Submitting a pickup reservation records an advisory hold (`PENDING_VERIFICATION`) with a clear notice that it is **not a confirmed sale, payment, or dispensing authorization**.
   - Schedule H, H1, and X products require explicit customer confirmation of holding a valid original prescription, and backend `PATCH /api/v1/reservations` blocks moving an Rx hold to `READY_FOR_PICKUP` or `FULFILLED` until an authenticated store pharmacist explicitly confirms physical prescription inspection.

3. **Distinct Verification & Public Redaction**
   - Uploading a Form 20/21/20B/21B/20F drug licence sets `verification_status = 'PENDING'` and runs magic-byte + payload inspection (`inspectUploadedFileSecurity`).
   - Unverified or expired-licence stores are blocked server-side (`POST /api/v1/website/publish`) from publishing live public storefronts.
   - Public `/licences` pages automatically redact sensitive licence numbers and pharmacist registration numbers (`redactLicenceNumberForPublic`, `redactPharmacistRegistrationForPublic`).
