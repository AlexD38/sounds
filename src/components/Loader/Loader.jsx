import './styles.css';

/**
 * Equalizer-style loading indicator, adapted from the "line-scale" loader of
 * loaders.css (MIT, https://github.com/connoratherton/loaders.css). Pure CSS,
 * inherits `color`.
 */
export function Loader({ size = 'md', label, className = '' }) {
  return (
    <span
      className={`eq-loader eq-loader--${size} ${className}`}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
    >
      <span />
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}
