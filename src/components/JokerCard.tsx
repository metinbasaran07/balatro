import React, { useRef, useState } from 'react';
import { CONSUMABLE_MAP } from '../data/consumables';
import { JOKER_MAP } from '../data/jokers';
import { VOUCHER_MAP } from '../data/vouchers_blinds_decks';
import { getJokerSellValue } from '../engine/gameLogic';
import { POKER_HAND_NAMES_TR } from '../engine/i18n';
import {
  BoosterPack,
  ConsumableDef,
  ConsumableInstance,
  JokerDef,
  JokerInstance,
  RunState,
  VoucherDef,
} from '../types/game';
import { handleCardTiltLeave, handleCardTiltMove } from '../utils/tilt';
import { CardTooltipPortal } from './CardTooltipPortal';
import { EDITION_TOOLTIP_INFO, formatRank } from './PlayingCard';
import {
  EternalStickerSprite,
  PerishableStickerSprite,
  RentalStickerSprite,
} from './WikiSprite';

export const JokerSpriteImage: React.FC<{ def: JokerDef; className?: string }> = ({
  def,
  className = 'w-full h-full object-contain',
}) => {
  const [errored, setErrored] = useState(false);

  if (errored) {
    const [c1, c2, c3] = def.palette;
    return (
      <svg viewBox="0 0 64 84" className="w-full h-full">
        <rect width="64" height="84" rx="4" fill={c3} />
        <circle cx="32" cy="42" r="18" fill={c1} opacity="0.28" />
        <circle cx="32" cy="42" r="12" fill="#f8fafc" />
        <path d="M26 45 Q32 51 38 45" fill="none" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="27" cy="39" r="2" fill={c2} />
        <circle cx="37" cy="39" r="2" fill={c1} />
      </svg>
    );
  }

  return (
    <img
      src={def.image}
      alt={def.name}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={`${className} pixelated`}
      draggable={false}
    />
  );
};

export const ConsumableSpriteImage: React.FC<{ def: ConsumableDef; className?: string }> = ({
  def,
  className = 'w-full h-full object-cover',
}) => {
  const [errored, setErrored] = useState(false);
  const [p1, p2] = def.palette;

  if (errored || !def.image) {
    return (
      <div
        style={{ background: `linear-gradient(145deg, ${p1} 0%, ${p2} 100%)` }}
        className="w-full h-full flex flex-col items-center justify-center p-1 text-center"
      >
        <span className="text-xs font-display font-bold tracking-wider px-1.5 rounded bg-black/50 text-white uppercase">
          {def.kind}
        </span>
      </div>
    );
  }

  return (
    <img
      src={def.image}
      alt={def.name}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={`${className} pixelated`}
      draggable={false}
    />
  );
};

export const VoucherSpriteImage: React.FC<{ def: VoucherDef; className?: string }> = ({
  def,
  className = 'w-full h-full object-contain',
}) => {
  const [errored, setErrored] = useState(false);

  if (errored || !def.image) {
    return (
      <div
        style={{ background: `linear-gradient(155deg, ${def.palette[0]} 0%, ${def.palette[1]} 100%)` }}
        className="w-full h-full flex items-center justify-center font-display font-bold text-lg text-white"
      >
        ★
      </div>
    );
  }

  return (
    <img
      src={def.image}
      alt={def.name}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={`${className} pixelated`}
      draggable={false}
    />
  );
};

