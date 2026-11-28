import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { __resetReactionsForTests, showReaction } from './reactionBus'

beforeEach(() => {
  vi.useFakeTimers()
  __resetReactionsForTests()
})
afterEach(() => vi.useRealTimers())

describe('reactions on the TV', () => {
  it('shows at most ~4 a second however many phones tap, so a big party costs the TV no more', () => {
    let shown = 0
    // 8 phones, each tapping as fast as their phone allows, for 2 seconds.
    for (let t = 0; t < 2000; t += 50) {
      for (let phone = 0; phone < 8; phone += 1) if (showReaction({ emoji: '👏', senderId: `phone-${phone}` })) shown += 1
      vi.advanceTimersByTime(50)
    }
    expect(shown).toBeLessThanOrEqual(8)
    expect(shown).toBeGreaterThanOrEqual(7)
  })

  it('still ignores one phone tapping faster than it allows', () => {
    expect(showReaction({ emoji: '🔥', senderId: 'mika' })).toBe(true)
    vi.advanceTimersByTime(300)
    expect(showReaction({ emoji: '🔥', senderId: 'mika' })).toBe(false)
    vi.advanceTimersByTime(200)
    expect(showReaction({ emoji: '🔥', senderId: 'mika' })).toBe(true)
  })
})
