# Security policy

UrbanNest holds names, phone numbers and records of where people live, so reports are taken
seriously. Thank you for making them carefully.

## Supported versions

Only the current `main` branch gets security fixes.

## Report a problem

**Please do not open a public issue, discussion or pull request.** Use either of these:

1. **GitHub (preferred):** open a
   [private report](https://github.com/UtshaBasak/UrbanNest/security/advisories/new). Only you and
   the maintainer can see it.
2. **Email:** <support.utsha@gmail.com>, with "Security" in the subject.

Tell us what someone could do with the problem, the steps or request that show it, and where in the
site or code it is.

## What happens next

You get a reply once the report has been read, then an assessment and, if it is confirmed, a fix and
a published advisory that credits you unless you would rather not be named. One person maintains the
project, so there is no promised response time. Do write again if a reply seems overdue.

## In scope

- The code in this repository: API, site, Docker, Compose and workflow files
- Reading or changing another person's account, bookings, requests or contact details
- Booking, reviewing or rating outside the rules the site shows

## Out of scope

- Denial of service and load tests
- Tricking people, and attacks on their devices
- Scanner reports without a problem that can be shown
- Problems in the services UrbanNest runs on rather than in how it uses them

## Known limits

These are known and listed under [Limitations](README.md#limitations): email addresses are not
checked at sign-up, and a forgotten password cannot be reset.

## Testing

Test on a copy of your own with `npm run demo`. Do not look at, keep or change other people's data
beyond what is needed to show the problem, and allow a reasonable time for a fix before you tell
others. Research that follows this policy will not be treated as an attack.
