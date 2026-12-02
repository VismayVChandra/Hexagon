/**
 * What Pip can wear, drawn in the same 512-wide space as the bee (see Bee.tsx). Each piece sits on the hexagon's top point or across the
 * eyes. Ids match the shop catalogue in lib/shop.ts.
 */
const INK = '#2B1A06';
const line = { fill: 'none', stroke: INK, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export function Hat({ id }: { id: string | undefined }) {
  switch (id) {
    case 'party-hat':
      return (
        <g aria-hidden="true">
          <polygon points="212,136 300,136 256,40" fill="#FF6FB5" stroke={INK} strokeWidth="9" strokeLinejoin="round" />
          <polygon points="224,110 288,110 282,97 230,97" fill="#FFE066" />
          <polygon points="217,126 295,126 290,113 222,113" fill="#FFE066" />
          <circle cx="256" cy="38" r="13" fill="#FFE066" stroke={INK} strokeWidth="6" />
        </g>
      );
    case 'beanie':
      return (
        <g aria-hidden="true">
          <path d="M200 142 Q198 80 256 76 Q314 80 312 142 Z" fill="#E2574C" stroke={INK} strokeWidth="9" strokeLinejoin="round" />
          <rect x="192" y="128" width="128" height="28" rx="12" fill="#C0392B" stroke={INK} strokeWidth="8" />
          <circle cx="256" cy="70" r="17" fill="#fff" stroke={INK} strokeWidth="7" />
        </g>
      );
    case 'headphones':
      return (
        <g aria-hidden="true">
          <path d="M130 300 C 112 96, 400 96, 382 300" {...line} strokeWidth="17" />
          <ellipse cx="124" cy="314" rx="25" ry="40" fill="#3B82F6" stroke={INK} strokeWidth="9" />
          <ellipse cx="388" cy="314" rx="25" ry="40" fill="#3B82F6" stroke={INK} strokeWidth="9" />
        </g>
      );
    case 'scholar-cap':
      return (
        <g aria-hidden="true">
          <path d="M214 128 L214 152 Q256 172 298 152 L298 128" fill="#243B6B" stroke={INK} strokeWidth="8" strokeLinejoin="round" />
          <polygon points="164,112 256,78 348,112 256,146" fill="#2F4D8F" stroke={INK} strokeWidth="9" strokeLinejoin="round" />
          <path d="M256 112 L332 120 L334 158" {...line} stroke="#FFC933" strokeWidth="6" />
          <rect x="327" y="156" width="14" height="24" rx="5" fill="#FFC933" stroke={INK} strokeWidth="4" />
        </g>
      );
    case 'crown':
      return (
        <g aria-hidden="true">
          <polygon points="204,140 204,98 232,122 256,82 280,122 308,98 308,140" fill="#FFC933" stroke={INK} strokeWidth="9" strokeLinejoin="round" />
          <path d="M208 128 L304 128" {...line} stroke={INK} strokeWidth="5" opacity="0.5" />
          <circle cx="204" cy="96" r="8" fill="#FF6B6B" stroke={INK} strokeWidth="4" />
          <circle cx="256" cy="80" r="8" fill="#FF6B6B" stroke={INK} strokeWidth="4" />
          <circle cx="308" cy="96" r="8" fill="#FF6B6B" stroke={INK} strokeWidth="4" />
        </g>
      );
    default:
      return null;
  }
}

export function Face({ id }: { id: string | undefined }) {
  switch (id) {
    case 'glasses':
      return (
        <g aria-hidden="true">
          <circle cx="214" cy="262" r="33" fill="#fff" fillOpacity="0.2" stroke={INK} strokeWidth="9" />
          <circle cx="298" cy="262" r="33" fill="#fff" fillOpacity="0.2" stroke={INK} strokeWidth="9" />
          <path d="M246 260 L266 260" {...line} strokeWidth="9" />
          <path d="M182 256 L150 246" {...line} strokeWidth="8" />
          <path d="M330 256 L362 246" {...line} strokeWidth="8" />
        </g>
      );
    case 'shades':
      return (
        <g aria-hidden="true">
          <rect x="174" y="238" width="80" height="46" rx="20" fill="#16181d" stroke={INK} strokeWidth="6" />
          <rect x="258" y="238" width="80" height="46" rx="20" fill="#16181d" stroke={INK} strokeWidth="6" />
          <path d="M252 256 L260 256" {...line} strokeWidth="8" />
          <path d="M176 250 L150 242" {...line} strokeWidth="8" />
          <path d="M336 250 L362 242" {...line} strokeWidth="8" />
          <path d="M190 252 L206 247 M274 252 L290 247" {...line} stroke="#fff" strokeWidth="5" opacity="0.55" />
        </g>
      );
    default:
      return null;
  }
}
