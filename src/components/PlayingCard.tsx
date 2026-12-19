import React, { useRef, useState } from 'react';
import { Enhancement, PlayingCard as PlayingCardType, Rank, Suit } from '../types/game';
import { handleCardTiltLeave, handleCardTiltMove } from '../utils/tilt';
import { CardTooltipPortal } from './CardTooltipPortal';

interface PlayingCardProps {
  card: PlayingCardType;
  selected?: boolean;
  lockedSelected?: boolean;
  onClick?: () => void;
  highContrast?: boolean;
  size?: 'sm' | 'md' | 'lg';
  isScoringTrigger?: boolean;
  triggerKey?: string | number;
  justModified?: boolean;
  triggerBadge?: { label: string; kind: 'chips' | 'mult' | 'xmult' | 'money' | 'shatter' | 'again' | 'balance' } | null;
  dimmed?: boolean;
  deckBackImage?: string;
  fanAngle?: number;
  fanOffsetY?: number;
  lang?: 'en' | 'tr';
  tooltipSide?: 'top' | 'bottom';
  tooltipAlign?: 'center' | 'left' | 'right';
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDrop?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd?: (e: React.DragEvent<HTMLDivElement>) => void;
}

export function formatRank(rank: Rank): string {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

export function SuitIcon({ suit, className = 'w-4 h-4' }: { suit: Suit; className?: string }) {
  if (suit === 'hearts') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      </svg>
    );
  }
  if (suit === 'diamonds') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
        <path d="M12 2L20 12L12 22L4 12L12 2Z" />
      </svg>
    );
  }
  if (suit === 'spades') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
        <path d="M12 2C9 7 3 10.5 3 14.5C3 17.5 5.5 19.5 8 19.5C9.6 19.5 10.8 18.8 11.4 17.8L10 22H14L12.6 17.8C13.2 18.8 14.4 19.5 16 19.5C18.5 19.5 21 17.5 21 14.5C21 10.5 15 7 12 2Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2.5C9.5 2.5 7.5 4.5 7.5 7C7.5 8.1 7.9 9.1 8.6 9.9C8 9.7 7.4 9.5 6.8 9.5C4.3 9.5 2.3 11.5 2.3 14C2.3 16.5 4.3 18.5 6.8 18.5C8.5 18.5 10 17.5 10.8 16.1L9.5 22H14.5L13.2 16.1C14 17.5 15.5 18.5 17.2 18.5C19.7 18.5 21.7 16.5 21.7 14C21.7 11.5 19.7 9.5 17.2 9.5C16.6 9.5 16 9.7 15.4 9.9C16.1 9.1 16.5 8.1 16.5 7C16.5 4.5 14.5 2.5 12 2.5Z" />
    </svg>
  );
}

export function getSuitColor(suit: Suit, highContrast: boolean): string {
  if (suit === 'hearts') return '#e11d48';
  if (suit === 'diamonds') return highContrast ? '#d97706' : '#ef4444';
  if (suit === 'clubs') return highContrast ? '#0f766e' : '#1e293b';
  return '#1e293b';
}

// Verified exact 7x5 cell coordinates (142x190 each) from /atlas/Enhancers.png
const ENHANCER_COORDS: Record<Enhancement, [number, number]> = {
  none: [1, 0],
  bonus: [1, 1],
  mult: [2, 1],
  wild: [3, 1],
  lucky: [4, 1],
  glass: [5, 1],
  steel: [6, 1],
  stone: [5, 0],
  gold: [6, 0],
};

// Verified exact 7x5 seal overlay coordinates from /atlas/Enhancers.png
const SEAL_COORDS: Record<Exclude<PlayingCardType['seal'], 'none'>, [number, number]> = {
  gold: [2, 0],
  purple: [4, 4],
  red: [5, 4],
  blue: [6, 4],
};

// Verified exact 13x4 row indices (142x190 each) from /atlas/8BitDeck.png
const SUIT_ROW: Record<Suit, number> = {
  hearts: 0,
  clubs: 1,
  diamonds: 2,
  spades: 3,
};

const ENHANCEMENT_DESC: Record<
  Exclude<Enhancement, 'none'>,
  { enTitle: string; trTitle: string; enDesc: string; trDesc: string }
