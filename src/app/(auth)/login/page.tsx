'use client'

import { signIn } from 'next-auth/react'
import { useState } from 'react'

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false)

  const handleLogin = async () => {
    setIsLoading(true)
    await signIn('spotify', { callbackUrl: '/' })
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md text-center">
        <h1 className="text-4xl md:text-5xl font-serif font-normal tracking-tight mb-4">
          Music Log
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mb-10 text-lg leading-relaxed">
          Your personal Spotify listening dashboard. Track what you&apos;re playing, revisit your history, and explore your playlists.
        </p>

        <button
          onClick={handleLogin}
          disabled={isLoading}
          className="w-full px-6 py-3 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors duration-150 font-medium text-base"
        >
          {isLoading ? 'Connecting...' : 'Connect with Spotify'}
        </button>

        <p className="mt-8 text-sm text-gray-500 dark:text-gray-500">
          By continuing, you agree to Spotify&apos;s Terms of Service and Privacy Policy.
        </p>
      </div>
    </main>
  )
}