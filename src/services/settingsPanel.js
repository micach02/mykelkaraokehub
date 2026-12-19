// The ⚙️ Settings panel: opened from the header, the Karaoke Mode deck, or
// "🚫 Ads?" under the player (straight to its YouTube Premium section).

import { useSyncExternalStore } from 'react'

let state = { open: false, section: null }
const listeners = new Set()

function set(next) {
  state = next
  listeners.forEach((listener) => listener())
}

// section: id of the part to scroll to, e.g. 'premium'.
export function openSettings(section = null) {
  set({ open: true, section })
}

export function closeSettings() {
  set({ open: false, section: null })
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSettingsPanel() {
  return useSyncExternalStore(subscribe, () => state, () => state)
}
