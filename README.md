# Lions Befrienders Live Better Community Gym — booking prototype

This is a simple, browser-only starter project for learning website development.

## Run it on your computer
1. Unzip the starter-code.zip file.
2. Open the folder and double-click index.html (or open with a browser).
3. For editing, install a free code editor such as Visual Studio Code and open the folder.
4. Save edits and refresh your browser.

## Important files
- index.html: standalone public information pages, menus, forms and labels. The front page shows the welcome, booking button and photo only. Each navigation link shows its own content.
- styles.css: colours, typography, responsive layouts.
- translations.js: three languages, English / Mandarin / Malay.
- app.js: sample log-in, slot dates, booking and cancellation, availability, PDF upload/download.
- hero.png: illustrative community-gym image (not an actual photo of a Lions Befrienders facility).

## Test accounts (no real member data)
Use username member and password livebetter. Extra test member accounts member2 through member6 have the same password. Admin demo: staff / livebetter. Sign in as staff to open the separate Book session, Booked session, Membership booking and attendance records, and Registration documents tabs automatically. Book for a demo member or choose Trial session (no identity required). Select a member or trial in the records filter. Staff-assisted bookings and multiple anonymous trials use the same six-person capacity; the trial reservations do not contribute to any member no-show counter. Staff may cancel future bookings, check in arriving participants and correct past attendance. Cancellations made in this version remain in the admin history; earlier cancelled records were deleted by older versions and cannot be recovered. Open Registration documents as staff and upload a PDF or load the labelled test-only sample. Sign in as a demo member, open Admin, review the PDF, type a fictional name, tick the acknowledgement and confirm. Acknowledgements are device-local and tied to a specific PDF version; staff can see signature status. Download the original PDF and a portable HTML acknowledgement containing the exact original PDF as a download link. This is not an actual cryptographic or legally verified PDF signature. Store real signed documents in a secure authenticated backend, with versioning, audit logs and organization-approved signing processes. Do not enter real information into this demo.

Availability displays remaining spots out of 6, and the demo prevents duplicate bookings for the same account/location/time. Booking data and the uploaded PDF are only stored in this browser. Sessions that have already started cannot be booked or cancelled. The demo uses Singapore time.

## Attendance and no-shows
- Each booking is assumed to be a one-hour session. Check-in opens 15 minutes before the session and closes at the end. The browser-only check-in does not verify physical presence.
- Ended sessions are automatically removed from My Bookings (not deleted from storage). The count is derived from unexcused, unmarked bookings whose sessions have ended, during a rolling three-calendar-month period. Previously ended bookings from older prototypes are not penalised retrospectively.
- Sign in with the staff demo account and open Admin to see all local attendance history and correct or excuse a no-show. Three no-shows flag the need for a staff review; the demo never terminates a real membership.
- The count and list recalculate when the page is opened and while it is running. A real centralised system must process attendance on a server, validate check-ins (e.g. gym QR or verified HUR visit) and keep attendance correction logs.

## Content to confirm
- 10:30 am and 2:30 pm were inferred from apparent typos in the brief.
- Actual instructional videos, official terms and conditions, advance booking window, and any public holiday or exceptional closures.
- Confirmed community gym hours: Monday–Friday, 9:30 am–5:30 pm with a 12:30–1:30 pm lunch closure. Weekend slots cannot be booked. Gym Tonic is included in the public contact section only and retains its separate hours.
- Membership fees: $80 for 1 month, $220 for 3 months. Tampines telephone: 6681 4940.
- Final cancellation cutoff, actual session duration, exact three-month measurement rule, check-in window and staff approval procedure for membership termination. HUR API integration is not connected.
- Enquiries generate a copyable draft, not a sent message.

## Before real deployment
Do not use these demo credentials for real members. Replace browser-only data storage and demo login with a shared server-side database and secure authentication. Create authorized staff-only member registration, account recovery, and management; enforce capacity atomically on the server, handle cancellations and attendance/no-shows, protect private data, connect an enquiry delivery method and approve the final terms, pricing and operating rules. Obtain permission to use actual branding and photographs.

No real payments, account registration, or online enquiries are processed.
