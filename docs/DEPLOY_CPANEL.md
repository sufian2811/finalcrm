# Deploying on cPanel

This is a Next.js app. It needs Node.js running on the server; uploading the
files into `public_html` is not enough (Apache would just serve static files).
cPanel runs Node apps through **Setup Node.js App** (Phusion Passenger).

## 1. Put the code outside the web root

In cPanel **Terminal** (or SSH):

```bash
cd ~
git clone https://github.com/sufian2811/finalcrm.git finalcrm
```

Keep the app in `~/finalcrm`, **not** inside `public_html` or the subdomain's
document root. If you already cloned it into the subdomain folder (for example
`~/whatsapp.crm.ssearock.com`), delete the files from that folder so that no old
`index.html` is left there.

## 2. Create the Node.js app

cPanel > **Setup Node.js App** > **Create Application**:

| Field | Value |
| --- | --- |
| Node.js version | 20 or newer (the highest offered) |
| Application mode | Production |
| Application root | `finalcrm` |
| Application URL | `whatsapp.crm.ssearock.com` |
| Application startup file | `server.js` |

Under **Environment variables**, add every variable from `.env.example` with
real values (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `SMTP_GMAIL_USER`,
`SMTP_GMAIL_APP_PASSWORD`, `REMINDER_EMAIL_FROM`). Click **Create**.

## 3. Install and build

At the top of the app's page cPanel shows a command like
`source /home/USER/nodevenv/finalcrm/20/bin/activate && cd /home/USER/finalcrm`.
Copy it into Terminal, then:

```bash
npm ci
npm run build
```

`NEXT_PUBLIC_*` values are baked in at build time, so set the environment
variables **before** building, and rebuild whenever you change them. If the
variables are not visible in Terminal, create `~/finalcrm/.env.production`
with the same lines as `.env.example` (it is git-ignored).

Then click **Restart** on the app page and open the site.

### If `npm run build` is killed or runs out of memory

Shared hosting often limits memory. Build on your own computer instead (same
env vars in `.env.production`), then upload the `.next` folder into
`~/finalcrm/` and click **Restart**.

## 4. Supabase

- Apply the SQL in `supabase/migrations` (and `supabase/schema.sql` on a fresh
  project) in the Supabase SQL editor.
- Supabase > Authentication > URL Configuration: set **Site URL** to
  `https://whatsapp.crm.ssearock.com` and add
  `https://whatsapp.crm.ssearock.com/**` to **Redirect URLs**, so password reset
  links work.

## Updating later

```bash
source /home/USER/nodevenv/finalcrm/20/bin/activate && cd ~/finalcrm
git pull
npm ci
npm run build
```

Then click **Restart** in Setup Node.js App.

## Troubleshooting

- **You still see an old page:** an `index.html` is still in the domain's
  document root, or the Node.js app's Application URL is not this domain.
- **503 / "Incomplete response":** check `~/finalcrm/stderr.log`. Usually the
  build was not run, or an environment variable is missing.
