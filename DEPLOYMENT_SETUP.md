# Staging deployment setup

This setup is for a public demo using the free Render web service and database, with the React frontend on Vercel. It is not configured for real student records or durable uploaded files.

## Before connecting the repository

1. Push this project to a private GitHub repository. The local SQLite database, local administrator credentials, and private uploads are excluded from Git.
2. Import the repository into Vercel with the project root as the root directory. Vercel will use the existing Vite build. Its initial API requests will not work until Render is connected, so do not share this preview yet.
3. Note the exact Vercel site origin, such as `https://your-project.vercel.app`, then create a Render Blueprint from the repository root using `render.yaml`. Enter that exact origin for `DJANGO_CSRF_TRUSTED_ORIGINS` and enter a new strong username and password for `DEPLOY_ADMIN_USERNAME` and `DEPLOY_ADMIN_PASSWORD`.
4. The Render build creates the first university administrator once, without printing its password. Remove both bootstrap variables from the Render service after the first successful deploy.
5. The Vercel rewrite forwards `/api/*` to `https://university-campus-api.onrender.com`. If Render assigns a different URL, update `vercel.json` to that exact URL and redeploy the frontend.
6. In the hosted Django admin, create a supervisor account and any complaint staff accounts. Staff accounts from the local SQLite database are not copied to PostgreSQL.

## Current demo limits

- Render's free web filesystem is temporary, so uploaded complaint and FYP files will not be durable. Add private object storage before relying on uploads.
- Render's free PostgreSQL database expires after 30 days and has no backups. Use a paid database before storing data that must be retained.
- Test the staff and supervisor sign-ins, public complaint intake/tracking, API health route, and file access on the preview deployment before sharing it.
