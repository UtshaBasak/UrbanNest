# API reference

Every address starts with `/api`. Requests and answers are JSON.

- A success answers `{ "data": … }`, often with a `message` that can be shown.
- Send `Accept-Language: bn` for messages and notifications in Bangla.
- A refusal answers `{ "message": "…" }`, and for a form also `errors: [{ "path", "msg" }]`.
- Lists take `page` and `limit` (at most 100) and answer with
  `pagination: { total, page, pages, limit }`.
- Every request that is not a GET needs the token from `GET /csrf-token` in the `X-CSRF-Token`
  header, together with the cookies.

**Who** says who may call an endpoint: everyone, anyone signed in (member), or one role. "Its owner"
and "its author" include administrators unless noted.

## Accounts

Where the bot check is on, `register`, `login` and `forgot-password` also need `turnstileToken`, the
token Cloudflare's widget gave. Each works once.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /auth/register` | everyone | Creates an account: `name`, `email`, `password`, `phone`, `role`, `profileImage` |
| `POST /auth/login` | everyone | Signs in with `email` and `password`, or answers `needsCode: true` |
| `GET /auth/options` | everyone | What this site has set up: `google`, `assistant`, and the public key of the bot check as `turnstile` or `null` |
| `GET /auth/google` | everyone | Opened in the browser: goes to Google |
| `GET /auth/google/callback` | everyone | Where Google sends the browser back to; ends on a page of the site |
| `GET /auth/google/new` | someone Google just confirmed | The `name` and `email` Google gave |
| `POST /auth/google/new` | someone Google just confirmed | Creates the account: `name`, `phone`, `role` |
| `POST /auth/login/code` | everyone, after `login` or Google | `code`, for accounts with two-step sign-in |
| `POST /auth/login/code/again` | the same | Sends another code, once a minute |
| `POST /auth/logout` | everyone | Signs out |
| `GET /auth/session` | everyone | The signed-in account, or `null` |
| `GET /auth/me` | member | The signed-in account |
| `PUT /auth/me` | member | Changes `name`, `phone`, `profileImage`, `language` (`en`, `bn`) or `mutedEmails` (`announcements`, `bookings`, `messages`, `rent`, `reviews`, `searches`, `viewings`) |
| `PUT /auth/password` | member | `currentPassword`, `newPassword`; signs out other devices. `currentPassword` is not needed when there is none yet |
| `GET /auth/safety` | member | `twoStep`, and `canTurnOn` |
| `PUT /auth/two-step` | member | `on`, `password` |
| `POST /auth/sign-out-others` | member | Signs out every other device |
| `GET /auth/me/export` | member | A JSON file with what this person put on the site |
| `POST /auth/confirmation` | member | Sends the link that confirms the address again |
| `POST /auth/confirm-email` | everyone | `token` from that link |
| `POST /auth/forgot-password` | everyone | `email`; sends a reset link, and never says whether there is an account |
| `POST /auth/reset-password` | everyone | `token` from that link, `newPassword`; signs in here and out everywhere else |
| `DELETE /auth/me` | member | Deletes the account and its data |

## Listings

| Endpoint | Who | What it does |
| --- | --- | --- |
| `GET /properties` | everyone | Search: `search`, `location`, `type`, `minPrice`, `maxPrice`, `bedrooms`, `minBedrooms`, `availabilityStatus`, `lat`, `lng`, `radius`, `area` (south,west,north,east), `sortBy`, `sortOrder` |
| `GET /properties/map` | everyone | The same search as points for a map, up to 500 |
| `GET /properties/facets` | everyone | Areas and types with their number of listings |
| `GET /properties/top-rated` | everyone | Best rated, `limit` |
| `GET /properties/suggested` | member | Like the ones saved and booked |
| `GET /properties/owner/:ownerId` | everyone | One owner's listings |
| `GET /properties/property-id/:propertyId` | everyone | By public ID |
| `GET /properties/:id` | everyone | One listing, with `bookedPeriods`, `views`, `saves`, and for a tenant `watching` |
| `POST /properties/:id/view` | everyone | Counts a look at it, once per person and day |
| `PUT /properties/:id/watch` | tenant | Tells them when it is free again; `DELETE` stops that |
| `GET /properties/:id/images/:index` | everyone | One photo, when photos are kept in the database |
| `POST /properties` | owner, admin | Publishes a listing |
| `PUT /properties/:id` | its owner | Changes the fields that are sent |
| `DELETE /properties/:id` | its owner | Hides it and declines waiting requests |

