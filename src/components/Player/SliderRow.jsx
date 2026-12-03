/** One labelled range control in a player card (icon + text label + tooltip). */
export function SliderRow({ icon, label, hint, min, max, step, value, onChange, onCommit }) {
  return (
    <label className="active-player-card__row" title={hint ?? label}>
      <span className="active-player-card__row-label" aria-hidden="true">
        <i className={`fa-solid fa-${icon}`} />
      </span>
      <span className="active-player-card__row-text">{label}</span>
      <input
        className="active-player-card__range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={onChange}
        onPointerUp={onCommit}
        onKeyUp={onCommit}
        aria-label={hint ? `${label} (${hint})` : label}
      />
    </label>
  );
}