> = {
  bonus: { enTitle: 'Bonus Card', trTitle: 'Bonus Kart', enDesc: '+30 extra Chips', trDesc: '+30 ekstra Fiş' },
  mult: { enTitle: 'Mult Card', trTitle: 'Çarpan Kart', enDesc: '+4 Mult', trDesc: '+4 Çarpan' },
  wild: { enTitle: 'Wild Card', trTitle: 'Joker Renk Kartı', enDesc: 'Can be used as any suit', trDesc: 'Her renk olarak kullanılabilir' },
  glass: { enTitle: 'Glass Card', trTitle: 'Cam Kart', enDesc: 'X2 Mult · 1 in 4 chance to destroy', trDesc: 'X2 Çarpan · 1/4 kırılma şansı' },
  steel: { enTitle: 'Steel Card', trTitle: 'Çelik Kart', enDesc: 'X1.5 Mult while this card stays in hand', trDesc: 'Bu kart elde kaldığı sürece X1.5 Çarpan' },
  stone: { enTitle: 'Stone Card', trTitle: 'Taş Kart', enDesc: '+50 Chips · No rank or suit', trDesc: '+50 Fiş · Değer ve renk yok' },
  gold: { enTitle: 'Gold Card', trTitle: 'Altın Kart', enDesc: '$3 if this card is held in hand at end of round', trDesc: 'Tur sonunda elde kalırsa $3 verir' },
  lucky: { enTitle: 'Lucky Card', trTitle: 'Şanslı Kart', enDesc: '1 in 5 chance for +20 Mult · 1 in 15 chance for $20', trDesc: '1/5 ile +20 Çarpan · 1/15 ile $20' },
};

const SEAL_BADGES: Record<
  Exclude<PlayingCardType['seal'], 'none'>,
  { en: string; tr: string; enDesc: string; trDesc: string; bg: string }
> = {
  gold: {
    en: 'Gold Seal',
    tr: 'Altın Mühür',
    enDesc: 'Earn $3 when this card is played and scores',
    trDesc: 'Bu kart oynanıp skorlandığında $3 kazan',
    bg: '#d97706',
  },
  red: {
    en: 'Red Seal',
    tr: 'Kırmızı Mühür',
    enDesc: 'Retrigger this card 1 time',
    trDesc: 'Bu kartı 1 kez tekrar tetikler',
    bg: '#ef4444',
  },
  blue: {
    en: 'Blue Seal',
    tr: 'Mavi Mühür',
    enDesc: 'Creates the Planet card for final played poker hand if held in hand',
    trDesc: 'Tur sonunda elde kalırsa oynanan son elin Gezegen kartını oluşturur',
    bg: '#0284c7',
  },
  purple: {
    en: 'Purple Seal',
    tr: 'Mor Mühür',
    enDesc: 'Creates a Tarot card when discarded',
    trDesc: 'Çöpe atıldığında bir Tarot kartı oluşturur',
    bg: '#9333ea',
  },
};

export const EDITION_TOOLTIP_INFO: Record<
  Exclude<PlayingCardType['edition'], 'base'>,
  { enTitle: string; trTitle: string; enDesc: string; trDescJoker: string; trDescCon: string; bg: string; border?: string }
> = {
  foil: {
    enTitle: 'Foil',
    trTitle: 'Parlak (Foil)',
    enDesc: '+50 Chips',
    trDescJoker: '+50 Fiş',
    trDescCon: '+50 Fiş',
    bg: '#009dff',
  },
  holo: {
    enTitle: 'Holographic',
    trTitle: 'Holografik',
    enDesc: '+10 Mult',
    trDescJoker: '+10 Çarpan',
    trDescCon: '+10 Çarpan',
    bg: '#e11d48',
  },
  polychrome: {
    enTitle: 'Polychrome',
    trTitle: 'Polikrom',
    enDesc: 'X1.5 Mult',
    trDescJoker: 'X1.5 Çarpan',
    trDescCon: 'X1.5 Çarpan',
    bg: '#9333ea',
  },
  negative: {
    enTitle: 'Negative',
    trTitle: 'Negatif',
    enDesc: '+1 Joker slot',
    trDescJoker: '+1 Joker yuvası',
    trDescCon: '+1 Tüketilebilir kart yuvası',
    bg: '#1e293b',
    border: '#94a3b8',
  },
};

