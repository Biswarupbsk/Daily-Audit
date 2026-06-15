# Security Specification: Schedule Coach

This document defines the strict identity and validation invariants for the Schedule Coach database schema.

## 1. Data Invariants
1. **User Ownership (Identity Separation)**: No user can read, create, update, or delete tasks or alerts belonging to any other user's subcollection path (`/users/{userId}/tasks/...` or `/users/{userId}/alerts/...`).
2. **Immutable Field Invariants**: Fields like `id` and `date` should not change on updates.
3. **Regex Verification**: Every Task ID and Alert ID must match `^[a-zA-Z0-9_\-]+$`.
4. **Verified Emails**: Standard writes constraint requiring `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads
Below are the payloads designed to test vulnerabilities, such as privilege escalation or data poisoning. These must evaluate to `PERMISSION_DENIED`.

1. **Payload 1: Path Variable ID Poisoning (Long ID)**
   * Target Path: `/users/tester123/tasks/verylonginvalididstringover128chars...`
   * Exploit Attempt: Waste server capacity or crash indexing with an oversized invalid ID.
2. **Payload 2: Identity Hijacking (Foreign Write)**
   * Authenticated User: `user_abc`
   * Target Path: `/users/user_xyz/tasks/task1`
   * Exploit Attempt: Writing task data into another user's workspace.
3. **Payload 3: Unverified Email Write**
   * Authenticated User: Email unverified.
   * Target Path: `/users/unverified_user/tasks/task1`
   * Exploit Attempt: Setting tasks bypassing email verification bounds.
4. **Payload 4: Empty Title Poisoning**
   * Task: `{ title: "" }`
   * Exploit Attempt: Bypass minimal string validation.
5. **Payload 5: Oversized Task Notes**
   * Task: `{ notes: "A" * 10000 }` (extremely large notes)
   * Exploit Attempt: Wallet denial of service (DoS) by storing oversized data.
6. **Payload 6: Spoofed Timestamp Creation**
   * Task: `{ createdAt: timestamp_from_five_years_ago }`
   * Exploit Attempt: Evading real-time tracking invariants.
7. **Payload 7: Invalid Action Update (Privilege Escalation)**
   * Task Update: Attempt to change immutable IDs.
   * Exploit Attempt: Reassigning task properties.
8. **Payload 8: Missing Mandatory Properties**
   * Task Create: `{ id: "task1" }` (lacking other required keys like priority, category).
   * Exploit Attempt: Break UI components reading corrupted types.
9. **Payload 9: Spoofed Alert Types**
   * Alert Create: `{ type: "admin_hack" }`
   * Exploit Attempt: Crafting arbitrary notification types.
10. **Payload 10: Status Jumping / Out of Schema Bounds**
    * Task: `{ priority: "extreme_high" }`
    * Exploit Attempt: Spoofing non-existent priority values.
11. **Payload 11: Direct User Level Writes**
    * Target Path: `/users/tester123`
    * Exploit Attempt: Write directly into the top element.
12. **Payload 12: Blanket Query Siphoning**
    * Exploit Attempt: Reading all items across all collections without explicit subpath constraints.

## 3. Security Tests Overview
The `firestore.rules` file enforces these policies natively using ABAC rules.
