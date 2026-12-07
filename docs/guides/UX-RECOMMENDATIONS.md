# UI/UX recommendations

> - **Purpose:** Fifty concrete ideas to make the site easier and nicer to use.
> - **For:** officers/leads, admins, developers
> - **In short:** A to-do list for the look and feel. Each line is one small change. Nothing here is decided: pick items, then turn them into issues on the board.

Status: **Proposed** unless marked **Done**. Grouped by area; within a group, higher value for effort first.

## Calendar and events

1. **Done:** event cards (cover band in the kind colour, date badge, venue, quick actions) in the timeline.
2. Real cover photo per event (optional `image` field), the kind colour as fallback.
3. "Going / Interested" counts per event, fed by registrations, once Open Climbs is live.
4. Filter chips by kind (Climb, Training, Outreach…) above the calendar.
5. "This week / This month / All" quick range switch on the timeline.
6. Subscribe link (one `.ics` feed) so members get new events in their own calendar.
7. Share button on a card: native share sheet on phones, copy link elsewhere.
8. Show the event's meeting point and time, not only the date.
9. Mark events that are full, waitlisted or closed right on the card.
10. **Done:** finished activities collapse behind "Show N earlier activities". Next: group them by year, with photos when there are any.

## Task board

11. Optimistic card moves, no board lock while saving (**Done**).
12. Make the existing "Move to" select on each card a compact menu with the same keyboard support.
13. Card colour stripe by committee, avatar by owner, so a board reads at a glance.
14. WIP hint: warn when a person has many tasks in Doing.
15. Quick filters as chips: My tasks, Overdue, Due this week.
16. Bulk select in the table: set status, owner or due date for many tasks.
17. Inline edit of the title and due date on a card without opening the panel.
18. Undo toast for status moves as well as deletes.
19. Show the checklist as a thin progress bar, not only "2/5".
20. Remember each person's last view, filters and grouping per device (**Done** for the task tracker; extend to the calendar).

## Navigation and layout

21. Sticky header that hides on scroll down and returns on scroll up.
22. Breadcrumbs on deep pages (climb, committee, admin sub-pages).
23. Bottom tab bar on phones for the four most used pages.
24. "Back to top" button on long pages.
25. Site search opens with `/` and shows recent and popular pages first.
26. Footer with the same three actions as the header: Join, Climbs, Contact.
27. Consistent page width and spacing scale across all pages.
28. Active page highlighted in the menu, with `aria-current`.

## Forms and sign-in

29. Inline, field-level error messages next to the field, not only at the top.
30. Show or hide password toggle and a clear password rule hint.
31. Remember-me and one-tap Google sign-in prominent on the sign-in page.
32. Autosave drafts of long forms (registration, task notes) in the browser.
33. Progress steps on multi-step forms (registration, medical details).
34. Confirmation page and email after every submission, with what happens next.
35. Disable the submit button while saving and say what is happening.
36. Date pickers that use the native control on phones.

## Content and trust

37. A "Next climb" banner on the home page with a countdown and one Join button.
38. Climb cards: difficulty badge, distance, fee, slots left, same layout everywhere.
39. Photo galleries with lightbox, swipe and captions that credit the photographer.
40. Plain-language summaries first, details in expandable sections.
41. Officer and committee pages with photos and one clear way to contact each.
42. Visible "last updated" date on policies, fees and schedules.

## Performance, accessibility and polish

43. Skeleton placeholders instead of "Loading…" text on lists and boards.
44. Responsive images (`srcset`, WebP/AVIF) and lazy loading below the fold.
45. Respect `prefers-reduced-motion` and `prefers-color-scheme` everywhere (event cards respect reduced motion; audit the rest).
46. Minimum 44 px touch targets for all buttons and chips.
47. Visible focus rings and a working skip link on every page (check each new page).
48. Contrast check for every kind colour, text and badge in light and dark mode.
49. Friendly empty states with one clear next action ("No tasks yet. Add the first").
50. Offline-friendly page: show the last loaded calendar and say it is offline.

## How to use this list

Pick five, open one issue each on the [board](https://github.com/users/Oweeboi011/projects/2), and note the decision in [SOLUTION-PLAN](../solution-plan/SOLUTION-PLAN.md). Check each change with `npm run test:e2e` and the accessibility scans.