export const BalatroDescription: React.FC<{ text: string }> = ({ text }) => {
  const parts = text.split(
    /(\+\d+\s*(?:Chips|Fiş)|\+\d+(?:\.\d+)?\s*(?:Mult|Çarpan)|X\d+(?:\.\d+)?(?:\s*(?:Mult|Çarpan))?|\$\d+|\d+\s+in\s+\d+|\d+\/\d+)/gi
  );
  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (/^\+\d+\s*(Chips|Fiş)$/i.test(part)) {
          return (
            <span key={idx} className="font-bold text-[#009dff]">
              {part}
            </span>
          );
        }
        if (/^\+\d+(?:\.\d+)?\s*(Mult|Çarpan)$/i.test(part)) {
          return (
            <span key={idx} className="font-bold text-[#fe5f55]">
              {part}
            </span>
          );
        }
        if (/^X\d+(?:\.\d+)?/i.test(part)) {
          return (
            <span key={idx} className="inline-block px-1.5 py-0.2 rounded bg-[#fe5f55] text-white font-bold mx-0.5">
              {part}
            </span>
          );
        }
        if (/^\$\d+/.test(part)) {
          return (
            <span key={idx} className="font-bold text-[#d97706]">
              {part}
            </span>
          );
        }
        if (/^(\d+\s+in\s+\d+|\d+\/\d+)$/i.test(part)) {
          return (
            <span key={idx} className="font-bold text-[#16a34a]">
              {part}
            </span>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
};

interface JokerCardViewProps {
  joker: JokerInstance;
  lang: 'en' | 'tr';
  runState?: RunState;
  sellValue?: number;
  selected?: boolean;
  onSelect?: () => void;
  onSell?: () => void;
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
  isScoringTrigger?: boolean;
  triggerKey?: string | number;
  triggerBadge?: { label: string; kind: 'chips' | 'mult' | 'xmult' | 'money' | 'shatter' | 'again' | 'balance' } | null;
  disabled?: boolean;
  compact?: boolean;
  tooltipSide?: 'top' | 'bottom';
  tooltipAlign?: 'center' | 'left' | 'right';
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDrop?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd?: (e: React.DragEvent<HTMLDivElement>) => void;
}

export const JokerCardView: React.FC<JokerCardViewProps> = ({
  joker,
  lang,
  runState,
  sellValue,
  selected = false,
  onSelect,
  onSell,
  onMoveLeft,
  onMoveRight,
  isScoringTrigger = false,
  triggerKey,
  triggerBadge = null,
  disabled = false,
  compact = false,
  tooltipSide = 'bottom',
  tooltipAlign = 'center',
  draggable = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}) => {
  const [hovered, setHovered] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const def = JOKER_MAP[joker.defId];
  if (!def) return null;
  const isFaceDown = Boolean(joker.faceDown);
  const isDebuffed = disabled || Boolean(joker.debuffed);

  const rarityColor =
    def.rarity === 'Common'
      ? '#009dff'
      : def.rarity === 'Uncommon'
        ? '#22c55e'
        : def.rarity === 'Rare'
          ? '#fe5f55'
          : '#a855f7';

  const editionOverlay =
    joker.edition === 'foil'
      ? 'edition-foil'
      : joker.edition === 'holo'
        ? 'edition-holo'
        : joker.edition === 'polychrome'
          ? 'edition-polychrome'
          : '';

  const badgeBg =
    triggerBadge?.kind === 'chips'
      ? 'bg-[#009dff] text-white border-b-2 border-[#005b99]'
      : triggerBadge?.kind === 'mult'
        ? 'bg-[#fe5f55] text-white border-b-2 border-[#a32821]'
        : triggerBadge?.kind === 'xmult'
          ? 'bg-[#fe5f55] text-[#fef08a] border-b-2 border-[#a32821]'
          : 'bg-[#f5c542] text-black border-b-2 border-[#b45309]';

  const scalingText = (() => {
    if (['ice_cream', 'runner', 'square_joker', 'castle', 'wee_joker'].includes(def.id)) {
      return `+${joker.stateValue} Chips`;
    }
    if (['popcorn', 'ride_the_bus', 'green_joker', 'spare_trousers', 'red_card', 'ceremonial_dagger', 'flash_card'].includes(def.id)) {
      return `+${joker.stateValue} Mult`;
    }
    if (['hologram', 'constellation', 'vampire', 'lucky_cat', 'canio', 'yorick', 'madness', 'obelisk', 'ramen', 'campfire', 'glass_joker'].includes(def.id)) {
      return `X${joker.stateValue}`;
    }
    if (def.id === 'rocket') return `$${Math.max(1, joker.stateValue)}`;
    if (def.id === 'loyalty_card') return joker.stateValue <= 0 ? 'ACTIVE!' : `${joker.stateValue} left`;
    if (def.id === 'seltzer') return `${joker.stateValue} hands`;
    if (def.id === 'turtle_bean') return `+${joker.stateValue} hand`;
    if (def.id === 'invisible_joker') return `${joker.stateValue}/2`;
    if (def.id === 'to_do_list' && runState) {
      return lang === 'tr' ? POKER_HAND_NAMES_TR[runState.toDoHand] : runState.toDoHand;
    }
    if (def.id === 'mail_in_rebate' && runState) return formatRank(runState.mailInRank);
    if (def.id === 'ancient_joker' && runState) return runState.ancientSuit.toUpperCase();
    if (def.id === 'the_idol' && runState) return `${formatRank(runState.idolRank)} ${runState.idolSuit[0].toUpperCase()}`;
    if (def.id === 'throwback' && runState) return `X${(1 + runState.stats.blindsSkipped * 0.25).toFixed(2)}`;
    if (def.id === 'fortune_teller' && runState) return `+${runState.tarotsUsedCount} Mult`;
    if (def.id === 'hit_the_road' && runState) return `X${(1 + runState.hitTheRoadMult).toFixed(1)}`;
    if (def.id === 'joker_stencil' && runState) {
      const negSlots = runState.jokers.filter((jk) => jk.edition === 'negative').length;
      const totalSlots = runState.maxJokers + negSlots;
      const stencilCount = runState.jokers.filter((jk) => jk.defId === 'joker_stencil').length;
      return `X${Math.max(1, totalSlots - runState.jokers.length + stencilCount)}`;
    }
    if (def.id === 'abstract_joker' && runState) return `+${runState.jokers.length * 3} Mult`;
    if (def.id === 'steel_joker' && runState) {
      const cnt = runState.fullDeck.filter((c) => c.enhancement === 'steel').length;
      return `X${(1 + cnt * 0.2).toFixed(1)}`;
    }
    if (def.id === 'stone_joker' && runState) {
      const cnt = runState.fullDeck.filter((c) => c.enhancement === 'stone').length;
      return `+${cnt * 25} Chips`;
    }
    if (def.id === 'erosion' && runState) {
      return `+${Math.max(0, runState.startingDeckSize - runState.fullDeck.length) * 4} Mult`;
    }
    if (def.id === 'blue_joker' && runState) {
      const cards = runState.screen === 'PLAYING' ? runState.drawPile.length : runState.fullDeck.length;
      return `+${cards * 2} Chips`;
    }
    if (def.id === 'bull' && runState) return `+${Math.max(0, runState.money) * 2} Chips`;
    if (def.id === 'bootstraps' && runState) return `+${Math.floor(Math.max(0, runState.money) / 5) * 2} Mult`;
    if (def.id === 'swashbuckler' && runState) {
      const val = runState.jokers.reduce((sum, o) => (o.uid === joker.uid ? sum : sum + getJokerSellValue(o)), 0);
      return `+${val} Mult`;
    }
    if (def.id === 'cloud_9' && runState) {
      return `$${runState.fullDeck.filter((c) => c.enhancement !== 'stone' && c.rank === 9).length}`;
    }
    if (def.id === 'drivers_license' && runState) {
      return `${runState.fullDeck.filter((c) => c.enhancement !== 'none').length}/16`;
    }
    if (def.id === 'satellite' && runState) return `$${runState.planetsUsedIds.length}`;
    return null;
  })();

  const edInfo = joker.edition !== 'base' ? EDITION_TOOLTIP_INFO[joker.edition] : null;
  const hasExtraModifiers =
    !isFaceDown &&
    Boolean(edInfo || joker.eternal || joker.perishableRoundsLeft !== undefined || joker.rental);
  const hasActionBar = selected && Boolean(onSell || onMoveLeft || onMoveRight);
  const showTooltip = hovered || selected;
  const actionAlignClass =
    tooltipAlign === 'left'
      ? 'left-0'
      : tooltipAlign === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <div
      ref={anchorRef}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') setHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'touch') setHovered(false);
      }}
      className="relative group hover:z-[70] select-none"
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
    >
      {triggerBadge && (
        <div
          key={`jbadge_${triggerKey ?? triggerBadge.label}`}
          className={`absolute -bottom-7 left-1/2 z-40 px-2.5 py-0.5 rounded-md font-display font-bold text-sm whitespace-nowrap balatro-shadow balatro-text-shadow animate-float-badge ${badgeBg}`}
        >
          {triggerBadge.label}
        </div>
      )}

      <div
        key={isScoringTrigger && triggerKey !== undefined ? `jpop_${triggerKey}` : undefined}
        onClick={() => {
          if (onSelect) {
            onSelect();
          } else {
            setHovered((v) => !v);
          }
        }}
        onMouseMove={handleCardTiltMove}
        onMouseLeave={handleCardTiltLeave}
        className={`relative ${compact ? 'balatro-card-sm' : 'balatro-card-md'} cursor-pointer balatro-tilt overflow-hidden bg-transparent transition-transform duration-150 ${
          selected
            ? '-translate-y-3 drop-shadow-[0_12px_0_rgba(0,0,0,0.55)]'
            : 'drop-shadow-[0_6px_0_rgba(0,0,0,0.45)] hover:-translate-y-1.5'
        } ${isScoringTrigger ? 'animate-trigger-pop z-30' : ''} ${
          !isFaceDown && joker.edition === 'negative' ? 'edition-negative' : ''
        } ${isDebuffed ? 'opacity-60 grayscale' : ''}`}
      >
        {isFaceDown ? (
          <div
            className="w-full h-full pixelated"
            style={{
              backgroundImage: "url('/atlas/Enhancers.png')",
              backgroundSize: '700% 500%',
              backgroundPosition: '0% 0%',
            }}
          />
        ) : (
          <>
            <JokerSpriteImage def={def} className="w-full h-full object-contain" />
            {editionOverlay && <div className={`absolute inset-0 pointer-events-none ${editionOverlay}`} />}
          </>
        )}

        {/* Stake Stickers (top-right stack) */}
        {(joker.eternal || joker.perishableRoundsLeft !== undefined || joker.rental) && (
          <div className="absolute top-1.5 right-1.5 flex flex-col items-end gap-0.5 z-10">
            {joker.eternal && (
              <div title="Eternal">
                <EternalStickerSprite className="w-5 h-5 object-contain drop-shadow" />
              </div>
            )}
            {joker.perishableRoundsLeft !== undefined && (
              <div className="relative" title={`Perishable (${joker.perishableRoundsLeft})`}>
                <PerishableStickerSprite className="w-5 h-5 object-contain drop-shadow" />
                <span className="absolute bottom-0 right-0 px-0.5 rounded bg-black/90 text-[10px] font-mono-num font-bold text-cyan-300 leading-none">
                  {joker.perishableRoundsLeft}
                </span>
              </div>
            )}
            {joker.rental && (
              <div title="Rental (-$3/round)">
                <RentalStickerSprite className="w-5 h-5 object-contain drop-shadow" />
              </div>
            )}
          </div>
        )}

        {!isFaceDown && scalingText && (
          <div className="absolute bottom-1 inset-x-1 text-center bg-black/80 rounded px-1.5 py-0.5 text-xs font-mono-num font-bold text-amber-300 truncate z-10">
            {scalingText}
          </div>
        )}

        {joker.debuffed && (
          <div className="absolute inset-0 bg-black/45 flex items-center justify-center pointer-events-none z-20">
            <svg viewBox="0 0 40 40" className="w-14 h-14 text-[#ef4444] drop-shadow">
              <path d="M8 8 L32 32 M32 8 L8 32" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
            </svg>
          </div>
        )}
      </div>

      {/* Authentic Balatro Hover Tooltip (viewport-safe, side-by-side multi-modifier boxes) */}
      <CardTooltipPortal
        anchorRef={anchorRef}
        visible={showTooltip}
        preferredSide={tooltipSide}
        preferredAlign={tooltipAlign}
        gap={hasActionBar ? 54 : 10}
        onDismiss={() => setHovered(false)}
      >
        {isFaceDown ? (
          <div className="w-[min(224px,calc(100vw-16px))] sm:w-56 xl:w-64 bg-[#323d48] border-[3px] border-[#8293a6] rounded-2xl p-2 balatro-shadow text-center">
            <div className="font-display font-bold text-lg xl:text-xl text-white balatro-text-shadow pb-1.5">???</div>
            <div className="bg-[#f8fafc] text-[#28323d] rounded-xl px-3 py-2 text-sm xl:text-[15px] leading-snug shadow-inner border border-[#cbd5e1]">
              {lang === 'tr'
                ? 'Amber Meşe Palamudu tarafından ters çevrildi'
                : 'Flipped face down by Amber Acorn'}
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-1.5 sm:gap-2 max-w-[calc(100vw-16px)]">
            <div className="w-[min(240px,calc(100vw-16px))] sm:w-60 xl:w-68 bg-[#323d48] border-[3px] border-[#8293a6] rounded-2xl p-2 balatro-shadow text-center shrink-0">
              <div className="font-display font-bold text-lg xl:text-xl text-white balatro-text-shadow pb-1.5 truncate px-1 leading-tight">
                {lang === 'tr' ? def.nameTr : def.name}
              </div>
              <div className="bg-[#f8fafc] text-[#28323d] rounded-xl px-2.5 py-1.5 text-xs xl:text-sm leading-snug shadow-inner border border-[#cbd5e1]">
                <BalatroDescription text={lang === 'tr' ? def.descriptionTr : def.description} />
                {scalingText && (
                  <div className="mt-1 text-xs xl:text-sm font-mono-num font-bold text-[#0f172a]">
                    ({lang === 'tr' ? 'Mevcut' : 'Currently'}: <span className="text-[#009dff]">{scalingText}</span>)
                  </div>
                )}
              </div>

              <div className="flex items-center justify-center flex-wrap gap-1 pt-1.5">
                <span
                  className="text-xs font-display font-bold px-2.5 py-0.5 rounded-md text-white balatro-text-shadow shadow"
                  style={{ backgroundColor: rarityColor }}
                >
                  {def.rarity}
                </span>
                {edInfo && (
                  <span
                    className="text-xs font-display font-bold px-2 py-0.5 rounded-md text-white uppercase shadow"
                    style={{
                      backgroundColor: edInfo.bg,
                      border: edInfo.border ? `1px solid ${edInfo.border}` : undefined,
                    }}
                  >
                    {lang === 'tr' ? edInfo.trTitle : edInfo.enTitle}
                  </span>
                )}
                {joker.eternal && (
                  <span className="text-xs font-display font-bold px-2 py-0.5 rounded-md bg-[#7c3aed] text-white shadow">
                    {lang === 'tr' ? 'Ebedi' : 'Eternal'}
                  </span>
                )}
                {joker.perishableRoundsLeft !== undefined && (
                  <span className="text-xs font-display font-bold px-2 py-0.5 rounded-md bg-[#0284c7] text-white shadow">
                    {joker.debuffed ? (lang === 'tr' ? 'Etkisiz' : 'Debuffed') : `${joker.perishableRoundsLeft}/5`}
                  </span>
                )}
                {joker.rental && (
                  <span className="text-xs font-display font-bold px-2 py-0.5 rounded-md bg-[#d97706] text-white shadow">
                    -$3
                  </span>
                )}
              </div>
            </div>

            {hasExtraModifiers && (
              <div className="flex flex-col gap-1.5 w-full sm:w-44 xl:w-52 shrink-0">
                {edInfo && (
                  <div className="bg-[#323d48] border-2 border-[#8293a6] rounded-xl p-1.5 balatro-shadow text-center">
                    <div className="font-display font-bold text-sm text-white balatro-text-shadow pb-1 leading-none">
                      {lang === 'tr' ? edInfo.trTitle : edInfo.enTitle}
                    </div>
                    <div className="bg-[#f8fafc] text-[#28323d] rounded-lg px-2 py-1 text-xs xl:text-sm font-bold leading-snug">
                      <BalatroDescription text={lang === 'tr' ? edInfo.trDescJoker : edInfo.enDesc} />
                    </div>
                  </div>
                )}

                {joker.eternal && (
                  <div className="bg-[#323d48] border-2 border-[#8293a6] rounded-xl p-1.5 balatro-shadow text-center">
                    <div className="bg-[#f8fafc] text-[#28323d] rounded-lg px-2 py-1 text-xs xl:text-sm leading-snug">
                      <span className="font-bold text-[#7c3aed]">
                        {lang === 'tr' ? 'Ebedi: ' : 'Eternal: '}
                      </span>
                      {lang === 'tr' ? 'Satılamaz ve yok edilemez' : 'Cannot be sold or destroyed'}
                    </div>
                  </div>
                )}

                {joker.perishableRoundsLeft !== undefined && (
                  <div className="bg-[#323d48] border-2 border-[#8293a6] rounded-xl p-1.5 balatro-shadow text-center">
                    <div className="bg-[#f8fafc] text-[#28323d] rounded-lg px-2 py-1 text-xs xl:text-sm leading-snug">
                      <span className="font-bold text-[#0284c7]">
                        {lang === 'tr' ? 'Geçici: ' : 'Perishable: '}
                      </span>
                      {joker.debuffed
                        ? lang === 'tr'
                          ? 'Süresi doldu (Etkisiz)'
                          : 'Debuffed'
                        : lang === 'tr'
                          ? `${joker.perishableRoundsLeft} tur sonra etkisizleşir`
                          : `Debuffed after ${joker.perishableRoundsLeft} round(s)`}
                    </div>
                  </div>
                )}

                {joker.rental && (
                  <div className="bg-[#323d48] border-2 border-[#8293a6] rounded-xl p-1.5 balatro-shadow text-center">
                    <div className="bg-[#f8fafc] text-[#28323d] rounded-lg px-2 py-1 text-xs xl:text-sm leading-snug">
                      <span className="font-bold text-[#d97706]">
                        {lang === 'tr' ? 'Kiralık: ' : 'Rental: '}
                      </span>
                      {lang === 'tr' ? 'Tur sonunda $3 kaybedersin' : 'Lose $3 at end of round'}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </CardTooltipPortal>

      {/* Action tabs when selected */}
      {hasActionBar && (
        <div className={`absolute -bottom-11 ${actionAlignClass} z-50 flex items-center gap-1 sm:gap-1.5 whitespace-nowrap`}>
          {onMoveLeft && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onMoveLeft(); }}
              className="px-2 sm:px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[#3b4754] hover:bg-[#4c5b6b] text-white text-xs sm:text-sm font-bold balatro-btn cursor-pointer"
              title="Move Left"
            >
              ◀
            </button>
          )}
          {onSell && !joker.eternal && sellValue !== undefined && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onSell(); }}
              className="px-2.5 sm:px-4 py-1.5 min-h-[34px] rounded-lg bg-[#22c55e] text-[#052e16] font-display font-bold text-xs sm:text-sm xl:text-base uppercase whitespace-nowrap balatro-btn shadow-[0_4px_0_#15803d] cursor-pointer"
            >
              {lang === 'tr' ? `SAT $${sellValue}` : `SELL $${sellValue}`}
            </button>
          )}
          {onMoveRight && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onMoveRight(); }}
              className="px-2 sm:px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[#3b4754] hover:bg-[#4c5b6b] text-white text-xs sm:text-sm font-bold balatro-btn cursor-pointer"
              title="Move Right"
            >
              ▶
            </button>
          )}
        </div>
      )}
    </div>
  );
};

