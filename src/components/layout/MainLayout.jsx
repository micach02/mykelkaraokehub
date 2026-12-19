import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Header } from './Header'
import { GLOBAL_SEARCH_ID, HOME_SEARCH_ID } from '../../config/domIds'
import { Sidebar } from './Sidebar'
import { MobileNav } from './MobileNav'
import { MiniPlayerBar } from './MiniPlayerBar'
import { PlayerStage } from '../karaoke/PlayerStage'
import { Queue } from '../karaoke/Queue'
import { SongPicker } from '../songs/SongPicker'
import { RoomPanel } from '../room/RoomPanel'
import { SettingsPanel } from '../settings/SettingsPanel'
import { ScoringFlow } from '../scoring/ScoringFlow'
import { Modal } from '../common/Modal'
import { Loading } from '../common/Loading'
import { useKaraokeActions, useKaraokeState } from '../../context/KaraokeContext'
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts'
import { useIdle } from '../../hooks/useIdle'
import { useSpatialNavigation } from '../../hooks/useSpatialNavigation'
import { useInView } from '../../hooks/useInView'
import { exitFullscreen, getFullscreenElement } from '../../utils/fullscreen'
import { cx } from '../../utils/classNames'
import { ServerWaking } from './ServerWaking'

// App shell. The player is rendered here, in the same tree position on every
// page, so it never remounts: navigating or entering Karaoke Mode only changes
// layout classes around it.
export function MainLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const isKaraokeMode = location.pathname === '/karaoke'
  const isQueuePage = location.pathname === '/queue'
  const rootRef = useRef(null)
  const topRef = useRef(null)
  const [queueOpen, setQueueOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  // What the song picker opens with ('' = empty search box).
  const [picker, setPicker] = useState({ query: '', key: 0 })
  const { isPlaying, currentSong, queue, lastPlayedSong } = useKaraokeState()
  // Fresh visit with nothing to play: hide the empty player so the search
  // comes first. It stays mounted (just hidden) and reappears when a song is
  // picked, or after a song ends (to show "Queue is empty").
  const stageHidden = !isKaraokeMode && !currentSong && queue.length === 0 && !lastPlayedSong
  const actions = useKaraokeActions()
  // Phones: the mini player only shows once the big player is scrolled away.
  const playerInView = useInView(topRef, { enabled: !isKaraokeMode && !stageHidden })
  const controlsHidden = useIdle(4000, isKaraokeMode && isPlaying && !queueOpen && !pickerOpen)

  const openQueue = useCallback(() => setQueueOpen(true), [])
  const openPicker = useCallback((query) => {
    setPicker((p) => ({ query: typeof query === 'string' ? query : '', key: p.key + 1 }))
    setPickerOpen(true)
  }, [])

  // Close sheets when the page changes, and leave app-level fullscreen when
  // leaving Karaoke Mode.
  useEffect(() => {
    setQueueOpen(false)
    setPickerOpen(false)
    if (!isKaraokeMode && getFullscreenElement() === document.documentElement) exitFullscreen()
  }, [location.pathname, isKaraokeMode])

  // query (optional): start with this search. Also used as a click handler,
  // so anything that isn't a string means "no search".
  const browse = useCallback((query) => {
    setQueueOpen(false)
    if (isKaraokeMode) {
      openPicker(query)
      return
    }
    if (typeof query === 'string' && query) {
      navigate({ pathname: '/', search: `?${new URLSearchParams({ q: query, yt: '1' })}` })
      return
    }
    navigate('/')
    window.requestAnimationFrame(() => {
      const input = document.getElementById(HOME_SEARCH_ID) ?? document.getElementById(GLOBAL_SEARCH_ID)
      input?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      input?.focus({ preventScroll: true })
    })
  }, [isKaraokeMode, navigate, openPicker])

  // A video on screen: the page background holds still; Karaoke Mode drops it
  // (see theme.css). Keeps the GPU for the video on TVs.
  useEffect(() => {
    const root = document.documentElement
    root.toggleAttribute('data-video', Boolean(currentSong))
    root.toggleAttribute('data-karaoke', isKaraokeMode)
    return () => {
      root.removeAttribute('data-video')
      root.removeAttribute('data-karaoke')
    }
  }, [currentSong, isKaraokeMode])

  // TV remote D-pad: arrows move between controls in Karaoke Mode.
  useSpatialNavigation(isKaraokeMode)

  useKeyboardShortcuts({
    '/': () => {
      const input = document.getElementById(GLOBAL_SEARCH_ID)
      if (input && input.offsetParent !== null) input.focus()
      else browse()
    },
    ...(isKaraokeMode && {
      space: actions.togglePlay,
      k: actions.togglePlay,
      n: actions.skipSong,
      f: () => actions.toggleFullscreen(document.documentElement),
      q: openQueue,
      a: openPicker,
      escape: () => navigate('/'),
    }),
  })

  return (
    <div
      ref={rootRef}
      className={cx('app', isKaraokeMode && 'app--karaoke', controlsHidden && 'app--controls-hidden', stageHidden && 'app--stage-hidden')}
    >
      <a href="#main" className="skip-link">Skip to content</a>
      {!isKaraokeMode && <Header />}
      <ServerWaking />

      <div ref={topRef} className={cx('app__top', isQueuePage && 'app__top--solo')}>
        <PlayerStage isKaraokeMode={isKaraokeMode} onBrowse={browse} />
        {/* The Queue page is the queue: no second copy beside the player. */}
        {!isKaraokeMode && !isQueuePage && <Sidebar onBrowse={browse} />}
      </div>

      <main id="main" className="app__main" tabIndex={-1}>
        <Suspense fallback={<Loading label="Loading…" />}>
          <Outlet context={{ openQueue, openPicker }} />
        </Suspense>
      </main>

      {!isKaraokeMode && <MiniPlayerBar onOpenQueue={openQueue} hidden={playerInView} />}
      {!isKaraokeMode && <MobileNav />}

      <Modal open={queueOpen} onClose={() => setQueueOpen(false)} title="Queue" variant="sheet">
        <Queue variant="sheet" onBrowse={browse} />
      </Modal>
      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title="Add songs" className="modal--wide">
        <SongPicker key={picker.key} initialQuery={picker.query} />
      </Modal>
      <RoomPanel />
      <SettingsPanel />
      <ScoringFlow />
    </div>
  )
}
