export const THEME_KEY = 'theme'

/** Runs before the first paint, so the page never flashes the wrong theme. */
export const THEME_SCRIPT = `(function () {
  var saved
  try { saved = localStorage.getItem('${THEME_KEY}') } catch (e) {}
  var system = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  document.documentElement.dataset.theme = saved === 'light' || saved === 'dark' ? saved : system
})()`

export function toggleTheme() {
  const root = document.documentElement
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
  root.dataset.theme = next
  try {
    localStorage.setItem(THEME_KEY, next)
  } catch {
    // Storage is blocked: the choice lasts until the page is reloaded.
  }
}
