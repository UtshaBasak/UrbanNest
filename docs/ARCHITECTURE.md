# Architecture

UrbanNest is one Node.js process and one MongoDB database. The process runs the API and serves the
built site from the same address.

## A request, from start to end

1. [`server.js`](../backend/server.js) checks the settings, connects to MongoDB and starts listening.
   [`app.js`](../backend/app.js) builds the Express app without side effects, so tests can use it.
2. Health checks are answered first, then plain HTTP is sent to HTTPS in production.
3. Security headers, compression, logging, rate limits, the origin check and the CSRF check follow.
   The limits count visitors by address, so the app has to know how many proxies stand in front of it.
4. The route checks who is asking (`authenticateToken`, `authorize`, `checkOwnership`) and what they
   sent (`validate`).
5. The controller does the work. When it refuses, it throws an `HttpError`, and the error handler
   turns that into `{ "message": "…" }` with the right status.
6. Any other address gets the site, and React shows the page.

## Data

| Collection | Holds | Unique |
| --- | --- | --- |
| `users` | Tenants, owners and administrators, with their favourites | email |
| `properties` | Listings, with their photos | public ID |
| `bookings` | Requests and stays | |
| `leaverequests` | Requests to end a stay early | |
| `reviews` | A tenant's review of a property | tenant and property |
| `userratings` | A rating of a person, as an owner or as a tenant | rater, person and role |
| `notifications` | What a person should know about | |
| `agreements` | What both sides of a booking agreed on, copied in so it never changes | booking |
| `rentpayments` | Periods of rent that were reminded of, marked as paid or confirmed | booking and period |
| `conversations`, `messages` | What the two people of a booking write to each other | booking |
| `accountsafeties` | Two-step sign-in and known browsers, as hashes | person |
| `signincodes` | The code a person has to type, as a hash, for ten minutes | person |
| `wrongpasswords` | Wrong tries for an address, under a hash, for 15 minutes | key |
| `contentreports` | A request to look at a listing or review | one open per person and target |
| `searchlogs` | Searches people sent, without who, for 90 days | key |
| `invites` | Invitations, with the address as a keyed hash | address |
| `usagecounters` | Uses of something with a daily limit | name and day |
| `sitemarks` | What all servers on this database must agree on, such as the key | name |
| `watches` | A tenant who waits for a listing to be free | listing and person |
| `propertyviews` | One look at a listing, under a daily hash, for 90 days | key |
| `reports` | A request to an administrator to read one conversation | one open per person |
| `viewings` | Times to see a property: open, or taken by a tenant | |
| `savedsearches` | A tenant's filters. A new listing is checked against each with the query of the search page | |
| `verificationrequests` | Owners asking to be checked: a note, never a document | one waiting per owner |
| `auditlogs` | What administrators did, for a year | |
| `accounttokens` | Links sent by email, as hashes, until they are used or too old | hash |

## Bookings

```text
            owner approves               last day passes, or
 pending ───────────────────► approved ─────────────────────► completed
    │                            │      immediate leave
    ├── owner declines ► rejected│
    └── tenant cancels ► cancelled ◄── tenant cancels
```

- The total is the monthly rent for every 30 days, counted by the day and rounded to whole Taka.
- Dates that overlap an approved stay are refused when asking, and checked again when approving.
  Approvals for one property run one after another, so two cannot pass the check together.
- `settleBookings` is one of the regular jobs, which run at start-up and every ten minutes. It completes stays whose last day has
  passed, and switches properties between Available and Booked. Statuses an owner chose, such as Under
  Construction, are left alone.
- An early leave never makes a stay longer. Ending one that has not begun cancels it.

## Regular jobs

[`utils/jobs.js`](../backend/utils/jobs.js) runs what time changes by itself. Two servers may share one
database, and a free host sleeps, so every job can run twice, late, or at the same time as another:

- A reminder is claimed in the database in one step before it is sent, so only one server sends it.
- A reminder for something that has already begun is not sent.
- Reminders go out with `NODE_ENV=production` only. A computer that works on the live database would
  otherwise send some of them, with links to itself.

## Photos

The browser shrinks photos and sends them as JPEG data URLs. The API uploads them to Cloudinary, into
a folder named after the member, and stores only their addresses. The site asks Cloudinary for the
width it shows, in the best format the browser knows.

- An upload is all or nothing: when one photo fails, the ones that arrived are taken back.
- Photos that an edit or a deletion leaves unused are deleted from Cloudinary. A photo is only ever
  deleted from its own member's folder, and never while a listing or profile still shows it.

Without the Cloudinary settings, as in the demo and the tests, photos stay in the database. Lists then
ask MongoDB for everything except the bytes, and each photo gets an address such as
`/api/properties/<id>/images/0?v=<time of the last change>`, which can be cached for good because it
changes with the listing. `npm run migrate:images` moves such photos to Cloudinary later.