## Bookings and leaving early

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /bookings` | tenant | `property`, `startDate`, `endDate`, `message` |
| `GET /bookings/my` | member | A tenant's own, those for an owner's listings, or all for an admin; `status` |
| `PUT /bookings/:id/status` | its owner | `status` (`approved` or `rejected`), `rejectionReason` |
| `PUT /bookings/:id/cancel` | its tenant only | Cancels it |
| `DELETE /bookings/:id` | either side | Takes a finished booking out of your own list; for an administrator, erases it |
| `POST /leave-requests` | tenant | `bookingId`, `message` |
| `GET /leave-requests/my` | member | The requests that concern you; `status` |
| `PUT /leave-requests/:id/decision` | its owner | `decision` (`approve` or `reject`), `condition`, `note` |

`condition` is `immediate`, `end_of_month`, `end_of_next_month` or `end_of_current_booking`.

## Reviews and ratings

| Endpoint | Who | What it does |
| --- | --- | --- |
| `GET /reviews/property/:propertyId` | everyone | Reviews, the average and the spread of stars |
| `GET /reviews/my` | member | Reviews you wrote |
| `GET /reviews/my-properties` | owner | Reviews of your listings |
| `GET /reviews/can-review/check?propertyId=` | tenant | Whether you may review it |
| `POST /reviews` | tenant | `property`, `rating`, `comment` |
| `PUT /reviews/:id` | its author only | `rating`, `comment` |
| `DELETE /reviews/:id` | its author | Removes it |
| `PUT /reviews/:id/reply` | owner of the listing | `text`, the public answer; `DELETE` removes it |
| `POST /reports` | tenant, owner | Reports a `listing` or `review`: `kind`, `target`, `reason`. At most ten a day |
| `GET /ratings/:userId` | everyone | Ratings of a person; `context` |
| `GET /ratings/:userId/summary` | everyone | Averages as an owner and as a tenant |
| `GET /ratings/can-rate/check?rateeId=&context=` | member | Whether you may rate them |
| `POST /ratings` | member | `rateeId`, `context` (`owner` or `tenant`), `rating`, `comment`; again replaces |
| `DELETE /ratings/:id` | its author | Removes it |

## People, favourites and notifications

| Endpoint | Who | What it does |
| --- | --- | --- |
| `GET /users` | everyone | The directory; `role`, `search` by name |
| `GET /users/search?q=` | everyone | Up to ten people by name |
| `GET /users/:id` | everyone | A profile; contact details only for those who may see them |
| `GET /users/:id/avatar` | everyone | Their photo |
| `GET /users/:id/can-view-contact` | member | Whether you may see their contact details |
| `PUT /users/:id` | that person | Changes the profile, or `role` |
| `DELETE /users/:id` | that person | Deletes the account and its data |
| `GET /users/me/favourites` | tenant | Saved properties and owners |
| `POST /users/me/favourites` | tenant | `itemType` (`property` or `owner`), `itemId` |
| `DELETE /users/me/favourites/:itemType/:itemId` | tenant | Removes one |
| `GET /notifications/my` | member | Your notifications, the `unread` count and `unreadMessages`; `unreadOnly` |
| `PUT /notifications/:id/read`, `/unread` | member | Marks one |
| `PUT /notifications/read-all`, `/unread-all` | member | Marks all |
| `DELETE /notifications/:id` | member | Removes one |

## Invitations

| Endpoint | Who | What it does |
| --- | --- | --- |
| `GET /invites` | member | How many you `sent`, how many `joined`, and how many are `left` today |
| `POST /invites` | member with a confirmed address | `email`; writes to it once, and never says whether it has an account |

## Messages

Each booking has one conversation, open to its tenant and the owner of the property only.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `GET /messages` | tenant, owner | Your conversations, the latest first |
| `GET /messages/:bookingId` | its two people | The newest messages, `limit`; marks them as read. `seen` says whether the other person read yours |
| `POST /messages/:bookingId` | its two people | `text` |
| `PUT`, `DELETE /messages/:bookingId/block` | its two people | Blocks or unblocks the other person |
| `POST /messages/:bookingId/report` | its two people | `reason`; asks an administrator to look |

## Rent

A stay is divided into periods of thirty days, numbered from 0. Open to the two people of the booking.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `GET /rent/:bookingId` | both | The rent, the sums, and every period with its status |
| `PUT /rent/:bookingId/:index/paid` | owner | `method`, `amount`, `paidOn`, `note` |
| `DELETE /rent/:bookingId/:index/paid` | owner | Undoes it, until the tenant has confirmed |
| `PUT /rent/:bookingId/:index/confirm` | tenant | Confirms it |
| `GET /rent/:bookingId/:index/receipt` | both | The receipt as a PDF, once confirmed; `language` |

## Rental agreement

One for each booking, open to its two people.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `GET /agreements/:bookingId` | both | The text; for the owner also what to start from. The tenant sees it once it was sent |
| `PUT /agreements/:bookingId` | owner | `deposit`, `noticeDays`, `bills`, `rules`; `send` agrees to it and sends it |
| `PUT /agreements/:bookingId/confirm` | tenant | `version` they have read; after this the text is fixed |
| `GET /agreements/:bookingId/pdf` | both | The agreement as a PDF; `language` |

## Viewings

| Endpoint | Who | What it does |
| --- | --- | --- |
| `GET /viewings/property/:id` | everyone | The open times of a property, and yours if you took one |
| `GET /viewings/my` | tenant, owner | Your visits, or the times you offer; `upcoming` and `past` |
| `POST /viewings` | owner | `property`, `times` (1 to 20) |
| `PUT /viewings/:id/book` | tenant | Takes an open time; `note` |
| `PUT /viewings/:id/cancel` | either side | Cancels it. After a tenant cancels, the time is open again |

## Saved searches

| Endpoint | Who | What it does |
| --- | --- | --- |
| `GET /saved-searches` | tenant | Yours, newest first |
| `POST /saved-searches` | tenant | `name`, and `params` as in the address of the search page; up to 20 |
| `PUT /saved-searches/:id` | tenant | `paused` |
| `DELETE /saved-searches/:id` | tenant | Removes it |

## Verified owners

| Endpoint | Who | What it does |
| --- | --- | --- |
| `GET /verification/my` | owner | Whether you are verified, and your latest request |
| `POST /verification` | owner | `note`: how an administrator can check |

## Administration

All of these are for administrators. The lists take `search`.

| Endpoint | What it does |
| --- | --- |
| `GET /admin/stats` | Counts, bookings by status and six months of activity |
| `GET /admin/owners`, `/admin/tenants` | Accounts, with contact details |
| `GET /admin/properties` | Listings; `show` (`live`, `hidden` or `all`) |
| `GET /admin/reviews` | Reviews and ratings together |
| `PUT /users/:id/status` | `isActive`: turns an account off or on |
| `GET /admin/verifications` | Requests to be checked; `status`, those waiting by default |
| `PUT /admin/verifications/:id` | `decision` (`approve` or `reject`), `note` |
| `GET /admin/insights?days=` | Views, searches, areas and types over 7, 30 or 90 days |
| `GET /admin/content-reports` | Reported listings and reviews, the most often reported first |
| `PUT /admin/content-reports/:id` | `id` of the listing or review. `decision`: `keep`, or `remove` with a `reason` for its author |
| `GET /admin/reports` | Open reports with the last 30 messages of each |
| `PUT /admin/reports/:id/close` | Closes one |
| `PUT /admin/users/:id/verification` | Gives an owner the verified badge |
| `GET /admin/admins` | The administrators |
| `DELETE /admin/admins/:id` | Makes one an ordinary account again |
| `PUT /admin/properties/:id/restore` | Brings a hidden listing back |
| `GET /admin/bookings` | Every booking; `status` |
| `PUT /admin/bookings/:id/cancel` | `reason`; tells both sides |
| `GET /admin/viewings` | Visits to come that a tenant took |
| `PUT /admin/viewings/:id/cancel` | Cancels one and tells both sides |
| `GET /admin/announcements/audience` | How many people `audience` reaches |
| `POST /admin/announcements` | `audience` (`everyone`, `owners`, `tenants`, or `one` with `user`), `title`, `message`, `link`, `byEmail` |
| `GET /admin/activity` | What administrators did |
| `DELETE /admin/users/:id/verification` | Takes the verified badge away |
| `DELETE /admin/users/:id` | Deletes an account and its data |
| `DELETE /admin/properties/:id` | Deletes a listing with its bookings and reviews |
| `DELETE /admin/reviews/:id?type=` | Deletes a `property` review or a `user` rating |

## Live updates

A signed-in browser can open a Socket.IO connection (WebSocket only) at the site's own address. It gets
`new` with `notifications` or `messages`, and fetches those from the API. The server accepts no messages.

## Site

| Address | What it is |
| --- | --- |
| `GET /api/stats` | Public counts for the home page |
| `POST /api/searches` | Notes a search somebody sent, without who: `text` |
| `GET /api/searches/popular` | Places and kinds that several people looked for and found |
| `POST /api/assistant` | `messages`: up to nine turns of `role` (`user`, `assistant`) and `text`. Answers with `text` and up to four `listings` |
| `POST /api/client-errors` | Writes an error from a browser to the log: `message`, `stack`, `page` |
| `GET /health` | State of the server and the database, and the deployed commit |
| `GET /sitemap.xml`, `/robots.txt`, `/llms.txt`, `/.well-known/security.txt` | For search engines and researchers |
