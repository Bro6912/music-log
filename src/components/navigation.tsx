import Link from 'next/link'
import { HeaderTools } from '@/components/header-tools'

export function Navigation() {
  return (
    <header className="site-header">
      <Link href="/" className="site-title">Music Log</Link>
      <HeaderTools />
    </header>
  )
}