## Sessions

Signing in sets an HTTP-only, same-site cookie with a signed token that lasts seven days. Each
request loads the account, so a deactivated account or a changed password takes effect at once.
Changes also need the token from `/api/csrf-token` in the `X-CSRF-Token` header.

## Safe accounts

[`utils/signInSafety.js`](../backend/utils/signInSafety.js) is what happens between a right password and
being signed in.

- Five wrong passwords pause an address for 15 minutes, also one without an account. Google and a reset
  link still work. A browser the person used before is counted by itself, so a stranger cannot keep
  them out.
- With two-step sign-in, a right password or Google leaves a signed note in the browser and emails a
  code. Only both together sign in. Nobody becomes administrator before that. A reset link needs no
  code, because it comes to the same inbox.
- A cookie remembers the browser. The first one of an account is not news; the next ones are.
- New passwords are looked up in the leaks of Have I Been Pwned by the first five letters of a hash.
- All of it is kept in collections of its own, so that nothing that shows a person can show it.

When the site cannot send email, accounts with two-step sign-in cannot sign in with a password.
`npm run two-step:off -- <address>` helps one of them.

## Phone numbers

With `DATA_ENCRYPTION_KEY`, the database holds phone numbers encrypted with AES-256-GCM
([`utils/sealedPhone.js`](../backend/utils/sealedPhone.js)). A copy of the database alone does not show
them. The site shows them to the same people as before.

- The model encrypts what is written, and `presentUser()` opens what is read. Numbers from before stay
  readable, so both kinds can be mixed.
- Without the key, or with another one, a number is empty, and never its encrypted form. A server that
  notices at its start that its key does not fit stores new numbers as they are, so that the others can
  read them.
- The live site leaves an encrypted mark when it first starts with a key, and never replaces it. The
  script for the stored numbers refuses any key that does not open it.
- The search of the administrators opens the numbers and compares them itself.

## Google sign-in

The browser goes to Google and comes back with a one-time code, which the server swaps for a name and
an address ([`googleController.js`](../backend/controllers/googleController.js)). No script from Google
runs on the site. A signed cookie of ten minutes ties the trip to one browser.

- An account is found by its Google number first, then by its address.
- Someone new still has to give a phone number and choose a role. Until then nothing is stored: what
  Google said waits in a signed cookie for up to thirty minutes.
- Joining with a password does not check the address, so an unconfirmed account may have been made by
  someone else. When the owner of the address arrives through Google, the old password and all earlier
  sign-ins of that account stop working. A confirmed account keeps its password.
- An account that belongs to another Google number is refused, because an address can pass to another
  person.

## Bot check

With both Turnstile keys set, the forms to sign in, join and ask for a new password carry a token from
Cloudflare's widget ([`useBotCheck.jsx`](../frontend/src/hooks/useBotCheck.jsx)), which the server has
Cloudflare confirm ([`turnstile.js`](../backend/config/turnstile.js)). Only then does the content
policy allow Cloudflare's script and frame.

- The check comes after the form's own, because a token works once.
- When Cloudflare cannot be reached or refuses the secret key, people are let through and the log says
  so. The rate limits still apply. The other way round, a typing error in a setting would lock everyone
  out, the administrator too.
- Coming back from Google, replacing a password and confirming an address need no check: each already
  needs something only the right person has.

## The site

- [`src/api/client.js`](../frontend/src/api/client.js) makes the requests and
  [`queries.js`](../frontend/src/api/queries.js) has a hook for each one. A change names the data it
  affects, and TanStack Query fetches that again.
- [`src/index.css`](../frontend/src/index.css) holds the colours, type and shared classes. Dark mode
  gives the same names other values.
- [`public/theme-init.js`](../frontend/public/theme-init.js) sets the theme before the first paint.
  It is a file because the content policy blocks inline scripts.
- Every page except the home page is loaded when it is opened.

## Assistant

With `GEMINI_API_KEY`, a button in the corner opens a chat
([`assistantController.js`](../backend/controllers/assistantController.js)).

- Google's Gemini can use two tools: the search of the site, and the help texts in
  [`assistantHelp.js`](../backend/utils/assistantHelp.js). It is told to say nothing else, and to refuse
  other subjects. A change to how the site works belongs in those texts too.
- It gets no name, phone number or email address, and never sees descriptions, messages or bookings.
- The cards below an answer come from the server's own search, not from what the model wrote. Its text is
  shown as plain text.
- Thirty questions a day for each person, and a limit for the site. When Gemini does not answer, a plain
  search does.
- Conversations are not stored.

## Automatic checks

After a listing or a review is saved, [`utils/moderation.js`](../backend/utils/moderation.js) looks for
strong words, advertising, links, contact details in reviews, money asked before a visit, copied texts,
unusual rents and many reviews at once. The rules are in
[`moderationRules.js`](../backend/utils/moderationRules.js).

