import type { StickerCategory, StickerId } from '../utils/vaultStorage';

export const STICKER_CATEGORIES: Record<StickerCategory, StickerId[]> = {
  Hearts: ['heart-glow', 'two-hearts', 'spark-heart', 'pulse-heart'],
  Hugs: ['bear-hug', 'twin-smile', 'cozy-pair', 'warm-cheek'],
  Moods: ['mood-blush', 'mood-happy', 'mood-dream', 'mood-calm'],
  Goodnight: ['moon-stars', 'sleep-cloud', 'lantern-night', 'pillow-hug'],
};

export const STICKER_LABELS: Record<StickerId, string> = {
  'heart-glow': 'Heart glow',
  'two-hearts': 'Two hearts',
  'spark-heart': 'Spark heart',
  'pulse-heart': 'Pulse heart',
  'bear-hug': 'Bear hug',
  'twin-smile': 'Twin smile',
  'cozy-pair': 'Cozy pair',
  'warm-cheek': 'Warm cheek',
  'mood-blush': 'Blush mood',
  'mood-happy': 'Happy mood',
  'mood-dream': 'Dreamy mood',
  'mood-calm': 'Calm mood',
  'moon-stars': 'Moon and stars',
  'sleep-cloud': 'Sleep cloud',
  'lantern-night': 'Night lantern',
  'pillow-hug': 'Cozy moon',
};

interface StickerArtProps {
  id: StickerId;
  className?: string;
}

