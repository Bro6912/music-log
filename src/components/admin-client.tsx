'use client'

import { useState } from 'react'

interface AdminClientProps {
  user: {
    id: string
    displayName: string | null
    email: string | null
  }
  initialSettings: Record<string, string>
}

interface Settings {
  history_count: number
  refresh_interval: number
  site_title: string
}

const DEFAULT_SETTINGS: Settings = {
  history_count: 30,
  refresh_interval: 15,
  site_title: 'Music Log',
}

export function AdminClient({ user, initialSettings }: AdminClientProps) {
  const [settings, setSettings] = useState<Settings>(() => ({
    ...DEFAULT_SETTINGS,
    history_count: parseInt(initialSettings.history_count || '30', 10),
    refresh_interval: parseInt(initialSettings.refresh_interval || '15', 10),
    site_title: initialSettings.site_title || 'Music Log',
  }))
  const [isSaving, setIsSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [syncResult, setSyncResult] = useState<string | null>(null)

  const handleChange = (key: keyof Settings, value: string | number) => {
    setSettings(prev => ({ ...prev, [key]: value }))
    setSaved(false)
    setError(null)
  }

  const handleSave = async () => {
    setIsSaving(true)
    setError(null)
    try {
      const response = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      })
      if (!response.ok) throw new Error('Failed to save settings')
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setIsSaving(false)
    }
  }

  const handleSync = async () => {
    setSyncing(true)
    setSyncResult(null)
    try {
      const response = await fetch('/api/admin/sync', {
        method: 'POST',
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Sync failed')
      setSyncResult(`Synced: ${data.tracksSynced} tracks, ${data.playlistsSynced} playlists`)
    } catch (err) {
      setSyncResult(`Error: ${err instanceof Error ? err.message : 'Sync failed'}`)
    } finally {
      setSyncing(false)
    }
  }

  return (
    <div className="container py-8 md:py-12 max-w-2xl">
      <header className="mb-8">
        <h1 className="text-3xl md:text-4xl font-serif font-normal mb-2">Settings</h1>
        <p className="text-muted-foreground">Manage your dashboard configuration</p>
      </header>

      {error && (
        <div className="mb-6 p-4 text-sm text-accent bg-accent/10 border border-accent/20 rounded" role="alert">
          {error}
        </div>
      )}

      <section className="card mb-8" aria-labelledby="display-heading">
        <h2 id="display-heading" className="text-lg font-medium mb-6 pb-3 border-b border-border">Display</h2>

        <div className="space-y-6">
          <div>
            <label htmlFor="site_title" className="label">Site Title</label>
            <input
              id="site_title"
              type="text"
              className="input"
              value={settings.site_title}
              onChange={e => handleChange('site_title', e.target.value)}
              placeholder="Music Log"
            />
            <p className="text-xs text-muted-foreground mt-1">Displayed in the browser tab and header</p>
          </div>

        </div>
      </section>

      <section className="card mb-8" aria-labelledby="history-heading">
        <h2 id="history-heading" className="text-lg font-medium mb-6 pb-3 border-b border-border">History</h2>

        <div className="space-y-6">
          <div>
            <label htmlFor="history_count" className="label">Tracks to Display</label>
            <input
              id="history_count"
              type="number"
              className="input w-32"
              min="10"
              max="200"
              step="10"
              value={settings.history_count}
              onChange={e => handleChange('history_count', parseInt(e.target.value, 10))}
            />
            <p className="text-xs text-muted-foreground mt-1">Number of recently played tracks shown on the History page</p>
          </div>
        </div>
      </section>

      <section className="card mb-8" aria-labelledby="refresh-heading">
        <h2 id="refresh-heading" className="text-lg font-medium mb-6 pb-3 border-b border-border">Auto-Refresh</h2>

        <div className="space-y-6">
          <div>
            <label htmlFor="refresh_interval" className="label">Refresh Interval (seconds)</label>
            <input
              id="refresh_interval"
              type="number"
              className="input w-32"
              min="5"
              max="300"
              step="5"
              value={settings.refresh_interval}
              onChange={e => handleChange('refresh_interval', parseInt(e.target.value, 10))}
            />
            <p className="text-xs text-muted-foreground mt-1">How often the Now Playing page checks for updates (minimum 5 seconds)</p>
          </div>
        </div>
      </section>

      <section className="card mb-8" aria-labelledby="sync-heading">
        <h2 id="sync-heading" className="text-lg font-medium mb-6 pb-3 border-b border-border">Data Sync</h2>

        <div className="flex items-center gap-4 flex-wrap">
          <button
            onClick={handleSync}
            disabled={syncing}
            className="btn btn-primary"
            aria-busy={syncing}
          >
            {syncing ? 'Syncing...' : 'Sync Now'}
          </button>
          {syncResult && (
            <span className="text-sm text-muted-foreground">{syncResult}</span>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Manually trigger a sync of your recently played tracks and playlists from Spotify.
          Once deployed, this also runs automatically every 30 minutes.
        </p>
      </section>

      <section className="card mb-8" aria-labelledby="account-heading">
        <h2 id="account-heading" className="text-lg font-medium mb-6 pb-3 border-b border-border">Account</h2>

        <div className="space-y-4 text-sm">
          <div className="flex justify-between py-2 border-b border-border">
            <span className="text-muted-foreground">Email</span>
            <span>{user.email || 'Not set'}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-border">
            <span className="text-muted-foreground">Display Name</span>
            <span>{user.displayName || 'Not set'}</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-muted-foreground">User ID</span>
            <code className="font-mono text-xs">{user.id}</code>
          </div>
        </div>
      </section>

      <div className="flex items-center justify-end gap-4 pt-4 border-t border-border">
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="btn btn-primary"
          aria-busy={isSaving}
        >
          {isSaving ? 'Saving...' : saved ? 'Saved!' : 'Save Settings'}
        </button>
      </div>
    </div>
  )
}