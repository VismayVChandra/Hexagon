import { useId } from 'react';
import { BEE_BACK, BEE_BODY, BEE_DEFS } from './beeArt';
import { Face, Hat } from './outfits';
import { useStore } from '../store/store';

/** Gradient and clip ids must be unique per drawing: a copy inside a hidden element (the header on Home) would otherwise break every other bee. */
const scoped = (markup: string, uid: string) => markup.replace(/hx(Bg|Glow|Honey|Clip)/g, `hx$1${uid}`);

export type BeePose = 'idle' | 'waving' | 'cheering' | 'celebrating' | 'sleepy' | 'focused' | 'streak' | 'sad';

const INK = '#2B1A06';
const HONEY = '#FFC933';
const stroke = { fill: 'none', stroke: INK, strokeLinecap: 'round' as const };

/** Little honey hexagons for a celebration. */
const hexAt = (cx: number, cy: number, r: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    return `${Math.round(cx + r * Math.cos(a))},${Math.round(cy + r * Math.sin(a))}`;
  }).join(' ');

function Eyes({ pose }: { pose: BeePose }) {
  const open = (
    <>
      <circle cx="214" cy="262" r="19" fill={INK} />
      <circle cx="298" cy="262" r="19" fill={INK} />
      <circle cx="220" cy="255" r="6" fill="#fff" />
      <circle cx="304" cy="255" r="6" fill="#fff" />
    </>
  );
  switch (pose) {
    case 'cheering':
    case 'celebrating':
    case 'streak':
      return (
        <>
          <path d="M194 272 Q214 238 234 272" {...stroke} strokeWidth="11" />
          <path d="M278 272 Q298 238 318 272" {...stroke} strokeWidth="11" />
        </>
      );
    case 'sleepy':
      return (
        <>
          <path d="M194 258 Q214 284 234 258" {...stroke} strokeWidth="11" />
          <path d="M278 258 Q298 284 318 258" {...stroke} strokeWidth="11" />
        </>
      );
    case 'focused':
      return (
        <>
          <ellipse cx="214" cy="268" rx="19" ry="13" fill={INK} />
          <ellipse cx="298" cy="268" rx="19" ry="13" fill={INK} />
          <path d="M188 236 L238 248" {...stroke} strokeWidth="10" />
          <path d="M324 236 L274 248" {...stroke} strokeWidth="10" />
        </>
      );
    case 'sad':
      return (
        <>
          {open}
          <path d="M190 240 L236 226" {...stroke} strokeWidth="10" />
          <path d="M322 240 L276 226" {...stroke} strokeWidth="10" />
          <path d="M338 296 Q350 316 338 330 Q326 316 338 296Z" fill="#6EB6F0" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        </>
      );
    default:
      return open;
  }
}

function Mouth({ pose }: { pose: BeePose }) {
  switch (pose) {
    case 'cheering':
    case 'celebrating':
    case 'streak':
      return (
        <>
          <path d="M214 292 Q256 358 298 292 Z" fill={INK} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
          <ellipse cx="256" cy="326" rx="20" ry="9" fill="#FF8A7A" />
        </>
      );
    case 'sleepy':
      return <ellipse cx="256" cy="310" rx="12" ry="14" fill={INK} />;
    case 'focused':
      return <path d="M232 310 L280 310" {...stroke} strokeWidth="11" />;
    case 'sad':
      return <path d="M222 320 Q256 294 290 320" {...stroke} strokeWidth="11" />;
    default:
      return <path d="M222 298 Q256 332 290 298" {...stroke} strokeWidth="11" />;
  }
}

/** Arms, confetti, a flame or sleepy z's: whatever the pose adds around the hexagon. */
function Extras({ pose, hat }: { pose: BeePose; hat: boolean }) {
  const hand = (cx: number, cy: number) => <circle cx={cx} cy={cy} r="17" fill={HONEY} stroke={INK} strokeWidth="9" />;
  if (pose === 'waving') {
    return (
      <>
        <path d="M392 330 Q442 322 438 252" {...stroke} strokeWidth="14" />
        {hand(438, 240)}
        <path d="M466 220 Q482 244 468 268" {...stroke} strokeWidth="7" opacity="0.5" />
        <path d="M122 340 Q94 362 104 398" {...stroke} strokeWidth="14" />
      </>
    );
  }
  if (pose === 'cheering' || pose === 'celebrating') {
    return (
      <>
        <path d="M124 338 Q70 322 78 252" {...stroke} strokeWidth="14" />
        <path d="M388 338 Q442 322 434 252" {...stroke} strokeWidth="14" />
        {hand(78, 240)}
        {hand(434, 240)}
        {pose === 'celebrating' && (
          <g aria-hidden="true">
            <polygon points={hexAt(70, 96, 14)} fill="var(--honey, #E9B44C)" />
            <polygon points={hexAt(450, 70, 12)} fill="var(--s3, #4C6FB5)" />
            <polygon points={hexAt(462, 420, 14)} fill="var(--primary, #2F5D50)" />
            <polygon points={hexAt(48, 410, 12)} fill="var(--s4, #A0558F)" />
            <rect x="404" y="130" width="14" height="26" rx="4" transform="rotate(30 411 143)" fill="var(--s2, #C9772E)" />
            <rect x="96" y="150" width="14" height="26" rx="4" transform="rotate(-30 103 163)" fill="var(--s1, #2F7D6B)" />
          </g>
        )}
      </>
    );
  }
  if (pose === 'streak' && !hat) {
    return (
      <>
        <path d="M256 14 C274 44 292 58 278 88 C268 104 244 104 234 88 C222 64 246 52 256 14Z" fill="#E0702E" />
        <path d="M256 54 C266 68 270 82 263 92 C256 97 249 92 251 80 C252 72 254 64 256 54Z" fill={HONEY} />
      </>
    );
  }
  if (pose === 'sleepy') {
    return (
      <g className="bee-zzz" fill="var(--primary-ink, #2F5D50)" fontFamily="Figtree Variable, Figtree, sans-serif" fontWeight="800" aria-hidden="true">
        <text x="404" y="118" fontSize="62">
          z
        </text>
        <text x="448" y="66" fontSize="44">
          z
        </text>
      </g>
    );
  }
  return null;
}

/**
 * Pip, the Hexagon bee: the same honey-hexagon character as the app icon, with a face for each mood. Wings, antennae and body come from
 * scripts/logo.mjs (see beeArt.ts), so the mascot and the logo are always the same bee.
 */
export function Bee({ pose = 'idle', size = 96, className, outfit }: { pose?: BeePose; size?: number; className?: string; outfit?: { hat?: string; face?: string } }) {
  const uid = useId().replace(/\W/g, '');
  // Pip wears what was bought and put on in the honey shop, unless a drawing (the shop's own previews) says otherwise.
  const worn = useStore().data.shop.equipped;
  const on = outfit ?? worn;
  return (
    <svg viewBox="36 20 440 450" width={size} height={size * (450 / 440)} role="img" aria-label={`Pip the bee, ${pose}`} className={className} style={{ flex: 'none', overflow: 'visible' }}>
      <g dangerouslySetInnerHTML={{ __html: scoped(BEE_DEFS, uid) }} />
      <g dangerouslySetInnerHTML={{ __html: scoped(BEE_BACK, uid) }} />
      <g dangerouslySetInnerHTML={{ __html: scoped(BEE_BODY, uid) }} />
      <Eyes pose={pose} />
      <Mouth pose={pose} />
      <Extras pose={pose} hat={!!on.hat} />
      <Face id={on.face} />
      <Hat id={on.hat} />
    </svg>
  );
}
