import { afterEach, describe, expect, it, vi } from 'vitest'
import { createYouTubeAdapter } from './youtubeAdapter'

const created = vi.hoisted(() => [])
vi.mock('../youtubeService', () => ({
  describePlayerError: (code) => ({ code }),
  loadYouTubeIframeApi: async () => ({
    PlayerState: {},
    Player: class {
      constructor(_mount, options) {
        created.push(options)
      }
    },
  }),
}))

afterEach(() => {
  created.length = 0
})

describe('YouTube player', () => {
  it('loads from youtube.com, so the viewer’s YouTube sign-in (Premium) can reach it', async () => {
    const adapter = createYouTubeAdapter(document.createElement('div'), { onStatus: () => {}, onError: () => {} })
    await vi.waitFor(() => expect(created).toHaveLength(1))
    expect(created[0].host).toBe('https://www.youtube.com')
    adapter.destroy()
  })
})
