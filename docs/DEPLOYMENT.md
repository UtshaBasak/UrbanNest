# Deployment

[`render.yaml`](../render.yaml) describes one free web service on [Render](https://render.com) that
runs the API and serves the site. The database is a free [MongoDB Atlas](https://www.mongodb.com/atlas)
cluster.

## 1. The database

1. In Atlas, create a free **M0** cluster in **Singapore**.
2. Under **Database Access**, add a user with a generated password and the role **Read and write to
   any database**.
3. Under **Network Access**, add `0.0.0.0/0`. Render's free plan has no fixed address, so the
   password is what protects the database.
4. Choose **Connect > Drivers**, copy the connection string, put in the password, and add the
   database name before the question mark: `...mongodb.net/urbannest?...`

## 2. The service

1. In Render, choose **New > Blueprint** and pick this repository.
2. Paste the connection string when it asks for `MONGO_URI`. Render makes `JWT_SECRET` itself.
3. Choose **Apply** and wait for the first build.
4. Open `https://<name>.onrender.com/health`. It should say `"status":"ok"`.

A later push to `main` deploys by itself.

## 3. The administrator

Run this on your own computer, with `MONGO_URI`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the live
database in `backend/.env`:

```bash
npm run create-admin
```

Take them out again afterwards, so that local work does not reach the live database.

## Good to know

- A free service sleeps after 15 minutes without visitors. The next visit takes up to a minute.
- Set `SITE_URL` when you use a domain of your own.
- Demo data cannot be added with `NODE_ENV=production`. That is on purpose.
- The Docker image works on any other host: give it `MONGO_URI` and `JWT_SECRET`.
