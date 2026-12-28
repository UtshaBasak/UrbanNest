# Deployment

[`render.yaml`](../render.yaml) describes one free web service on [Render](https://render.com) that
runs the API and serves the site. The database is a free [MongoDB Atlas](https://www.mongodb.com/atlas)
cluster, and photos go to a free [Cloudinary](https://cloudinary.com) account.

## 1. The database

1. In Atlas, create a free **M0** cluster in **Singapore**.
2. Under **Database Access**, add a user with a generated password and the role **Read and write to
   any database**.
3. Under **Network Access**, add `0.0.0.0/0`. Render's free plan has no fixed address, so the
   password is what protects the database.
4. Choose **Connect > Drivers**, copy the connection string, put in the password, and add the
   database name before the question mark: `...mongodb.net/urbannest?...`

## 2. Photo storage

1. Sign in at [cloudinary.com](https://cloudinary.com), or create a free account.
2. Open **Settings > API Keys** and choose **Generate New API Key**. One key for this site alone can be
   switched off without affecting your other projects.
3. Keep the page open. You need the **cloud name**, the **API key** and the **API secret** next.

## 3. Email (optional)

The site sends from a Gmail account of yours. Render's free plan blocks the usual way of sending, so
this uses Gmail's web API.

1. In the [Google Cloud console](https://console.cloud.google.com), create a project and enable the
   **Gmail API**.
2. Under **Google Auth Platform**, set up the consent screen for **External** users. Then choose
   **Publish app**: while it is in testing, Google ends the permission after seven days.
3. Under **Clients**, create an OAuth client of the type **Web application** with the redirect address
   `https://developers.google.com/oauthplayground`. Note the client ID and secret.
4. Open the [OAuth Playground](https://developers.google.com/oauthplayground). Under the cog, choose
   **Use your own OAuth credentials** and enter both.
5. Enter the scope `https://www.googleapis.com/auth/gmail.send`, which can send and cannot read. Choose
   **Authorize APIs**, sign in as the sending account, then **Exchange authorization code for tokens**.
6. Note the **refresh token**. With the address (`SMTP_USER`) and the client ID and secret, that makes
   the four values you need.

A project that already sends this way from the same account can share its four values.

## 4. Google sign-in (optional)

1. In the [Google Cloud console](https://console.cloud.google.com), create a project named after the
   site. People see the name of its consent screen when they sign in.
2. Under **Google Auth Platform**, set up the consent screen for **External** users. Add no scopes: the
   name and the address need no review. Then choose **Publish app** under **Audience**.
3. Under **Clients**, create a client of the type **Web application** with these redirect addresses:
   - `http://localhost:5173/api/auth/google/callback` for your own computer
   - `https://<name>.onrender.com/api/auth/google/callback` for the live site
4. Note the client ID and secret for `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

A redirect address must match to the last character. If Google shows `redirect_uri_mismatch`, compare
it with the list. When you set `SITE_URL`, add that address too.

## 5. Bot check (optional)

[Turnstile](https://www.cloudflare.com/application-services/products/turnstile/) is free and needs no
website at Cloudflare. It needs the address of the site, so add it after the first deployment.

1. In the [Cloudflare dashboard](https://dash.cloudflare.com/?to=/:account/turnstile), open **Turnstile**
   and choose **Add widget**.
2. Add the hostname, such as `<name>.onrender.com`, choose the mode **Managed**, and leave pre-clearance
   off.
3. In Render, open the service, then **Environment**, and add the site key as `TURNSTILE_SITE_KEY` and the
   secret key as `TURNSTILE_SECRET_KEY`.
4. Open the sign-in page in a private window. The check should pass and the button come on.

If the check blocks people, remove both values. The forms then work without it. Leave them out on your
own computer, or add `localhost` to the widget.

## 6. The service

1. In Render, choose **New > Blueprint** and pick this repository.
2. Paste the connection string when it asks for `MONGO_URI`, the three Cloudinary
   values, the four email values, the two Google values and the two Turnstile values. Leave any of the
   last eight empty to go without. Render makes `JWT_SECRET` itself.
3. Choose **Apply** and wait for the first build. The name of the service in `render.yaml` becomes its
   address, `<name>.onrender.com`. Render adds a few letters when the name is taken.
4. Open `https://<name>.onrender.com/health`. It should say `"status":"ok"`.

A later push to `main` deploys by itself.

## 7. The administrator

1. Put your address in `ADMIN_EMAILS` when Render asks for it. Several are separated by commas.
2. Join on the site with that address, or sign in if you have an account.
3. Choose **Send me the link** if no email came, and open the link in the same browser.

The admin panel is then under **Dashboard**. This needs email. Without it, run this on your own
computer, with `MONGO_URI`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the live database in `backend/.env`:

```bash
npm run create-admin
```

Take them out again afterwards, so that local work does not reach the live database.

## 8. Google Search Console (optional)

It shows how people find the site, and lets you hand in the sitemap.

1. In [Search Console](https://search.google.com/search-console), add a property of the type **URL prefix**
   with the address of the site.
2. Choose **HTML tag** and copy only the text between the quotes after `content=`.
3. In Render, open the service, then **Environment**, and add it as `GOOGLE_SITE_VERIFICATION`.
4. When the site has restarted, choose **Verify**. Then open **Sitemaps** and hand in `sitemap.xml`.

## 9. Gemini (optional)

It turns on the assistant and a second look at new listings and reviews.

1. In [Google AI Studio](https://aistudio.google.com/apikey), choose **Create API key** in a project
   **without billing**. Google may use what it gets on the free tier to improve its products, and the
   Privacy page says so.
2. In Render, open the service, then **Environment**, and add it as `GEMINI_API_KEY`.

A project of its own keeps its limits apart from those of your other sites.

## 10. Encrypted phone numbers (recommended)

The order matters: whatever uses this database needs this version and the key before the stored numbers
change.

1. Update the code on every computer that uses this database. Older code would show the encrypted text.
2. Make a key, and keep it in a password manager. **Without it the numbers are lost.** Do not keep it
   next to a backup of the database.

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

3. Add it as `DATA_ENCRYPTION_KEY` to the `.env` on each of those computers, and then in Render under
   **Environment**. When the live site has started with it, it leaves a mark in the database by which the
   next steps can tell that the key is the same.
4. Make a backup of the database.
5. Run `npm run encrypt:phones -- --dry-run`, look at the numbers, then run it without `--dry-run`.
6. Look at your own profile on the site: your number should be there.

To stop using it, run `npm run encrypt:phones -- --undo`, take the key out of Render, and run the same
once more for numbers that were stored in between. Numbers that people typed into a description or a
message are not encrypted.

## Good to know

- A free service sleeps after 15 minutes without visitors. The next visit takes up to a minute.
- If Gmail stops sending, people with two-step sign-in get no code. Renew the refresh token (step 3), or
  run `npm run two-step:off -- <address>` with the live `MONGO_URI` in `backend/.env`.
- Set `SITE_URL` when you use a domain of your own.
- If you run the site at home on the live database, set `SITE_URL` there to the live address too. Links
  in emails you cause then open the live site.
- Demo data cannot be added with `NODE_ENV=production`. That is on purpose.
- The Docker image works on any other host: give it `MONGO_URI`, `JWT_SECRET` and the Cloudinary
  values.
- To move photos that are already in the database, put the live values in `backend/.env` and run
  `npm run migrate:images -- --dry-run`, then the same without `--dry-run`.
