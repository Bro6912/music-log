'use client'

import Link from 'next/link'
import { useSession, signOut } from 'next-auth/react'
import { usePathname } from 'next/navigation'
import { HeaderTools } from '@/components/header-tools'

const navItems = [
  { href: '/', label: 'Now Playing' },
  { href: '/history', label: 'History' },
  { href: '/playlists', label: 'Playlists' },
  { href: '/admin', label: 'Settings' },
] as const

export function Navigation() {
  const { data: session } = useSession()
  const pathname = usePathname()

  return (
    <header className="site-header">
      <Link href="/" className="site-title">Music Log</Link>

      {/* Visitors only see the title. The owner signs in at /login. */}
      {session && (
        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2" aria-label="Main navigation">
          {navItems.map(item => (
            <Link
              key={item.href}
              href={item.href}
              className={pathname === item.href ? 'underline underline-offset-4' : 'text-muted-foreground'}
              aria-current={pathname === item.href ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
          <button
            onClick={() => signOut({ callbackUrl: '/' })}
            className="text-muted-foreground cursor-pointer"
          >
            Sign out
          </button>
        </nav>
      )}

      <HeaderTools />
    </header>
  )
}