export function StickerArt({ id, className = 'h-12 w-12' }: StickerArtProps) {
  switch (id) {
    case 'heart-glow':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M32 52C32 52 10 38.5 10 23C10 16.5 15 12 21 12C25.2 12 29.1 14.3 32 18C34.9 14.3 38.8 12 43 12C49 12 54 16.5 54 23C54 38.5 32 52 32 52Z"
            fill="#F472B6"
          />
          <circle cx="22" cy="22" r="4" fill="#FDE2EF" />
        </svg>
      );
    case 'two-hearts':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M24 44C24 44 10 35 10 25C10 20.5 13.5 17 17.8 17C20.5 17 22.8 18.5 24 20.8C25.2 18.5 27.5 17 30.2 17C34.5 17 38 20.5 38 25C38 35 24 44 24 44Z"
            fill="#F7B3D1"
          />
          <path
            d="M41 50C41 50 28 42 28 32.5C28 28.4 31.2 25 35.2 25C37.8 25 40 26.5 41 28.6C42 26.5 44.2 25 46.8 25C50.8 25 54 28.4 54 32.5C54 42 41 50 41 50Z"
            fill="#F472B6"
          />
        </svg>
      );
    case 'spark-heart':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M32 50C32 50 14 38.5 14 25.5C14 20 18.2 16 23.2 16C26.7 16 29.9 17.9 32 21C34.1 17.9 37.3 16 40.8 16C45.8 16 50 20 50 25.5C50 38.5 32 50 32 50Z"
            fill="#F472B6"
          />
          <circle cx="16" cy="14" r="3" fill="#FDE2EF" />
          <circle cx="50" cy="12" r="2.5" fill="#F7B3D1" />
          <circle cx="52" cy="44" r="3" fill="#FDE2EF" />
        </svg>
      );
    case 'pulse-heart':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="22" fill="#4F2039" />
          <path
            d="M32 45C32 45 18 36 18 26.5C18 22.5 21.2 19.5 25 19.5C27.8 19.5 30.4 21 32 23.3C33.6 21 36.2 19.5 39 19.5C42.8 19.5 46 22.5 46 26.5C46 36 32 45 32 45Z"
            fill="#F7B3D1"
          />
        </svg>
      );
    case 'bear-hug':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="18" cy="24" r="5" fill="#F472B6" />
          <circle cx="29" cy="24" r="5" fill="#F472B6" />
          <circle cx="24" cy="35" r="12" fill="#F472B6" />
          <circle cx="35" cy="24" r="5" fill="#FFF0F6" />
          <circle cx="46" cy="24" r="5" fill="#FFF0F6" />
          <circle cx="40" cy="35" r="12" fill="#FFF0F6" />
          <circle cx="21" cy="34" r="2" fill="#282133" />
          <circle cx="38" cy="34" r="2" fill="#282133" />
          <circle cx="44" cy="34" r="2" fill="#282133" />
          <path d="M39 39C40 40.5 42 40.5 43 39" stroke="#282133" strokeWidth="2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'twin-smile':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="23" cy="36" r="11" fill="#FFF0F6" />
          <circle cx="39" cy="33" r="12" fill="#F7B3D1" />
          <circle cx="20" cy="34" r="1.8" fill="#282133" />
          <circle cx="26" cy="34" r="1.8" fill="#282133" />
          <circle cx="36" cy="32" r="1.8" fill="#282133" />
          <circle cx="43" cy="32" r="1.8" fill="#282133" />
          <path d="M29 19C29 19 24 15 24 12C24 10 26.5 9.5 29 12C31.5 9.5 34 10 34 12C34 15 29 19 29 19Z" fill="#F472B6" />
        </svg>
      );
    case 'cozy-pair':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="40" rx="18" ry="12" fill="#4F2039" />
          <circle cx="24" cy="29" r="9" fill="#FFF0F6" />
          <circle cx="40" cy="29" r="9" fill="#F472B6" />
          <circle cx="24" cy="29" r="2.2" fill="#282133" />
          <circle cx="40" cy="29" r="2.2" fill="#282133" />
        </svg>
      );
    case 'warm-cheek':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="17" fill="#FFF0F6" />
          <circle cx="25" cy="29" r="2.5" fill="#282133" />
          <circle cx="39" cy="29" r="2.5" fill="#282133" />
          <ellipse cx="21" cy="35" rx="4" ry="2.5" fill="#F472B6" opacity="0.7" />
          <ellipse cx="43" cy="35" rx="4" ry="2.5" fill="#F472B6" opacity="0.7" />
          <path d="M27 37C29.5 40 34.5 40 37 37" stroke="#282133" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'mood-blush':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="22" cy="29" r="10" fill="#F472B6" />
          <circle cx="41" cy="29" r="10" fill="#FFF0F6" />
          <path d="M19 42C24 49 40 49 45 42" stroke="#F7B3D1" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <path d="M32 22C32 22 27 18.5 27 15.5C27 13.8 29.5 13 32 15.3C34.5 13 37 13.8 37 15.5C37 18.5 32 22 32 22Z" fill="#FDE2EF" />
        </svg>
      );
    case 'mood-happy':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="19" cy="23" r="4" fill="#F7B3D1" />
          <circle cx="45" cy="23" r="4" fill="#F7B3D1" />
          <circle cx="32" cy="34" r="15" fill="#F7B3D1" />
          <circle cx="26" cy="32" r="2.2" fill="#282133" />
          <circle cx="38" cy="32" r="2.2" fill="#282133" />
          <path d="M27 38C29.5 41 34.5 41 37 38" stroke="#282133" strokeWidth="2.3" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'mood-dream':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="19" y="24" width="10" height="24" rx="5" fill="#FFF0F6" />
          <rect x="35" y="24" width="10" height="24" rx="5" fill="#F472B6" />
          <rect x="23" y="16" width="2.5" height="8" rx="1.2" fill="#F7B3D1" />
          <rect x="39" y="16" width="2.5" height="8" rx="1.2" fill="#FDE2EF" />
          <circle cx="24" cy="40" r="2" fill="#282133" />
          <circle cx="40" cy="40" r="2" fill="#282133" />
        </svg>
      );
    case 'mood-calm':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="17" fill="#FDE2EF" />
          <path d="M22 30C24 27 28 27 30 30" stroke="#282133" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <path d="M34 30C36 27 40 27 42 30" stroke="#282133" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <path d="M28 38C30 40 34 40 36 38" stroke="#282133" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'moon-stars':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M39 14C28.5 14 20 22.5 20 33C20 43.5 28.5 52 39 52C44 52 48.6 50.1 52 46.9C49.7 47.6 47.2 48 44.6 48C33.2 48 24 38.8 24 27.4C24 22.2 26 17.4 29.2 13.8C32.2 13.9 35.6 14 39 14Z"
            fill="#FFF0F6"
          />
          <circle cx="44" cy="21" r="3" fill="#F472B6" />
          <circle cx="50" cy="30" r="2" fill="#F7B3D1" />
        </svg>
      );
    case 'sleep-cloud':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M20 44H44C49.5 44 54 39.5 54 34C54 29 50.3 24.8 45.5 24.1C43.9 18.8 39 15 33.2 15C26.2 15 20.5 20.6 20.3 27.5C15.6 28.1 12 32.1 12 37C12 40.9 15.6 44 20 44Z"
            fill="#F7B3D1"
          />
          <circle cx="27" cy="33" r="2" fill="#282133" />
          <circle cx="37" cy="33" r="2" fill="#282133" />
        </svg>
      );
    case 'lantern-night':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="26" y="12" width="12" height="5" rx="2.5" fill="#F7B3D1" />
          <rect x="20" y="18" width="24" height="30" rx="12" fill="#F472B6" />
          <rect x="26" y="25" width="12" height="16" rx="6" fill="#FDE2EF" />
          <rect x="27" y="49" width="10" height="4" rx="2" fill="#F7B3D1" />
        </svg>
      );
    case 'pillow-hug':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="12" y="20" width="40" height="26" rx="13" fill="#4F2039" />
          <path d="M22 33C24 30 28 30 30 33" stroke="#F7B3D1" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <path d="M34 33C36 30 40 30 42 33" stroke="#F7B3D1" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </svg>
      );
  }
}
