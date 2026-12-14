# ADR 0014 — Group chat on the site

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Owner · Officers and leads · Members and guests · Admins · Developers · DPO
> - **In short:** Signed-in people chat in their committee's room (BOT, ExeCom, TCom) and in groups an admin makes, like Messenger. Text and emoji reactions; messages are deleted after a year.

- **Status:** Superseded in part by [ADR 0018](0018-CHATS-MEMBERS-ONLY.md) (admins no longer see every chat)
- **Date:** 2026-12-01
- **Deciders:** Owee (asked 2026-12-01: "lets create like a messenger groupchat in this web site"; chose committee chats + admin-made groups; keep 1 year and text with reactions were the recommended defaults)

## Context

Committees coordinate in outside apps. The site already knows who holds each group ([ADR 0010](0010-CONTENT-SUBMISSIONS.md)) and has accounts for everyone. Cost cap is ₱54–₱100/month on free tiers ([ADR 0001](0001-HOSTING.md)), and the bundle budget is 120 KB initial, 80 KB per lazy chunk.

## Decision

- **Rooms.** Committee rooms have no document: room id `bot`, `execom` or `tcom`, open to holders of that group and admins. Admin-made groups are `chatRooms/{id}` (`name`, `memberUids` 2–100, `createdBy`, `updatedAt`); only admins create, edit or delete them; members read their own.
- **Messages** `chatRooms/{roomId}/messages/{id}`: `uid`, `name` (display name at send time), `text` (1–2000), `createdAt`, `updatedAt`, `expireAt`, `edited`, `removed`, `reactions` (uid → one emoji from a fixed six). Authors edit or remove their own; admins remove any; anyone in the room changes only their own reaction. Removal blanks the text and leaves "Message removed". Nobody deletes a message outright.
- **Retention.** `expireAt` = sent + 365 days; a Firestore TTL policy on `messages.expireAt` deletes them (`firestore.indexes.json`).
- **No live listener.** The full Firestore SDK would break the 80 KB lazy budget, so the page uses the lite SDK and polls: the open room every 4 s (15 s after two quiet minutes), the chat list every 30 s, nothing while the tab is hidden. Unread marks are kept on the device (`localStorage`), so reading writes nothing.
- **Page** `/chat` ("Chats" tab for every signed-in person): list left, conversation right, one at a time on phones.

## Consequences

- Cost: reads only. One open room is ~900 reads an hour while busy; 10 people chatting 2 hours a day stays well under the 50,000/day free tier. Heavy use is capped by the Blaze billing hard stop.
- Not instant: a message can take up to 4 s (15 s when quiet) to show for others. A live listener would need a new budget decision.
- No notifications per message (would flood the bell), no photos or files, no replies or threads, no read receipts. Each is a later decision.
- **For the DPO:** messages and the sender's display name are personal data kept a year; the privacy notice should say so. A deleted account's messages stay until they expire.
- Rules tests (31) in `tests/integration/rules.emulator.mjs`; a signed-in e2e sends, reacts and runs axe.
