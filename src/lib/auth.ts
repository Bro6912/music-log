import NextAuth from 'next-auth'
import SpotifyProvider from 'next-auth/providers/spotify'
import { db } from '@/lib/db'
import { encrypt } from '@/lib/crypto'
import { SPOTIFY_USER_ID } from '@/lib/widgets'

const SPOTIFY_SCOPES = [
  'playlist-read-private',
  'playlist-read-collaborative',
].join(' ')

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Spotify no longer accepts "localhost" in redirect URIs. It only accepts
  // HTTPS or a loopback IP such as http://127.0.0.1:3000. Next.js builds the
  // request URL from "localhost" in dev mode, so we pin the callback URL to
  // the loopback address. Set this in .env to change the address.
  redirectProxyUrl: process.env.AUTH_REDIRECT_PROXY_URL,
  providers: [
    SpotifyProvider({
      clientId: process.env.SPOTIFY_CLIENT_ID!,
      clientSecret: process.env.SPOTIFY_CLIENT_SECRET!,
      authorization: {
        // This provider version drops the login URL if only params are given.
        url: 'https://accounts.spotify.com/authorize',
        params: {
          scope: SPOTIFY_SCOPES,
          show_dialog: 'true',
        },
      },
    }),
  ],
  callbacks: {
    // Only the site owner can sign in.
    async signIn({ profile }) {
      const spotifyId = (profile as { id?: string } | undefined)?.id
      return !!SPOTIFY_USER_ID && spotifyId === SPOTIFY_USER_ID
    },
    // Save the Spotify tokens and put the database user ID into the token.
    // The Spotify provider sets token.sub to the Spotify user ID, but every
    // page and API route looks the user up by database ID.
    async jwt({ token, account, user, profile }) {
      if (!account || account.provider !== 'spotify') {
        return token
      }

      const spotifyId =
        (profile as { id?: string } | null)?.id ?? user?.id ?? token.sub

      if (!spotifyId || !account.access_token) {
        return token
      }

      const expiresAt = new Date(Date.now() + (account.expires_in ?? 3600) * 1000)
      const encryptedAccessToken = await encrypt(account.access_token)
      const encryptedRefreshToken = account.refresh_token
        ? await encrypt(account.refresh_token)
        : null

      const existingUser = await db.user.findUnique({ where: { spotifyId } })

      if (existingUser) {
        const updated = await db.user.update({
          where: { id: existingUser.id },
          data: {
            accessToken: encryptedAccessToken,
            ...(encryptedRefreshToken
              ? { refreshToken: encryptedRefreshToken }
              : {}),
            tokenExpiresAt: expiresAt,
            email: user?.email ?? existingUser.email,
            displayName: user?.name ?? existingUser.displayName,
          },
        })

        token.sub = updated.id
      } else {
        const created = await db.user.create({
          data: {
            spotifyId,
            email: user?.email ?? null,
            displayName: user?.name ?? null,
            accessToken: encryptedAccessToken,
            refreshToken: encryptedRefreshToken,
            tokenExpiresAt: expiresAt,
          },
        })

        token.sub = created.id
      }

      return token
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub
      }
      return session
    },
    // Next.js builds request URLs from "localhost" in dev. Send the user back
    // to the loopback address instead, so the session cookie stays on the
    // same host from start to end.
    async redirect({ url, baseUrl }) {
      const origin = process.env.AUTH_URL ?? baseUrl

      if (url.startsWith('/')) {
        return `${origin}${url}`
      }

      try {
        const target = new URL(url)

        if (target.hostname === 'localhost' || target.hostname === '127.0.0.1') {
          return `${origin}${target.pathname}${target.search}`
        }
      } catch {
        return origin
      }

      return url
    },
  },
  pages: {
    signIn: '/login',
  },
  session: {
    strategy: 'jwt',
  },
  secret: process.env.NEXTAUTH_SECRET,
})
