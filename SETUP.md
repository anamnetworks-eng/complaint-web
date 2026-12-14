# Anam Networks Service Portal — Setup & Deployment Guide

## 1. Provisioned Firebase Configuration
- **Project ID:** `robust-citron-xcxst`
- **Firestore Database ID:** `ai-studio-8a2c63ac-5c15-43ae-a6f9-39a01311d4a9`
- **Storage Bucket:** `robust-citron-xcxst.firebasestorage.app`
- **Deployed Firestore Rules:** `firestore.rules` (validated with `@firebase/eslint-plugin-security-rules`)

## 2. Required Firebase Console & CLI Actions

### A. Enable Email/Password Authentication (If Needed Alongside Google Sign-In)
Google Sign-In is enabled out of the box. To allow Email/Password registration, sign-in, and forgot-password links:
1. Open [Firebase Console](https://console.firebase.google.com/) for project `robust-citron-xcxst`.
2. Navigate to **Authentication → Sign-in method**.
3. Enable **Email/Password** and click **Save**.

### B. Deploy Composite Indexes & Storage Rules
Composite query indexes (`firestore.indexes.json`) and Storage RBAC rules (`storage.rules`) are included in the repository. Deploy them using Firebase CLI:
```bash
firebase use robust-citron-xcxst
firebase deploy --only firestore:indexes,storage
```

## 3. First-Run Admin Bootstrap & Catalog Seeding
1. Sign in at `/login` using Google Sign-In with the designated primary administrator email: `anamnetworks@gmail.com`.
2. Open the **Admin Control Center** (`/admin`) and click **Initialize Starter Catalog in Firestore**.
   - Seeds 4 fiber broadband plans, 5 Bengaluru service areas, 6 hardware categories, 12 CCTV & networking SKUs, and default company/billing settings (`INR`, `Asia/Kolkata`, `DD/MM/YYYY`).
3. To onboard technicians or additional admins, go to **Admin → Customers, Staff & Areas** and create a staff invite by email + role (`technician` or `admin`). When that staff member signs in with a verified email, their role is automatically provisioned.

## 4. Optional External Integrations
Features without external credentials display `"Configuration required"` until configured:

| Integration | Environment Variable(s) | Behavior When Unset |
|---|---|---|
| Firebase Cloud Messaging (Web Push) | `VITE_FIREBASE_VAPID_KEY` | In-app notifications remain active; Web Push token registration prompts for key. |
| Indian Online Payment Gateway (Razorpay / Cashfree / PayU) | `PAYMENT_GATEWAY_PROVIDER`, `PAYMENT_GATEWAY_KEY_ID`, `PAYMENT_GATEWAY_KEY_SECRET` | Customers pay via configurable Manual UPI ID + UTR Reference + Receipt Upload with Admin verification. |
| Transactional SMS Gateway | `SMS_GATEWAY_API_KEY` | Notifications route through Firestore in-app alerts and FCM. |

## 5. Local Development & Production Commands
```bash
npm install
npm run dev      # Starts Express + Vite server on port 3000
npm run lint     # TypeScript type-check
npm run build    # Builds Vite production bundle + PWA service worker
npm run start    # Runs production Node server on port 3000
```
