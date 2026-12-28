# Changelog

All notable changes are listed here, in the style of [Keep a Changelog](https://keepachangelog.com).
Versions follow [Semantic Versioning](https://semver.org).

## [Unreleased]

## [1.0.0] - 2026-12-29

The first numbered release. The site was rebuilt, and is live at <https://urbannest-bd.onrender.com>.

### Added

- Phone numbers can be stored encrypted, with a script for the ones already there
- An assistant that finds places and explains the site, with Google's Gemini, for sites that set it up
- New listings and reviews are checked for fraud, insults and advertising, by rules and, with a key, by
  Google's Gemini. An administrator decides.
- Messages and notifications arrive at once, and a message shows when it was seen
- Your last searches and popular places under the search box, and searching by voice
- A welcome for new members, and invitations to friends
- A list of what a new password needs, and a button back to the top of long pages
- Insights for administrators: views, searches, areas and types over 7, 30 or 90 days
- Errors in a browser reach the server's log, and every answer carries an `X-Request-Id`
- A check on GitHub that each merge went live
- Two-step sign-in with a code by email, also after Google
- A pause of 15 minutes after five wrong passwords, and a check for passwords from known leaks
- An email about a sign-in from a new browser and about a changed password
- Signing out every other device, and a file with all your data
- Members can report a listing or a review, and administrators keep it or take it down
- Owners can answer reviews
- Tenants hear when a listing they wait for is free again, and when one they saved costs less
- Listings show how often they were opened and saved
- A shared listing shows its own title, rent, area and photo, and search engines get the same as data
- A picture for links to the site, `/llms.txt`, and a setting for Google Search Console
- A bot check by Cloudflare Turnstile when signing in, joining or asking for a new password, for sites
  that set it up
- Joining and signing in with Google, for sites that set it up. An account without a password can choose
  one in Settings.
- An admin panel for the whole site: bookings, viewings, hidden listings, editing members, announcements,
  the list of administrators and a log of what they did
- An address in `ADMIN_EMAILS` becomes administrator once it is confirmed
- Randomised tests for searching, rent and texts
- A rental agreement for each approved booking, with house rules and a deposit, which both sides confirm
  and download as a PDF
- Rent records with a PDF receipt in Bangla or English, and a reminder before rent is due
- Messages for each booking, with unread counts, blocking and reporting
- Viewing appointments: owners offer times, a tenant takes one, either side can cancel, and both are
  reminded
- Saved searches, with a notification when a new listing matches
- Map search: a map next to the list, a search in the area it shows, and a pin that owners place when
  they list a home
- Verified owners: an owner asks for a check, an administrator decides, and a badge shows on the profile
  and the listings
- Email through a Gmail account: confirming an address, replacing a forgotten password, and news about
  bookings and reviews, which each person can switch off
- The whole site in Bangla, with a language button; notifications and errors follow the choice
- Search finds an area in Bangla or English, in its common spellings
- New design in light and dark, for phones first, with shared components and illustrations
- Home page with search, areas, types, best rated, picked for you and seen recently
- Live totals and taken dates on listings, a photo viewer, amenities and a map link
- Search filters that live in the address
- Reasons when declining a request; reviews and ratings notify the person they are about
- Admin overview with six months of activity, and switching accounts off and on
- Photos are stored on Cloudinary and shown in a fitting size, with a script to move existing ones
- Password change, which signs out other devices
- How it works, About, Contact, Privacy and Terms pages
- `npm run demo` and `npm run seed`
- `sitemap.xml`, `robots.txt` and `security.txt`
- Dockerfile, Compose file and Render Blueprint
- Tests for the API and the site, ESLint, Prettier, and CI that runs them
- OpenSSF Scorecard, a weekly public score of how safely the repository is maintained
- Community files, issue and discussion forms, wiki and project board

### Changed

- The texts speak of property instead of only homes, and the listing form follows the type: fitting
  fields, features and examples for homes, shops, commercial space and land. Land is measured in katha
  or decimal.
- Removing a finished booking from your history hides it for you only. The other side keeps it.
- The API serves the built site itself, with a strict content policy
- Photos kept in the database are sent as addresses that browsers can cache, not inside every response
- A stay completes by itself after its last day, and the home becomes available again
- New passwords need 8 characters with a letter and a number
- Listing photos must be uploaded or have an `https` address, and SVG files are refused

### Fixed

- The menu button did not fit beside the others on the smallest phones
- Tenants' names, email addresses and phone numbers could be read by anyone
- Two overlapping requests approved at the same moment could both succeed
- Normal browsing could use up the limit on sign-in attempts
- On Render, all visitors shared the limits on requests and sign-in attempts
- A leave request could show an end date after the booking's own
- Administrators could not save their profile
- Prices showed the wrong currency on the owner dashboard
- The home page showed made-up numbers, and the footer contact details that were not ours

[Unreleased]: https://github.com/UtshaBasak/UrbanNest/compare/v1.0.0...main
[1.0.0]: https://github.com/UtshaBasak/UrbanNest/releases/tag/v1.0.0