- What it finds becomes a report by the site itself, among those of members. Nothing is hidden by itself.
- A text an administrator has looked at is not reported again until it changes.
- With `GEMINI_API_KEY`, Google's Gemini gives the text one of five labels. It gets no phone numbers or
  email addresses, may use a fifth of the daily limit, and is left out when it does not answer.
- Private messages are never checked.

## Live updates

While someone is signed in and looking at the site, their page keeps a WebSocket open
([`utils/live.js`](../backend/utils/live.js), [`useLive.js`](../frontend/src/hooks/useLive.js)). A message
over it only names what is new, and the page fetches that from the API, with all its checks. The server
accepts nothing from the browser.

- The handshake needs the sign-in cookie and the site's own origin. A new password, signing out other
  devices or a deleted account closes the connections.
- A page in the background lets go after a minute, because open connections keep a free server awake.
- Without a connection the pages ask every 15 or 60 seconds.
- Several copies of the server would each reach their own visitors only. That needs an adapter for
  Socket.IO.

## Knowing what happens

- Each request has an id, in every line of the log about it and in the `X-Request-Id` of the answer.
- When something breaks in a browser, [`reportError.js`](../frontend/src/utils/reportError.js) sends the
  error and the path of the page to the log, without addresses or anything after a `?` or `#`.
- Views and searches are counted under a code that changes every day
  ([`utils/visitor.js`](../backend/utils/visitor.js)).
- After a push to `main`, the workflow **Live site** waits until `/health` names that commit.

## Shared links

Apps that show a card for a link read the HTML and run no scripts. So the server writes the title, text
and photo of a listing into the page before sending it, with the same as schema.org data for search
engines ([`utils/pageHead.js`](../backend/utils/pageHead.js)). Every other page gets the card of the site.
The development server of Vite does not do this; run `npm run build` and `npm start` to see it.

## Languages

The English text is the key. On the site, `t('Sign in')` looks it up in
[`src/i18n/bn.js`](../frontend/src/i18n/bn.js), which is downloaded only for Bangla. The language is
settled before the app is loaded, and the language button reloads the page, so `t()` works anywhere.
`rich()` does the same for a sentence with links in it.

The API has its own [`i18n/bn.js`](../backend/i18n/bn.js) for errors and notifications. The site sends
its language with every request, and saves it with the account. A notification is stored as a type
with names and dates ([`utils/notices.js`](../backend/utils/notices.js)), so it can be read in either
language later.

Types, statuses and amenities are stored in English and translated on the screen. A test in each
package fails when a text has no translation. Spellings of areas are in
[`utils/areas.js`](../backend/utils/areas.js).

## Email

[`config/mailer.js`](../backend/config/mailer.js) sends through a Gmail account: over Gmail's web API,
because free hosting often blocks the SMTP ports, or over SMTP with an app password. Without either,
nothing is sent and everything else works.

- Every notification is also an email to people who confirmed their address and did not switch that
  group off. Nobody waits for an email, and one that fails is logged.
- A link holds a random secret after the `#`, which browsers do not send to servers. The database has
  only its SHA-256 hash. A link works once: two days to confirm an address, one hour for a password.
- Asking for a reset link gets the same answer with or without an account, at most three links an hour
  are sent to one person, and the address that asks is limited too.

## Maps

The maps are [Leaflet](https://leafletjs.com) with tiles from
[OpenStreetMap](https://www.openstreetmap.org/copyright), and are downloaded only by pages that show one.
OpenStreetMap asks for its name in the corner and for the site's address with every tile. The site
sends no address to others, so the tile layer sets its own referrer policy. Its servers are run by
volunteers: a busy site should move to a paid tile service, which is one address in
[`useMap.js`](../frontend/src/components/map/useMap.js).

## Rent and PDFs

A booking keeps the monthly rent of the day it was made. Its periods of thirty days are worked out from
that when they are needed ([`utils/rent.js`](../backend/utils/rent.js)), so an early leave changes them by
itself. A period is stored only once something was said about it, and what was recorded stays.

[`utils/pdf.js`](../backend/utils/pdf.js) writes PDFs with [PDFKit](https://pdfkit.org) and the font Hind
Siliguri, which has Bangla and Latin letters.

## Administrators

An account whose address is in `ADMIN_EMAILS` becomes administrator
([`utils/adminAccess.js`](../backend/utils/adminAccess.js)). Joining does not check an address, so the
address has to be confirmed first. Someone else could join with it before the administrator does. The
link then arrives in the administrator's inbox, and opening it must not give the stranger's account the
role, so for these addresses the link works only while signed in to that account. The administrator
takes the account back by resetting its password, which signs the stranger out.

What an administrator does to others goes into the activity log. Nobody can change the log through the
site. When a person is deleted, their name goes from it too. Private messages are not in the panel: an
administrator sees the end of a conversation only after one of its two people reports it.
