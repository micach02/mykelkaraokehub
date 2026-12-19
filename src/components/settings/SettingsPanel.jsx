import { useEffect } from 'react'
import { Modal } from '../common/Modal'
import { Button } from '../common/Button'
import { SettingRow } from '../common/SettingRow'
import { useScoring } from '../../context/ScoringContext'
import { getScoringSupport } from '../../services/scoring/audioAnalysisProvider'
import { useVideoLock } from '../karaoke/VideoLock'
import { useRoomSettings } from '../../services/roomSettings'
import { useInstallPrompt } from '../../hooks/useInstallPrompt'
import { useEmbedCookieCheck } from '../../hooks/useEmbedCookieCheck'
import { closeSettings, useSettingsPanel } from '../../services/settingsPanel'
import { cx } from '../../utils/classNames'

const CHECK = {
  checking: { icon: '⏳', text: 'Checking this browser…' },
  allowed: { icon: '✅', text: 'This browser lets YouTube’s player see your sign-in.' },
  blocked: { icon: '⚠️', text: 'This browser hides your sign-in from YouTube’s player, so YouTube can’t tell you have Premium and shows ads.' },
  unknown: { icon: 'ℹ️', text: 'This browser couldn’t be checked from here.' },
}

// Why Premium members can still see ads here, and what fixes it. YouTube's
// player sits inside this page (another site), so it only knows you have
// Premium if the browser shares your youtube.com sign-in with it.
function PremiumHelp({ open }) {
  const { status, recheck } = useEmbedCookieCheck(open)
  const site = window.location.hostname
  const check = CHECK[status]
  return (
    <section id="settings-premium" className="settings__section" aria-labelledby="settings-premium-title">
      <h3 id="settings-premium-title" className="settings__heading">🚫 Ads and YouTube Premium</h3>
      <p className="settings__text">The app can’t skip or block ads. With YouTube Premium, YouTube leaves them out, if its player here can see your sign-in.</p>
      <p className={cx('premium-check', `premium-check--${status}`)} role="status">
        <span className="premium-check__text"><span aria-hidden="true">{check.icon}</span> {check.text}</span>
        {status !== 'checking' && (
          <button type="button" className="premium-check__again" onClick={recheck}>Check again</button>
        )}
      </p>
      <ol className="room-panel__steps settings__steps">
        {status !== 'allowed' && (
          <li>
            <strong>Allow third-party cookies for {site}</strong> in this browser’s privacy settings. In Chrome: ⋮ → Settings →
            Privacy and security → Third-party cookies → <em>Sites allowed to use third-party cookies</em> → Add <code>{site}</code>.
            Then reload this page.
          </li>
        )}
        <li>
          <strong>Sign in at youtube.com in this same browser</strong> with your Premium account. A sign-in in the TV’s YouTube app
          or on your phone doesn’t count. With several Google accounts, switch to the Premium one there.
        </li>
        <li><strong>Not in a private / incognito window</strong>: those hide your sign-in too.</li>
      </ol>
      <div className="settings__actions">
        <a className="btn btn--secondary btn--sm" href="https://www.youtube.com/" target="_blank" rel="noopener noreferrer">
          <span className="btn__icon" aria-hidden="true">▶</span><span className="btn__label">Open youtube.com</span>
        </a>
      </div>
      <p className="settings__note">
        Test: play a video on youtube.com in this browser. Ads there too → this browser isn’t signed in with Premium. Some browsers
        (Safari, iPhone, some TVs) never share the sign-in; a laptop with Chrome over HDMI works best. Even then, YouTube decides.
      </p>
    </section>
  )
}

// ⚙️ Settings: everything in one place. (The switches under the player and
// in the Phone Remote panel are the same settings.)
export function SettingsPanel() {
  const { open, section } = useSettingsPanel()
  const { autoScore, setAutoScore, explainUnavailable } = useScoring()
  const scoring = getScoringSupport()
  const { locked, toggle: toggleLock } = useVideoLock()
  const [room, updateRoom] = useRoomSettings()
  const { canInstall, install } = useInstallPrompt()

  // Opened from "🚫 Ads?": go straight to that part.
  useEffect(() => {
    if (!open || !section) return undefined
    const id = window.requestAnimationFrame(() => document.getElementById(`settings-${section}`)?.scrollIntoView({ block: 'start' }))
    return () => window.cancelAnimationFrame(id)
  }, [open, section])

  return (
    <Modal
      open={open}
      onClose={closeSettings}
      title="⚙️ Settings"
      className="modal--settings"
      footer={<Button variant="primary" onClick={closeSettings}>Done</Button>}
    >
      <div className="settings">
        <section className="settings__section" aria-labelledby="settings-singing-title">
          <h3 id="settings-singing-title" className="settings__heading">🎤 Singing</h3>
          <SettingRow
            checked={autoScore && scoring.supported}
            disabled={!scoring.supported}
            onChange={(on) => {
              if (scoring.supported) setAutoScore(on)
              else {
                closeSettings()
                explainUnavailable()
              }
            }}
            title="Auto-score"
            description={scoring.supported
              ? 'Score every song from the microphone, or the singer’s phone.'
              : scoring.message}
            ariaLabel="Auto-score: score my singing whenever a song plays"
          />
          <SettingRow
            checked={locked}
            onChange={toggleLock}
            title="Lock video"
            description="Taps on the video do nothing, so nobody pauses it by accident. The ad’s Skip button still works."
            ariaLabel="Lock video: taps on the video do nothing, except ad Skip buttons"
          />
        </section>

        <section className="settings__section" aria-labelledby="settings-phones-title">
          <h3 id="settings-phones-title" className="settings__heading">📱 Phones</h3>
          <SettingRow
            checked={room.phonesControlAll}
            onChange={(on) => updateRoom({ phonesControlAll: on })}
            title="Phones can pause or skip any song"
            description={room.phonesControlAll ? 'Anyone with the QR code can pause or skip.' : 'Phones can only pause or skip their own song.'}
            ariaLabel="Phones can pause or skip any song (otherwise only the singer's own song)"
          />
          <SettingRow
            checked={room.takeTurns}
            onChange={(on) => updateRoom({ takeTurns: on })}
            title="Take turns"
            description={room.takeTurns ? 'New songs wait their turn, so one person can’t fill the queue.' : 'Songs play in the order they were added.'}
            ariaLabel="Take turns: new songs are queued so singers alternate"
          />
        </section>

        <PremiumHelp open={open} />

        <section className="settings__section" aria-labelledby="settings-app-title">
          <h3 id="settings-app-title" className="settings__heading">📲 App</h3>
          {canInstall ? (
            <div className="settings__actions">
              <Button size="sm" icon="📲" onClick={install}>Install as an app</Button>
            </div>
          ) : (
            <p className="settings__text">To open it quickly next time, bookmark this page. (Chrome on a laptop or Android also offers 📲 Install.)</p>
          )}
        </section>
      </div>
    </Modal>
  )
}
