# Capacity — App Store & Google Play Launch Guide

This guide details store listing copy, data safety declarations, regulatory disclosures, and build toolchain requirements for Capacity.

---

## 1. Build Toolchain & Store SDK Requirements

### Target SDK Compliance
- **Apple App Store:** Requires builds created with Xcode 26 targeting the iOS 26 SDK.
- **Google Play:** Requires new apps and updates to target Android 16 (API level 36).
- **Toolchain Upgrade Notice:** While local development runs on Expo SDK 52, production store submissions must compile via Expo SDK 54:
  ```bash
  # Upgrade toolchain to SDK 54 for store release:
  npx expo install expo@^54.0.0
  ```
  The codebase uses standard React Native and Expo APIs (`expo-haptics`, `@react-native-async-storage/async-storage`) with zero deprecated dependencies, ensuring seamless SDK 54 compatibility.

---

## 2. Store Listing Copy (Compliant & Reviewer-Safe)

> [!NOTE]
> **Store Policy Positioning (Apple Guideline 1.4.1 & Play Store Health Policies):**
> Framed strictly as a daily lifestyle, energy pacing, and focus planner. Specific clinical condition names (e.g. ADHD, Autism, Chronic Fatigue) have been removed from store listings to prevent regulatory classification delays.

### App Title
**Capacity — Calm Daily Planner**

### Subtitle (Apple App Store, max 30 chars)
**Calm Energy & Focus Planner**

### Short Description (Google Play, max 80 chars)
**Daily energy and task pacing with zero guilt, zero streaks, and no red alarms.**

### Promotional / Long Description
> Traditional calendars and to-do apps assume time is an orderly ruler. For many minds, rigid clock grids and red overdue alerts trigger task paralysis and avoidance.
>
> **Capacity** is a calm, energy-paced daily companion built for anyone who struggles with conventional planners:
>
> • **Cognitive Energy Budgeting:** Budget your day in Spoons, Battery charge, or Focus Fuel instead of rigid clock time.
> • **The Zero-Guilt Snowplow:** Incomplete tasks? Roll them forward to tomorrow with one gentle tap. Tasks are staggered with restorative buffers, and overflow tasks are safely parked. No red badges, no broken streaks.
> • **The Now Anchor:** Only your active commitment is highlighted; the rest of the day stays softly muted to eliminate visual overwhelm.
> • **Adaptive Decompression Buffers:** Automatic 10–20 minute breathing buffers between different task types so you never feel rushed.
> • **Bad Day Mode:** When overwhelmed, halve your schedule with one tap while preserving basic self-care routines like meals, hydration, and rest.
> • **Sensory-Safe Design:** Calming stone palettes, cozy warm dark mode, and high-contrast outdoor support with tranquil acoustic chimes and subtle haptics.
>
> **Privacy Architecture:**
> • **Guest Mode (Default):** Operates 100% locally on-device. No account required, zero tracking, zero network transmission.
> • **Account Mode (Optional):** User-scoped cloud sync across your personal devices.

---

## 3. Required Store URLs & Data Safety Disclosures

| Requirement | Public URL / Location | Store Policy Reference |
| :--- | :--- | :--- |
| **Privacy Policy** | `https://capacity.app/privacy` | Apple 5.1.1 / Google User Data |
| **Web Account Deletion** | `https://capacity.app/delete-account` | Google Play Data Safety Requirement |
| **In-App Account Deletion** | Settings → *"Delete Account & Wipe Local Data"* | Apple Guideline 5.1.1(v) |
| **Support Email** | `support@capacity.app` | Developer Contact Info |

### App Privacy Labels (Apple App Store)
- **Guest Mode:** Data Not Collected. No data is collected or linked to user identity.
- **Account Mode:**
  - **Contact Info (Email):** Used solely for account authentication.
  - **User Content (Tasks):** Used solely for cross-device synchronization. Encrypted in transit via TLS and protected with user-scoped isolation in PostgreSQL.
- **Third-Party Data Disclosure:**
  - If the user explicitly enables optional **Cloud AI Assist** in Settings, task prompt text is processed via Google's Gemini API for semantic parsing. When disabled (default), zero prompt data is shared with any third party.

### Google Play Data Safety Form
- **Data Encrypted in Transit:** Yes (HTTPS/TLS).
- **Data Deletion Mechanism:** Yes (both in-app deletion and public web deletion form at `https://capacity.app/delete-account` with email verification).
- **Backup Retention Window:** Account records and tasks are immediately deleted from production databases upon request. Encrypted database disaster-recovery snapshots expire within 30 days.
- **Category:** Categorized as **Productivity** or **Lifestyle**. Do not select Clinical or Medical Treatment categories.

### Non-Medical Disclaimer
> *Capacity is a self-directed wellness and organization tool designed to support cognitive pacing. It is not a medical device, and is not intended to diagnose, treat, cure, or prevent any medical condition.*
