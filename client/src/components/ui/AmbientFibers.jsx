import { useTheme } from '../../theme/themeContext.js';
import GhostFibers from './GhostFibers.jsx';

/**
 * Ambient background layer powered by React Bits GhostFibers.
 * Fixed to the viewport, non-interactive (pointer-events-none) so clicks pass through,
 * while mouse motion is tracked globally via window pointer events.
 */
export default function AmbientFibers({
  className = '',
  glowColor,
  waves = 0.65,
  twist = 1.2,
  threads = 72,
  fiberStyle = 'dots',
  volume = 0.45,
  thickness = 0.85,
  ...rest
}) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  // In dark mode use vibrant glow; in light mode use ink-style fibers
  const activeGlowColor = glowColor || (isDark ? '#8b5cf6' : '#114C5A');

  return (
    <div
      className={`pointer-events-none fixed inset-0 -z-10 overflow-hidden transition-opacity duration-700 ${
        isDark ? 'opacity-35' : 'opacity-20'
      } ${className}`}
      aria-hidden="true"
    >
      <GhostFibers
        glowColor={activeGlowColor}
        layers={3}
        twist={twist}
        threads={threads}
        fiberStyle={fiberStyle}
        depthOfField={0.85}
        hoverEffect="focus"
        intro={true}
        mouseInteraction={true}
        waves={waves}
        volume={volume}
        thickness={thickness}
        lightMode={!isDark}
        {...rest}
      />
    </div>
  );
}
