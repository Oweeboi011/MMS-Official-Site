# ADR 0018 — Chats are visible only to the people in them, admins included

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Owner · Officers and leads · Members and guests · Admins · Developers · DPO
> - **In short:** A chat is seen only by the people in it. Admins no longer see every chat; they see the committee chats of their own committees and the groups they are in.

- **Status:** Proposed
- **Date:** 2026-12-14
- **Deciders:** Owee (2026-12-14: "even if you are an admin, you can only your chats")

## Context

[ADR 0014](0014-GROUP-CHAT.md) let admins read every chat (committee rooms and groups) so they could moderate. The owner wants chats private to their people.

## Decision

- Rules: `chatRoomOpen` and `chatRooms` read drop the admin override. Committee rooms: holders of that group only. Groups: `memberUids` only.
- Admins still create groups and set their people, and may delete a group. To see one, an admin adds themselves.
- An admin may remove someone else's message only in a chat they are in.
- The chat page lists only the viewer's own rooms for everyone.

## Consequences

- Less exposure of private messages; fits the privacy notice (minimum access).
- No moderation of chats an admin is not in. If a chat needs it, an admin adds themselves (visible to its members in the group's people list).
- Rules change: deploy Firestore rules.

## Alternatives

- Keep admin read for moderation: rejected by the owner.
- Moderation through reports only (no read): not needed yet.

## Related

[ADR 0014](0014-GROUP-CHAT.md) · `src/backend/firebase/firestore.rules` (`chatRoomOpen`) · `src/frontend/services/chat.ts`
