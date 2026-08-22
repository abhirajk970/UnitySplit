/**
 * UnitySplitMark — The "Shared Loop" brand mark
 *
 * Two offset continuous ribbons passing through a central open diamond.
 * Reads as a `U` at distance; represents people, money, and context
 * returning to common ground up close.
 *
 * Uses currentColor so it inherits any text/CSS color context.
 * Three exports:
 *   <MarkOnly />       — 24px icon only
 *   <MarkWordmark />   — 32px mark + wordmark (default nav lockup)
 *   <AuthLockup />     — centered editorial lockup for auth screens
 */

/** Core SVG mark — inherits currentColor */
export const SharedLoopMark = ({ size = 24, className = '', 'aria-hidden': ariaHidden }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden={ariaHidden ?? true}
  >
    {/* Outer ribbon — left arc */}
    <path
      d="M8 10 C8 6 12 4 16 4 C22 4 26 8 26 14 C26 20 22 24 24 24 C22 24 18 28 18 34 C18 40 22 44 28 44 C34 44 38 40 38 34"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      fill="none"
      opacity="0.9"
    />
    {/* Inner ribbon — right arc */}
    <path
      d="M40 38 C40 42 36 44 32 44 C26 44 22 40 22 34 C22 28 26 24 24 24 C26 24 30 20 30 14 C30 8 26 4 20 4 C14 4 10 8 10 14"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      fill="none"
      opacity="0.6"
    />
    {/* Central open diamond — the agreement point */}
    <path
      d="M24 18 L28 24 L24 30 L20 24 Z"
      stroke="currentColor"
      strokeWidth="2"
      fill="none"
      strokeLinejoin="round"
    />
  </svg>
);

/** 24px mark-only lockup */
export const MarkOnly = ({ size = 24, color = 'currentColor', label = 'UnitySplit' }) => (
  <span style={{ color, display: 'inline-flex', alignItems: 'center' }} aria-label={label}>
    <SharedLoopMark size={size} aria-hidden={false} />
  </span>
);

/** 32px mark + wordmark — default rail/nav lockup */
export const MarkWordmark = ({ size = 32, linked = false }) => {
  const inner = (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '10px',
        color: 'var(--moss)',
      }}
    >
      <SharedLoopMark size={size} />
      <span
        style={{
          fontFamily: 'var(--font-ui)',
          fontWeight: 800,
          fontSize: size === 32 ? '1rem' : '0.875rem',
          letterSpacing: '-0.03em',
          color: 'var(--ink)',
          whiteSpace: 'nowrap',
        }}
      >
        UnitySplit
      </span>
    </span>
  );

  return inner;
};

/** Centered editorial lockup for auth screens */
export const AuthLockup = () => (
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-start',
      gap: '12px',
      marginBottom: '2rem',
    }}
    aria-label="UnitySplit"
  >
    <span style={{ color: 'var(--moss)', display: 'flex' }}>
      <SharedLoopMark size={40} />
    </span>
    <span
      style={{
        fontFamily: 'var(--font-ui)',
        fontWeight: 800,
        fontSize: '1.5rem',
        letterSpacing: '-0.04em',
        color: 'var(--ink)',
        lineHeight: 1,
      }}
    >
      UnitySplit
    </span>
  </div>
);

export default SharedLoopMark;
