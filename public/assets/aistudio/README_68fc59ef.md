# Run NOMZY locally

**Prerequisites:** Node.js and XAMPP.

1. Start **MySQL** in the XAMPP Control Panel.
2. In phpMyAdmin, create a database named `nomzy`.
3. If `.env` does not exist, copy `.env.example` to `.env`. Configure the MySQL connection there (XAMPP defaults are host `127.0.0.1`, port `3306`, user `root`, and an empty password).
4. Create the database tables:
   `npm run db:migrate`
5. Start the app:
   `npm run dev`
6. Open `http://localhost:3000`. The app seeds the initial menu the first time its API is used.

If you change the database schema later, run `npm run db:generate` and then `npm run db:migrate`.

## Deploying to Vercel

The Vercel frontend is built with `npm run build` into `dist/`; `api/[...path].ts` exposes the Express API as a Vercel Function. Add `SQL_HOST`, `SQL_PORT`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_DB_NAME` to the Vercel project's environment variables using a cloud-hosted MySQL database. XAMPP on your computer is not reachable by Vercel. Apply the migrations to that cloud database before using the deployed menu; the initial catalog is seeded when its category table is empty.

## Password reset delivery

Password reset codes are six digits, expire after 10 minutes, and are limited to five attempts. Generate a private, persistent secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and set it as `PASSWORD_RESET_SECRET` in `.env`. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` in `.env` to send reset emails. To also send codes by text, configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER`; saved phone numbers must include the country code (for example, `+85512345678`). Keep provider credentials in `.env` and never put them in source code or chat.
