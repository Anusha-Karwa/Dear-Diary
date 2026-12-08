import { useReducedMotion } from 'framer-motion';
import { useSettings } from './useSettings';

/**
 * True when animations should play: the in-app setting is on AND the OS
 * isn't asking for reduced motion. Use it to skip confetti, floaty loops, etc.
 * (Framer Motion transitions are handled globally by <MotionConfig> in App.)
 */
export function useMotionOK(): boolean {
  const { animations } = useSettings();
  const osReduced = useReducedMotion();
  return animations && !osReduced;
}