interface ConsumableCardViewProps {
  item: ConsumableInstance;
  lang: 'en' | 'tr';
  selected?: boolean;
  onSelect?: () => void;
  onUse?: () => void;
  onSell?: () => void;
  sellValue?: number;
  compact?: boolean;
  tooltipSide?: 'top' | 'bottom';
  tooltipAlign?: 'center' | 'left' | 'right';
  isScoringTrigger?: boolean;
  triggerBadge?: { label: string; kind: 'chips' | 'mult' | 'xmult' | 'money' | 'shatter' | 'again' | 'balance' } | null;
}

export const ConsumableCardView: React.FC<ConsumableCardViewProps> = ({
  item,
  lang,
  selected = false,
  onSelect,
  onUse,
  onSell,
  sellValue,
  compact = false,
  tooltipSide = 'bottom',
  tooltipAlign = 'center',
  isScoringTrigger = false,
  triggerBadge = null,
}) => {
  const [hovered, setHovered] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const def = CONSUMABLE_MAP[item.defId];
  if (!def) return null;

  const editionOverlay =
    item.edition === 'foil'
      ? 'edition-foil'
      : item.edition === 'holo'
        ? 'edition-holo'
        : item.edition === 'polychrome'
          ? 'edition-polychrome'
          : '';

  const kindColor =
    def.kind === 'tarot' ? '#9333ea' : def.kind === 'planet' ? '#0ea5e9' : '#3b82f6';
  const edInfo = item.edition !== 'base' ? EDITION_TOOLTIP_INFO[item.edition] : null;
  const hasActionBar = selected && Boolean(onUse || onSell);
  const showTooltip = hovered || selected;
  const actionAlignClass =
    tooltipAlign === 'left'
      ? 'left-0'
      : tooltipAlign === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <div
      ref={anchorRef}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') setHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'touch') setHovered(false);
      }}
      className="relative group hover:z-[70] select-none"
    >
      {triggerBadge && (
        <div className="absolute -bottom-7 left-1/2 z-40 px-2.5 py-0.5 rounded-md font-display font-bold text-sm whitespace-nowrap balatro-shadow balatro-text-shadow animate-float-badge bg-[#fe5f55] text-[#fef08a]">
          {triggerBadge.label}
        </div>
      )}

      <div
        onClick={() => {
          if (onSelect) {
            onSelect();
          } else {
            setHovered((v) => !v);
          }
        }}
        onMouseMove={handleCardTiltMove}
        onMouseLeave={handleCardTiltLeave}
        className={`relative ${compact ? 'balatro-card-sm' : 'balatro-card-consumable'} cursor-pointer balatro-tilt overflow-hidden bg-transparent transition-transform duration-150 ${
          selected
            ? '-translate-y-3 drop-shadow-[0_12px_0_rgba(0,0,0,0.55)]'
            : 'drop-shadow-[0_6px_0_rgba(0,0,0,0.45)] hover:-translate-y-1.5'
        } ${isScoringTrigger ? 'animate-trigger-pop z-30' : ''} ${
          item.edition === 'negative' ? 'edition-negative' : ''
        }`}
      >
        <ConsumableSpriteImage def={def} className="w-full h-full object-contain" />
        {editionOverlay && <div className={`absolute inset-0 pointer-events-none ${editionOverlay}`} />}
      </div>

      {/* Authentic Balatro Hover Tooltip (viewport-safe, side-by-side edition box) */}
      <CardTooltipPortal
        anchorRef={anchorRef}
        visible={showTooltip}
        preferredSide={tooltipSide}
        preferredAlign={tooltipAlign}
        gap={hasActionBar ? 54 : 10}
        onDismiss={() => setHovered(false)}
      >
        <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-1.5 sm:gap-2 max-w-[calc(100vw-16px)]">
          <div className="w-[min(240px,calc(100vw-16px))] sm:w-60 xl:w-68 bg-[#323d48] border-[3px] border-[#8293a6] rounded-2xl p-2 balatro-shadow text-center shrink-0">
            <div className="font-display font-bold text-lg xl:text-xl text-white balatro-text-shadow pb-1.5 truncate px-1 leading-tight">
              {lang === 'tr' ? def.nameTr : def.name}
            </div>
            <div className="bg-[#f8fafc] text-[#28323d] rounded-xl px-2.5 py-1.5 text-xs xl:text-sm leading-snug shadow-inner border border-[#cbd5e1]">
              <BalatroDescription text={lang === 'tr' ? def.descriptionTr : def.description} />
            </div>
            <div className="flex items-center justify-center flex-wrap gap-1 pt-1.5">
              <span
                className="text-xs uppercase font-display font-bold px-2.5 py-0.5 rounded-md text-white shadow"
                style={{ backgroundColor: kindColor }}
              >
                {def.kind}
              </span>
              {edInfo && (
                <span
                  className="text-xs uppercase font-display font-bold px-2 py-0.5 rounded-md text-white shadow"
                  style={{
                    backgroundColor: edInfo.bg,
                    border: edInfo.border ? `1px solid ${edInfo.border}` : undefined,
                  }}
                >
                  {lang === 'tr' ? edInfo.trTitle : edInfo.enTitle}
                </span>
              )}
            </div>
          </div>

          {edInfo && (
            <div className="w-full sm:w-44 xl:w-52 bg-[#323d48] border-2 border-[#8293a6] rounded-xl p-1.5 balatro-shadow text-center shrink-0">
              <div className="font-display font-bold text-sm text-white balatro-text-shadow pb-1 leading-none">
                {lang === 'tr' ? edInfo.trTitle : edInfo.enTitle}
              </div>
              <div className="bg-[#f8fafc] text-[#28323d] rounded-lg px-2 py-1 text-xs xl:text-sm font-bold leading-snug">
                <BalatroDescription text={lang === 'tr' ? edInfo.trDescCon : edInfo.enDesc} />
              </div>
            </div>
          )}
        </div>
      </CardTooltipPortal>

      {hasActionBar && (
        <div className={`absolute -bottom-11 ${actionAlignClass} z-50 flex items-center gap-1 sm:gap-1.5 whitespace-nowrap`}>
          {onUse && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onUse(); }}
              className="px-2.5 sm:px-4 py-1.5 min-h-[34px] rounded-lg bg-[#fe5f55] text-white font-display font-bold text-xs sm:text-sm xl:text-base uppercase whitespace-nowrap balatro-btn shadow-[0_4px_0_#a32821] cursor-pointer"
            >
              {lang === 'tr' ? 'KULLAN' : 'USE'}
            </button>
          )}
          {onSell && sellValue !== undefined && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onSell(); }}
              className="px-2.5 sm:px-3.5 py-1.5 min-h-[34px] rounded-lg bg-[#22c55e] text-[#052e16] font-display font-bold text-xs sm:text-sm xl:text-base whitespace-nowrap balatro-btn shadow-[0_4px_0_#15803d] cursor-pointer"
            >
              ${sellValue}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export const VoucherCardView: React.FC<{
  voucherId: string;
  lang: 'en' | 'tr';
  cost?: number;
  onBuy?: () => void;
  canAfford?: boolean;
}> = ({ voucherId, lang, cost, onBuy, canAfford = true }) => {
  const [hovered, setHovered] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const v = VOUCHER_MAP[voucherId];
  if (!v) return null;
  const displayCost = cost ?? v.cost;

  return (
    <div
      ref={anchorRef}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') setHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'touch') setHovered(false);
      }}
      className="relative group hover:z-[70] flex flex-col items-center"
    >
      <div className="mb-1 px-3 py-0.5 rounded-md bg-[#11161c] border-2 border-[#f5c542] font-mono-num font-bold text-sm xl:text-base text-[#f5c542] balatro-shadow leading-tight">
        ${displayCost}
      </div>

      <div
        onClick={() => setHovered((val) => !val)}
        onMouseMove={handleCardTiltMove}
        onMouseLeave={handleCardTiltLeave}
        className="balatro-card-md bg-transparent balatro-tilt drop-shadow-[0_6px_0_rgba(0,0,0,0.5)] flex items-center justify-center cursor-pointer"
      >
        <VoucherSpriteImage def={v} className="w-full h-full object-contain" />
      </div>

      {onBuy && (
        <button
          type="button"
          onClick={onBuy}
          disabled={!canAfford}
          className={`mt-1.5 px-5 py-1.5 rounded-lg font-display font-bold text-sm xl:text-base uppercase balatro-btn cursor-pointer ${
            canAfford ? 'bg-[#f59e0b] text-black shadow-[0_4px_0_#995c00]' : 'bg-slate-700 text-slate-400 cursor-not-allowed'
          }`}
        >
          {lang === 'tr' ? 'AL' : 'BUY'}
        </button>
      )}

      <CardTooltipPortal anchorRef={anchorRef} visible={hovered} preferredSide="top" onDismiss={() => setHovered(false)}>
        <div className="w-[min(256px,calc(100vw-16px))] sm:w-64 xl:w-72 bg-[#323d48] border-[3px] border-[#8293a6] rounded-2xl p-2 balatro-shadow text-center">
          <div className="font-display font-bold text-lg xl:text-xl text-white balatro-text-shadow pb-1.5 leading-tight">
            {lang === 'tr' ? v.nameTr : v.name}
          </div>
          <div className="bg-[#f8fafc] text-[#28323d] rounded-xl px-3 py-2 text-sm xl:text-[15px] leading-snug shadow-inner border border-[#cbd5e1]">
            <BalatroDescription text={lang === 'tr' ? v.descriptionTr : v.description} />
          </div>
          <div className="pt-2">
            <span className="text-xs xl:text-sm uppercase font-display font-bold px-3 py-0.5 rounded-md bg-[#d97706] text-white shadow">
              {lang === 'tr' ? 'Kupon' : 'Voucher'}
            </span>
          </div>
        </div>
      </CardTooltipPortal>
    </div>
  );
};

