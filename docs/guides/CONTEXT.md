# MMS domain

> - **Purpose:** The words we use, and what each one means.
> - **For:** Officers and leads · Admins · Developers
> - **In short:** One meaning per word (guest, account, completed climb…), so officers, docs and code never talk past each other.

Words used for the MMS site and Open Climbs, so code, docs and officers mean the same thing. Visitor tooltips (BMCM, LNT…) live in `src/frontend/data/glossary.ts`, not here.

## People

**Guest**:
Anyone who joins an open climb without MMS membership. Needs an **Account**, pays the guest fee. Code: `memberType: 'joiner'`.
_Avoid_: joiner, non-member

**Account**:
A sign-in on the site (Google or email), held by guests and members alike. Not membership.
_Avoid_: user, member account

**Active member**:
A member with a recorded climb or activity in the last 12 months: a climb joined or led, a training session attended, or a talk given (owner 2026-12-21). Shown on Admin → Members.
_Avoid_: regular, current member

**Nickname**:
What friends call someone, from the directory's Nick Name column; set by admins on the account (`users.nickname`).
_Avoid_: alias, handle

**Batch**:
The year a member joined MMS, set by an admin under Membership (stored as `memberSince`; shown as Batch on Accounts and Members). Members no longer type their own batch (free-text "BMC batch" dropped 2026-12-03; old values kept, unshown).
_Avoid_: member since

## Climbs

**Calendar event**:
A scheduled activity with its own event page, such as a training lesson, meeting or outreach. A training event can include a hike without being a **Training climb**. A climb also appears on the calendar, but is maintained as a climb.
_Avoid_: using “event” alone to mean a climb registration record

**Training record**:
The record that holds enrolment, fees, payments and expenses for a training batch or training climb. A calendar training session can link to that record; its attendee roster is separate from enrolment.
_Avoid_: treating a calendar training session as the payment record

**Training staff fees**:
Some Trainings charge officers and speakers too (transport, climb, food). They register on the Training record and pay like trainees. Officers listed on the record skip trainees-only lines; speakers (role Speaker) pay only the lines marked for speakers.
Officers and speakers are participants of the Training, counted with the trainees, but they are not trainees.
_Avoid_: assuming officers and speakers never pay; adding them to the trainee list

**Sponsored fee**:
A Training fee someone else covers for trainees, speakers, TCom or ExeCom, chosen per fee line and per Training. They owe nothing for it; the amount is reported as sponsored, never as collected or outstanding.
_Avoid_: setting the amount to 0, which hides what was covered; calling a fee paid directly to a venue sponsored

**MMS income**:
The organization's own funds from fees: new members' registration fee and the Open Climb guest fee. Separate from money that runs a climb or training and from donations for a drive's beneficiary.
_Avoid_: treating every collected fee as MMS income

**Training climb**:
A climb that is part of the BMCM (climb Type `training`). Registers MMS members only (account type Member); listed on the BMCM page, not Open Climbs. Carries what trainees will do and what is expected of them.
_Avoid_: trainee climb, BMCM open climb

**Open climb**:
An MMS climb open to guests and members, listed on `/activities/open-climbs`. Code: a `climbs` document.
_Avoid_: event

**Upcoming climb**:
An open climb not yet over and not cancelled. Postponed ones stay upcoming, tagged "Postponed".

**Completed climb**:
An open climb that is over and not cancelled. Over = marked `status: 'completed'`, or its last day (`endDate`, else `startDate`) has fully passed in Manila. Code: `isClimbOver` in `functions/src/shared/climbStatus.js`.
_Avoid_: past climb, done climb

**Cancelled climb**:
`status` or `cancellationStatus` is `cancelled`. Hidden from public lists; admins still see it.

**Difficulty**:
A climb's score on the Philippine 1–9 scale (stored as `"4/9"`). Shown as Easy (1–2), Moderate (3–4) or Advanced (5–9): the old app's climb-card badges (owner decision 2026-11-09).
_Avoid_: grade, level

**Trail class**:
A separate 1–6 score for technical terrain (1 easy walking … 6 needs climbing gear). Independent of difficulty.
_Avoid_: class (alone), YDS

**Climb year**:
Calendar year (January–December), Manila time, of the climb's start date. Groups the schedule and the past-years archive.
_Avoid_: season, club year

## Review

**Open Climb closeout**:
After every completed Open Climb, officers prepare a post-climb report and a financial report for ExeCom. They record actual attendance, dates, location, itinerary and feedback separately from the original plan. Verified collections, refunds, actual expenses, outstanding balances, unverified payments and unpriced registrations stay distinct. Officers account for a surplus or shortfall and hand over remaining funds to ExeCom. ExeCom's review and handover confirmation are separate from filing.
MMS income is excluded from the ExeCom handover. Only verified net receipts count; partial payments are allocated proportionally across the registration's fee lines. Unpaid expected MMS income does not reduce the cash handover.

**ExeCom oversight**:
Society-wide review of all MMS programs, overall training, finances and events. ExeCom reviews individual Open Climbs and uses TCom's detailed training findings for its overall training review.

**TCom training audit**:
Detailed review of training sessions, including sessions with a hike, and Training Climbs. It informs ExeCom's overall training review; it does not replace it.
