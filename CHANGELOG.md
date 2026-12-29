# Changelog

## Unreleased

### Blesser

- Notes, saved answers, bios, project details, opportunity descriptions and the weekly message show their Markdown formatting; click the text to edit it in place. Forms filled by the extension, copied answers, captions, previews and calendar entries get plain text. Links and pictures inside opportunity descriptions are never live.
- The admin menu uses the same icon set as the member app.
- Admin: a Weekly post page picks the five opportunities closing soonest, lets staff change them, their names and the headline, and gives a picture and message to share on WhatsApp.
- A public opportunity catalogue for startups, researchers and students in Ghana: grants, accelerators, incubators, fellowships, scholarships, internships, competitions and calls for proposals. Browse without an account; filter by audience, kind, country, closing date and keyword.
- Discovery agents add opportunities with `save_opportunity`. A save must cite a page fetched in the same task, the page must name the opportunity, and a stated deadline must appear on it. Duplicates merge into one listing.
- Scans: start one, follow its activity log as it runs, stop or delete it. Members can repeat a scan weekly and hear only about new finds; admins schedule catalogue scans daily, every 3 days or weekly, within per-hour and daily token caps. Runs report new and updated listings.
- Applications: track an opportunity from saved to accepted, with a requirements checklist, notes and deadline reminders.
- To-dos linked to opportunities or applications, grouped by due date and shown with deadlines in the calendar view of Applications.
- Calendar sync: a Google Calendar link and an `.ics` file per opportunity, and a private, rotatable subscription feed of deadlines and dated to-dos.
- Community submissions, reviewed and published in the admin console by editors and admins.
- A public site (Astro) for the catalogue, and an admin console for review, editing, collections, sources, users and settings.
- The Assistant: ask about opportunities, applications and to-dos; it proposes tracking or a to-do and acts once the member confirms.
- The Assistant can do what a member can do: scans, My sources, applications, to-dos, the Apply kit, saved searches, what you're looking for, notifications and your name. Reads run freely. Every change shows an approval card first (deletes with a red button), and after you decide the reply carries on with the rest of the task. When a request is unclear it can open a short questionnaire with choices, text or a date, which you can answer or skip. Password, sign-in email, account deletion, connected browsers, push setup, the calendar feed link, appearance and file uploads stay in the app.
- The Apply kit (profile, projects, documents, saved answers, unfinished ones as drafts) and a browser extension that fills application forms from it for review.
- Fill the Apply kit profile from a CV: pick one from Documents or upload a PDF or Word file, check what Blesser found, and add only the details you tick. Fields the CV lacks stay empty, existing values are never replaced unless you choose, and national ID and passport details are never read.
- Notifications: an in-app inbox with older entries on request, select, and delete with undo, browser push and email for deadline reminders and scan results, with quiet hours, a daily digest and per-kind settings.
- The web app builds on Node 26 LTS.
- The crawler reads the newest pages first: feed items by publish date, sitemaps by last-updated date, then sources that have produced saves. Duplicate URL checks use a stored, indexed normalized URL.
- The public homepage introduces the app: finding opportunities, scans, applications, the Assistant and the Apply kit, with pictures of each.
- The public site lists opportunities as picture cards, with a drawing for each kind and a colour for each audience. The Opportunities menu shows every kind with something open, and sharing has a labelled button and a larger window.
- Share images fit site addresses of any length.
- The review queue lists the closest deadlines first, and finds whose deadline passes while they wait leave it by themselves.
- Every opportunity has its own woven cloth, drawn from its name, on its share card and at the top of its page.
- Scans read pages together and extract several per model call, so a scan takes about a minute and far fewer tokens, and a listing check asks the model once instead of running an agent. `SCAN_AGENT_MODE=planner` brings the agent back.
- The crawler reads PDF calls in a sandboxed parser with size, page, time and memory limits, and ten more Ghana sources are seeded: the Ghana Scholarships Authority, University of Ghana and KNUST notices, AREF, the Japan embassy and GREAT Scholarships (GEA and GETFund are seeded disabled).
- Listings stay current: the worker re-checks listing pages on a schedule (unchanged pages without a model, changed ones with an agent), sends lost pages to review, archives undated listings nothing has confirmed for 120 days, and reopens a closed listing when its page opens a new cycle.
- Fewer duplicates: the dedupe key ignores years, cycle words and words like "Foundation", organization aliases cover other names, and a Duplicates page in the admin console lists likely pairs to merge or dismiss. Merging moves tracking, to-dos, reports and links to the kept listing.
- Search uses Postgres full-text search: plurals and word stems match, a word still being typed matches as a prefix, and "Best match" ranks by match quality.
- "What you're looking for" in Settings: audiences, kinds, stage, fields and countries, suggested from the Apply kit. The For you order ranks listings by it and leaves out listings closed to the member's countries.
- Saved searches, and alerts for new listings that fit the member (daily or weekly), a weekly "closing soon that fit you" list, and new results for saved searches.
- Member scans follow the member's request: the agent matches existing catalogue listings first, then reads up to five sites the member names, then searches the web. A scan shows every listing that fits, matched or new, and its notification says how many were found and how many are new. Crawler saves no longer use the member's save limit, and finds from member sites wait for staff review.
- My sources: members save up to 10 sites they trust, and Blesser checks them every 7 days (or on demand, once an hour) with the scan agent, without web search. Checks don't use the scan quota, and finds wait for staff review.
- Listings point at the funder's own page, not an aggregator's repost. Crawler finds on aggregator sites are followed to the official page, which is checked and stored with its deadline; finds with no official page wait for staff review. The agent may not save aggregator pages. Staff edit the aggregator list in Settings, and a backfill (dry run first) moves existing listings.
- Scans no longer pass over listings that only mention where a programme is held, such as London or Egypt.
- A follow-up on a finished scan uses one of the member's scans, and "Run again" shows how many are left.
- Pasting sources keeps the ones that couldn't be added, so they can be tried again.
- Backups include uploaded documents.
