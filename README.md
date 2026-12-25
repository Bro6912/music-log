# Music Log

A personal page that shows what you are playing on Spotify and keeps a log of what you have played.

- Current song with a large cover and live progress
- Your last 50 plays, updated every 10 seconds
- Skipped songs, marked as skipped, while the page is open in a browser
- Page colour taken from the album cover, in light and dark
- Hover a song to preview it, plus a custom cursor with a trail
- Optional private pages for your full history and playlists

Built with Next.js, Tailwind CSS, Prisma and PostgreSQL.

## Make your own

### 1. Copy the project

Click **Use this template** on GitHub, or clone it, then:

```bash
npm install
cp .env.example .env
```

### 2. Connect your Spotify

1. Open the [Spotify Recently Played widget](https://spotify-recently-played.jeffreyca.workers.dev/) and authorize it with your Spotify account. The site reads your songs from it, so it needs no Spotify keys.
2. Find your Spotify user ID. In Spotify, open your profile and choose **Share → Copy link to profile**. The ID is the part after `/user/`, without anything from `?` on.
3. Put it in `.env`:

```bash
SPOTIFY_USER_ID="your-id"
```

### 3. Run it

```bash
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Without a database you see your latest songs, up to 10.

### 4. Save your plays

Set `DATABASE_URL` in `.env` to a PostgreSQL database, then create the tables:

```bash
npx prisma7 migrate deploy
```

New plays are saved whenever the page is opened or the scheduled sync runs, and the list grows to 50.

### 5. Turn on the private pages (optional)

History, Playlists and Settings need a Spotify login. Only the account in `SPOTIFY_USER_ID` can sign in.

1. Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).
2. Add the redirect URI `http://127.0.0.1:3000/api/auth/callback/spotify`.
3. Fill in the remaining values in `.env`.
4. Sign in at `/login`.

## Put it online

1. Import your copy in [Vercel](https://vercel.com/new) and connect a PostgreSQL database, such as Prisma Postgres. It supplies `DATABASE_URL`.
2. Add your other values from `.env` as environment variables in Vercel. Change `NEXTAUTH_URL`, `AUTH_URL`, `AUTH_REDIRECT_PROXY_URL` and `SPOTIFY_REDIRECT_URI` to your site's address.
3. Run `npx prisma7 migrate deploy` against that database, then redeploy.
4. If you use the private pages, add `https://<your-domain>/api/auth/callback/spotify` as a redirect URI in your Spotify app.

### Log around the clock

`.github/workflows/sync.yml` saves new plays every 30 minutes. It is skipped until you add these in your GitHub repo, under **Settings → Secrets and variables → Actions**:

- Variable `SITE_URL`: your site's address, such as `https://<your-domain>`
- Secret `CRON_SECRET`: the same value as `CRON_SECRET` in Vercel

The widget only shows the last 10 plays, so a long gap between syncs can miss some.

## Settings

| Variable | Needed for | What it is |
|---|---|---|
| `SPOTIFY_USER_ID` | Everything | Your Spotify user ID |
| `LASTFM_USER` | Optional | Adds a link to your Last.fm profile |
| `DATABASE_URL` | Saving plays | PostgreSQL address |
| `DATABASE_URL_POOLED` | Optional | Pooled address for the running site |
| `CRON_SECRET` | Scheduled sync | Random text that protects the sync address |
| `NEXTAUTH_SECRET` | Private pages, skipped songs | Random text that protects logins and the skip log |
| `ENCRYPTION_SECRET` | Private pages | Random text that encrypts saved Spotify tokens |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | Private pages | From your Spotify app |
| `NEXTAUTH_URL`, `AUTH_URL`, `AUTH_REDIRECT_PROXY_URL`, `SPOTIFY_REDIRECT_URI` | Private pages | Your site's address, as shown in `.env.example` |

Make each random text with `openssl rand -base64 32`.

## Privacy

- Never commit `.env`. It is ignored by git, and none of these values belong in the code.
- Your last 50 plays, their times and your Spotify profile link are visible to anyone who opens your site.
- Your full history, playlists and settings are only visible after you sign in.

## Credits

Song data comes from [spotify-recently-played-readme](https://github.com/JeffreyCA/spotify-recently-played-readme). This project is not affiliated with Spotify.

## License

[MIT](LICENSE)
