'use client';
import { Icon } from '@/components/Icon';

type FullscreenButtonProps = {
  isFullscreen: boolean;
  supported: boolean;
  onToggle: () => void;
  className?: string;
};

export default function FullscreenButton({ isFullscreen, supported, onToggle, className = '' }: FullscreenButtonProps) {
  if (!supported) return null;
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`inline-flex items-center gap-1.5 text-caption text-mountain-meadow hover:text-caribbean-green ${className}`}
    >
      <Icon name={isFullscreen ? 'fullscreen_exit' : 'fullscreen'} className="text-[15px]" />
      {isFullscreen ? 'Exit full screen' : 'Full screen'}
    </button>
  );
}
