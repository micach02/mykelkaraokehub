import { cx } from '../../utils/classNames'

// One setting: title + what it means, switch on the right. Used by the
// ⚙️ Settings panel and the Phone Remote panel.
export function SettingRow({ checked, onChange, title, description, ariaLabel, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      className={cx('room-setting', checked && 'room-setting--on', disabled && 'room-setting--disabled')}
      onClick={() => onChange(!checked)}
    >
      <span className="room-setting__text">
        <span className="room-setting__title">{title}</span>
        <span className="room-setting__description">{description}</span>
      </span>
      <span className="auto-score__track room-setting__track" aria-hidden="true">
        <span className="auto-score__thumb" />
      </span>
    </button>
  )
}