export const BoosterPackView: React.FC<{
  pack: BoosterPack;
  lang: 'en' | 'tr';
  onBuy: () => void;
  canAfford: boolean;
  hidePrice?: boolean;
}> = ({ pack, lang, onBuy, canAfford, hidePrice = false }) => {
  const [imgErrored, setImgErrored] = useState(false);
  const [hovered, setHovered] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);

  const colors: Record<BoosterPack['kind'], [string, string]> = {
    Arcana: ['#7e22ce', '#c084fc'],
    Celestial: ['#0284c7', '#7dd3fc'],
    Standard: ['#dc2626', '#fca5a5'],
    Buffoon: ['#ea580c', '#fde047'],
    Spectral: ['#312e81', '#818cf8'],
  };
  const [c1, c2] = colors[pack.kind];
  const variant = pack.variant ?? 1;
  const label = `${pack.size === 'Normal' ? '' : pack.size + ' '}${pack.kind} Pack`;
  const spriteSrc = `/packs/${pack.kind.toLowerCase()}_${pack.size.toLowerCase()}_${variant}.png`;
  const fallbackSrc = `/packs/${pack.kind.toLowerCase()}_${pack.size.toLowerCase()}_1.png`;

  return (
    <div
      ref={anchorRef}
      onPointerEnter={(e) => {
        if (!hidePrice && e.pointerType !== 'touch') setHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'touch') setHovered(false);
      }}
      className="relative group hover:z-[70] flex flex-col items-center"
    >
      {!hidePrice && (
        <div className="mb-1 px-3 py-0.5 rounded-md bg-[#11161c] border-2 border-[#f5c542] font-mono-num font-bold text-sm xl:text-base text-[#f5c542] balatro-shadow leading-tight">
          {pack.cost === 0 ? (lang === 'tr' ? 'ÜCRETSİZ' : 'FREE') : `$${pack.cost}`}
        </div>
      )}

      <button
        type="button"
        onClick={onBuy}
        disabled={!canAfford}
        onMouseMove={handleCardTiltMove}
        onMouseLeave={handleCardTiltLeave}
        style={imgErrored ? { background: `linear-gradient(155deg, ${c1} 0%, ${c2} 100%)` } : undefined}
        className={`relative balatro-pack-card bg-transparent balatro-tilt drop-shadow-[0_6px_0_rgba(0,0,0,0.5)] flex flex-col items-center justify-center text-center transition-transform cursor-pointer ${
          canAfford ? 'hover:-translate-y-1.5' : 'opacity-55 cursor-not-allowed'
        }`}
      >
        {!imgErrored ? (
          <img
            src={spriteSrc}
            alt={label}
            referrerPolicy="no-referrer"
            onError={(e) => {
              const img = e.currentTarget;
              if (!img.dataset.triedFallback && variant !== 1) {
                img.dataset.triedFallback = '1';
                img.src = fallbackSrc;
              } else {
                setImgErrored(true);
              }
            }}
            className="w-full h-full object-contain pixelated"
            draggable={false}
          />
        ) : (
          <div className="w-full h-full rounded-lg border-2 border-white/70 flex flex-col items-center justify-center p-1">
            <div className="font-display font-bold text-sm text-white drop-shadow leading-tight">
              {label}
            </div>
          </div>
        )}
        {!hidePrice && (
          <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/80 border border-white/25 text-[9px] font-mono-num font-bold text-amber-300 leading-tight pointer-events-none">
            {pack.picks}/{pack.choices}
          </span>
        )}
      </button>

      {!hidePrice && (
        <CardTooltipPortal anchorRef={anchorRef} visible={hovered} preferredSide="top" onDismiss={() => setHovered(false)}>
          <div className="w-[min(240px,calc(100vw-16px))] sm:w-60 xl:w-68 bg-[#323d48] border-[3px] border-[#8293a6] rounded-2xl p-2 balatro-shadow text-center">
            <div className="font-display font-bold text-lg xl:text-xl text-white balatro-text-shadow pb-1.5 leading-tight">
              {label}
            </div>
            <div className="bg-[#f8fafc] text-[#28323d] rounded-xl px-3 py-2 text-sm xl:text-[15px] leading-snug shadow-inner border border-[#cbd5e1]">
              {lang === 'tr' ? `${pack.choices} karttan ${pack.picks} seç` : `Choose ${pack.picks} of up to ${pack.choices} cards`}
            </div>
          </div>
        </CardTooltipPortal>
      )}
    </div>
  );
};
