import { describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useEmbedCookieCheck } from './useEmbedCookieCheck'

// The online setup: the karaoke server is another site, like YouTube.
vi.mock('../services/apiClient', () => ({
  IS_HOSTED_SERVER: true,
  apiUrl: (path) => `https://karaoke-server.example${path}`,
}))

const frame = () => document.querySelector('iframe[src="https://karaoke-server.example/api/embed-check"]')
const answer = (ok, origin = 'https://karaoke-server.example') =>
  act(() => window.dispatchEvent(new MessageEvent('message', { origin, data: { type: 'mkh-embed-check', ok } })))

describe('YouTube Premium check', () => {
  it('asks the server’s page, embedded, and reports a browser that blocks embedded sign-ins', () => {
    const { result } = renderHook(() => useEmbedCookieCheck(true))
    expect(result.current.status).toBe('checking')
    expect(frame()).toBeTruthy()
    answer(true, 'https://somewhere-else.example') // only the server's page counts
    expect(result.current.status).toBe('checking')
    answer(false)
    expect(result.current.status).toBe('blocked')
    expect(frame()).toBeNull() // cleaned up
  })

  it('reports an allowing browser, and checks again on request', () => {
    const { result } = renderHook(() => useEmbedCookieCheck(true))
    answer(true)
    expect(result.current.status).toBe('allowed')
    act(() => result.current.recheck())
    expect(result.current.status).toBe('checking')
    expect(frame()).toBeTruthy()
  })

  it('does nothing until the Settings panel is open', () => {
    renderHook(() => useEmbedCookieCheck(false))
    expect(frame()).toBeNull()
  })
})