export const PlayingCardView: React.FC<PlayingCardProps> = ({
  card,
  selected = false,
  lockedSelected = false,
  onClick,
  highContrast = false,
  size = 'md',
  isScoringTrigger = false,
  triggerKey,
  justModified = false,
  triggerBadge = null,
  dimmed = false,
  deckBackImage,
  fanAngle = 0,
  fanOffsetY = 0,
  lang = 'en',
  tooltipSide = 'top',
  tooltipAlign = 'center',
  draggable = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}) => {
  const [backErr, setBackErr] = useState(false);
  const [hovered, setHovered] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  // Authentic Balatro 71:95 card aspect ratio
  const sizeClasses =
    size === 'sm'
      ? 'balatro-card-sm'
      : size === 'lg'
        ? 'balatro-card-lg'
        : 'balatro-card-md';

  const rankStr = formatRank(card.rank);
  const baseChipValue = card.enhancement === 'stone' ? 50 : card.rank === 14 ? 11 : card.rank >= 10 ? 10 : card.rank;
  const totalCardChips = baseChipValue + card.bonusChips + (card.enhancement === 'bonus' ? 30 : 0);

  const [enhCol, enhRow] = ENHANCER_COORDS[card.enhancement];
  const enhBgPos = `${(enhCol / 6) * 100}% ${(enhRow / 4) * 100}%`;

  const sealCoords = card.seal !== 'none' ? SEAL_COORDS[card.seal] : null;
  const sealBgPos = sealCoords ? `${(sealCoords[0] / 6) * 100}% ${(sealCoords[1] / 4) * 100}%` : '';

  const rankCol = Math.max(0, Math.min(12, card.rank - 2));
  const suitRow = SUIT_ROW[card.suit];
  const deckBgPos = `${(rankCol / 12) * 100}% ${(suitRow / 3) * 100}%`;
  const deckAtlasUrl = highContrast ? "url('/atlas/8BitDeck_opt2.png')" : "url('/atlas/8BitDeck.png')";

  const editionOverlay =
    card.edition === 'foil'
      ? 'edition-foil'
      : card.edition === 'holo'
        ? 'edition-holo'
        : card.edition === 'polychrome'
          ? 'edition-polychrome'
          : '';

  const badgeBg =
    triggerBadge?.kind === 'chips'
      ? 'bg-[#009dff] text-white border-b-2 border-[#005b99]'
      : triggerBadge?.kind === 'mult'
        ? 'bg-[#fe5f55] text-white border-b-2 border-[#a32821]'
        : triggerBadge?.kind === 'xmult'
          ? 'bg-[#fe5f55] text-[#fef08a] border-b-2 border-[#a32821]'
          : triggerBadge?.kind === 'money'
            ? 'bg-[#f5c542] text-[#1e1b08] border-b-2 border-[#b45309]'
            : triggerBadge?.kind === 'shatter'
              ? 'bg-slate-800 text-rose-300'
              : 'bg-purple-600 text-white';

  const fanStyle: React.CSSProperties | undefined =
    fanAngle !== 0 || fanOffsetY !== 0
      ? {
          transform: selected
            ? 'translateY(-22px) rotate(0deg)'
            : `translateY(${fanOffsetY}px) rotate(${fanAngle}deg)`,
          transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
        }
      : undefined;

  const suitDisplayName =
    lang === 'tr'
      ? card.suit === 'hearts'
        ? 'Kupa'
        : card.suit === 'diamonds'
          ? 'Karo'
          : card.suit === 'clubs'
            ? 'Sinek'
            : 'Maça'
      : card.suit.charAt(0).toUpperCase() + card.suit.slice(1);

  const enhInfo = card.enhancement !== 'none' ? ENHANCEMENT_DESC[card.enhancement] : null;
  const sealBadge = card.seal !== 'none' ? SEAL_BADGES[card.seal] : null;
  const edInfo = card.edition !== 'base' ? EDITION_TOOLTIP_INFO[card.edition] : null;

  return (
    <div
      ref={anchorRef}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') setHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'touch') setHovered(false);
      }}
      className="relative select-none group hover:z-[70] animate-card-enter"
      style={fanStyle}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
    >
      {triggerBadge && (
        <div
          key={`badge_${triggerKey ?? triggerBadge.label}`}
          className={`absolute -top-8 left-1/2 z-40 px-2.5 py-0.5 rounded-md font-display font-bold text-sm whitespace-nowrap balatro-shadow balatro-text-shadow animate-float-badge ${badgeBg}`}
        >
          {triggerBadge.label}
        </div>
      )}

      <button
        key={isScoringTrigger && triggerKey !== undefined ? `pop_${triggerKey}` : undefined}
        type="button"
        onPointerDown={(e) => {
          if (e.pointerType !== 'touch' || card.faceDown || size === 'sm') return;
          longPressTriggeredRef.current = false;
          clearLongPress();
          longPressTimerRef.current = window.setTimeout(() => {
            longPressTriggeredRef.current = true;
            setHovered(true);
          }, 320);
        }}
        onPointerUp={() => clearLongPress()}
        onPointerCancel={() => clearLongPress()}
        onPointerMove={() => clearLongPress()}
        onClick={() => {
          if (longPressTriggeredRef.current) {
            longPressTriggeredRef.current = false;
            return;
          }
          if (onClick) {
            onClick();
          } else if (!card.faceDown && size !== 'sm') {
            setHovered((v) => !v);
          }
        }}
        onMouseMove={handleCardTiltMove}
        onMouseLeave={handleCardTiltLeave}
        className={`relative ${sizeClasses} bg-transparent cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5c542] balatro-tilt transition-transform duration-150 ${
          selected && fanAngle === 0 && fanOffsetY === 0
            ? lockedSelected
              ? '-translate-y-6 drop-shadow-[0_14px_0_rgba(0,0,0,0.52)] ring-2 ring-[#38bdf8]'
              : '-translate-y-6 drop-shadow-[0_14px_0_rgba(0,0,0,0.52)]'
            : selected
              ? lockedSelected
                ? 'drop-shadow-[0_14px_0_rgba(0,0,0,0.52)] ring-2 ring-[#38bdf8]'
                : 'drop-shadow-[0_14px_0_rgba(0,0,0,0.52)]'
              : 'drop-shadow-[0_6px_0_rgba(0,0,0,0.45)] hover:-translate-y-2.5'
        } ${isScoringTrigger ? 'animate-trigger-pop z-30' : ''} ${
          justModified ? 'animate-card-modified ring-2 ring-[#f5c542]' : ''
        } ${dimmed ? 'translate-y-2.5 brightness-[0.62]' : ''} ${
          card.edition === 'negative' ? 'edition-negative' : ''
        }`}
      >
        <div className="relative w-full h-full rounded-[inherit] overflow-hidden">
          {card.faceDown ? (
            deckBackImage && !backErr ? (
              <img
                src={deckBackImage}
                alt="Card Back"
                referrerPolicy="no-referrer"
                onError={() => setBackErr(true)}
                className="w-full h-full object-contain pixelated"
                draggable={false}
              />
            ) : (
              <div
                className="w-full h-full pixelated"
                style={{
                  backgroundImage: "url('/atlas/Enhancers.png')",
                  backgroundSize: '700% 500%',
                  backgroundPosition: '0% 0%',
                }}
              />
            )
          ) : (
            <>
              <div
                className="absolute inset-0 pixelated"
                style={{
                  backgroundImage: "url('/atlas/Enhancers.png')",
                  backgroundSize: '700% 500%',
                  backgroundPosition: enhBgPos,
                }}
              />

              {card.enhancement !== 'stone' && (
                <div
                  className="absolute inset-0 pixelated pointer-events-none"
                  style={{
                    backgroundImage: deckAtlasUrl,
                    backgroundSize: '1300% 400%',
                    backgroundPosition: deckBgPos,
                  }}
                />
              )}

              {sealCoords && (
                <div
                  className="absolute inset-0 pixelated pointer-events-none z-10"
                  style={{
                    backgroundImage: "url('/atlas/Enhancers.png')",
                    backgroundSize: '700% 500%',
                    backgroundPosition: sealBgPos,
                  }}
                />
              )}
            </>
          )}

          {editionOverlay && (
            <div className={`absolute inset-0 rounded-[inherit] pointer-events-none ${editionOverlay}`} />
          )}

          {card.bonusChips > 0 && !card.faceDown && size !== 'sm' && (
            <div className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#009dff]/90 text-xs font-mono-num font-bold text-white tracking-tight z-10 shadow">
              +{card.bonusChips}
            </div>
          )}

          {card.debuffed && !card.faceDown && (
            <div className="absolute inset-0 rounded-[inherit] bg-black/50 flex items-center justify-center pointer-events-none z-20">
              <svg viewBox="0 0 40 40" className="w-14 h-14 text-[#ef4444] drop-shadow">
                <path d="M8 8 L32 32 M32 8 L8 32" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              </svg>
            </div>
          )}
        </div>

        {lockedSelected && (
          <div
            className="absolute top-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#0284c7] text-white text-xs font-display font-bold uppercase tracking-wider shadow z-20"
            title="Cerulean Bell"
          >
            LOCK
          </div>
        )}
      </button>

      {/* Authentic Balatro Card Hover Tooltip (viewport-safe, side-by-side multi-modifier layout) */}
      {!card.faceDown && size !== 'sm' && (
        <CardTooltipPortal
          anchorRef={anchorRef}
          visible={hovered}
          preferredSide={tooltipSide}
          preferredAlign={tooltipAlign}
          onDismiss={() => setHovered(false)}
        >
          <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-1.5 sm:gap-2 max-w-[calc(100vw-16px)]">
            <div className="w-[min(224px,calc(100vw-16px))] sm:w-56 xl:w-64 bg-[#323d48] border-[3px] border-[#8293a6] rounded-2xl p-2 balatro-shadow text-center shrink-0">
              <div className="font-display font-bold text-lg xl:text-xl text-white balatro-text-shadow pb-1.5 leading-tight">
                {card.enhancement === 'stone'
                  ? lang === 'tr'
                    ? 'Taş Kart'
                    : 'Stone Card'
                  : lang === 'tr'
                    ? `${suitDisplayName} ${rankStr}`
                    : `${rankStr} of ${suitDisplayName}`}
              </div>

              <div className="bg-[#f8fafc] text-[#28323d] rounded-xl px-2.5 py-1.5 shadow-inner border border-[#cbd5e1] flex flex-col gap-1">
                <div className="text-sm xl:text-base font-mono-num font-bold text-[#009dff]">
                  +{totalCardChips}{' '}
                  <span className="text-[#334155] font-display font-normal">
                    {lang === 'tr' ? 'fiş' : 'chips'}
                  </span>
                  {card.bonusChips > 0 && (
                    <span className="ml-1 text-xs font-mono-num text-[#0284c7]">
                      (+{card.bonusChips})
                    </span>
                  )}
                </div>
                {enhInfo && (
                  <div className="text-xs xl:text-sm font-semibold text-[#28323d] leading-snug">
                    {lang === 'tr' ? enhInfo.trDesc : enhInfo.enDesc}
                  </div>
                )}
                {card.debuffed && (
                  <div className="text-xs font-bold text-[#fe5f55]">
                    {lang === 'tr' ? 'Etkisiz (Boss)' : 'Debuffed'}
                  </div>
                )}
              </div>

              {(enhInfo || edInfo || sealBadge) && (
                <div className="flex items-center justify-center flex-wrap gap-1 pt-1.5">
                  {enhInfo && (
                    <span className="px-2 py-0.5 rounded-md bg-[#6366f1] text-white font-display font-bold text-xs shadow">
                      {lang === 'tr' ? enhInfo.trTitle : enhInfo.enTitle}
                    </span>
                  )}
                  {edInfo && (
                    <span
                      className="px-2 py-0.5 rounded-md text-white font-display font-bold text-xs uppercase shadow"
                      style={{ backgroundColor: edInfo.bg }}
                    >
                      {lang === 'tr' ? edInfo.trTitle : edInfo.enTitle}
                    </span>
                  )}
                  {sealBadge && (
                    <span
                      className="px-2 py-0.5 rounded-md text-white font-display font-bold text-xs shadow"
                      style={{ backgroundColor: sealBadge.bg }}
                    >
                      {lang === 'tr' ? sealBadge.tr : sealBadge.en}
                    </span>
                  )}
                </div>
              )}
            </div>

            {(edInfo || sealBadge) && (
              <div className="flex flex-col gap-1.5 w-full sm:w-44 xl:w-52 shrink-0">
                {edInfo && (
                  <div className="bg-[#323d48] border-2 border-[#8293a6] rounded-xl p-1.5 balatro-shadow text-center">
                    <div className="font-display font-bold text-sm text-white balatro-text-shadow pb-1 leading-none">
                      {lang === 'tr' ? edInfo.trTitle : edInfo.enTitle}
                    </div>
                    <div className="bg-[#f8fafc] rounded-lg px-2 py-1 text-xs xl:text-sm font-bold leading-snug">
                      <span className={card.edition === 'foil' ? 'text-[#009dff]' : 'text-[#fe5f55]'}>
                        {lang === 'tr' ? edInfo.trDescJoker : edInfo.enDesc}
                      </span>
                    </div>
                  </div>
                )}

                {sealBadge && (
                  <div className="bg-[#323d48] border-2 border-[#8293a6] rounded-xl p-1.5 balatro-shadow text-center">
                    <div className="font-display font-bold text-sm text-white balatro-text-shadow pb-1 leading-none">
                      {lang === 'tr' ? sealBadge.tr : sealBadge.en}
                    </div>
                    <div className="bg-[#f8fafc] text-[#28323d] rounded-lg px-2 py-1 text-xs xl:text-sm leading-snug">
                      {lang === 'tr' ? sealBadge.trDesc : sealBadge.enDesc}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </CardTooltipPortal>
      )}
    </div>
  );
};
