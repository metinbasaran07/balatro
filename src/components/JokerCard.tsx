import React, { useState } from 'react';
import { CONSUMABLE_MAP } from '../data/consumables';
import { JOKER_MAP } from '../data/jokers';
import { VOUCHER_MAP } from '../data/vouchers_blinds_decks';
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
import { formatRank } from './PlayingCard';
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
        <span className="text-[8px] font-display font-bold tracking-wider px-1 rounded bg-black/50 text-white uppercase">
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

const BalatroDescription: React.FC<{ text: string }> = ({ text }) => {
  const parts = text.split(/(\+\d+\s*(?:Chips|Fiş)|\+\d+(?:\.\d+)?\s*(?:Mult|Çarpan)|X\d+(?:\.\d+)?(?:\s*(?:Mult|Çarpan))?|\$\d+)/gi);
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
            <span key={idx} className="inline-block px-1 rounded bg-[#fe5f55] text-white font-bold mx-0.5">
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
  triggerBadge?: { label: string; kind: 'chips' | 'mult' | 'xmult' | 'money' | 'shatter' | 'again' | 'balance' } | null;
  disabled?: boolean;
  compact?: boolean;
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
  triggerBadge = null,
  disabled = false,
  compact = false,
  draggable = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}) => {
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
    return null;
  })();

  return (
    <div
      className="relative group select-none"
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
    >
      {triggerBadge && (
        <div
          className={`absolute -bottom-7 left-1/2 z-40 px-2.5 py-0.5 rounded-md font-display font-bold text-sm whitespace-nowrap balatro-shadow balatro-text-shadow animate-float-badge ${badgeBg}`}
        >
          {triggerBadge.label}
        </div>
      )}

      <div
        onClick={onSelect}
        onMouseMove={handleCardTiltMove}
        onMouseLeave={handleCardTiltLeave}
        className={`relative ${compact ? 'w-[71px] h-[95px]' : 'w-[88px] h-[118px]'} rounded-lg cursor-pointer balatro-tilt overflow-hidden bg-transparent transition-transform duration-150 ${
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
          <div className="absolute top-1 right-1 flex flex-col items-end gap-0.5 z-10">
            {joker.eternal && (
              <div title="Eternal">
                <EternalStickerSprite className="w-4 h-4 object-contain drop-shadow" />
              </div>
            )}
            {joker.perishableRoundsLeft !== undefined && (
              <div className="relative" title={`Perishable (${joker.perishableRoundsLeft})`}>
                <PerishableStickerSprite className="w-4 h-4 object-contain drop-shadow" />
                <span className="absolute -bottom-1 -right-1 px-0.5 rounded bg-black/85 text-[8px] font-mono-num font-bold text-cyan-300 leading-none">
                  {joker.perishableRoundsLeft}
                </span>
              </div>
            )}
            {joker.rental && (
              <div title="Rental (-$3/round)">
                <RentalStickerSprite className="w-4 h-4 object-contain drop-shadow" />
              </div>
            )}
          </div>
        )}

        {!isFaceDown && scalingText && (
          <div className="absolute bottom-1 inset-x-1 text-center bg-black/80 rounded px-1 py-0.5 text-[9px] font-mono-num font-bold text-amber-300 truncate z-10">
            {scalingText}
          </div>
        )}

        {joker.debuffed && (
          <div className="absolute inset-0 bg-black/45 flex items-center justify-center pointer-events-none z-20">
            <svg viewBox="0 0 40 40" className="w-11 h-11 text-[#ef4444] drop-shadow">
              <path d="M8 8 L32 32 M32 8 L8 32" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
            </svg>
          </div>
        )}
      </div>

      {/* Authentic Balatro Hover Tooltip (slate frame + white inner card + rarity/edition pills) */}
      <div className="hidden group-hover:block absolute left-1/2 -translate-x-1/2 top-full mt-2 z-50 w-56 bg-[#343f4b] border-2 border-[#7b8b9c] rounded-xl p-1.5 balatro-shadow pointer-events-none text-center">
        {isFaceDown ? (
          <>
            <div className="font-display font-bold text-sm text-white pb-1">???</div>
            <div className="bg-[#f8fafc] text-[#334155] rounded-lg px-2.5 py-2 text-xs leading-snug">
              {lang === 'tr'
                ? 'Amber Meşe Palamudu tarafından ters çevrildi'
                : 'Flipped face down by Amber Acorn'}
            </div>
          </>
        ) : (
          <>
            <div className="font-display font-bold text-sm text-white balatro-text-shadow pb-1 truncate px-1">
              {lang === 'tr' ? def.nameTr : def.name}
            </div>
            <div className="bg-[#f8fafc] text-[#334155] rounded-lg px-2.5 py-2 text-xs leading-snug shadow-inner">
              <BalatroDescription text={lang === 'tr' ? def.descriptionTr : def.description} />
              {scalingText && (
                <div className="mt-1 text-[11px] font-mono-num font-bold text-[#0f172a]">
                  ({lang === 'tr' ? 'Mevcut' : 'Currently'}: <span className="text-[#009dff]">{scalingText}</span>)
                </div>
              )}
            </div>
            <div className="flex items-center justify-center flex-wrap gap-1 pt-1.5">
              <span
                className="text-[10px] font-display font-bold px-2.5 py-0.5 rounded-md text-white balatro-text-shadow shadow"
                style={{ backgroundColor: rarityColor }}
              >
                {def.rarity}
              </span>
              {joker.edition !== 'base' && (
                <span className="text-[10px] font-display font-bold px-2 py-0.5 rounded-md bg-[#0ea5e9] text-white uppercase shadow">
                  {joker.edition}
                </span>
              )}
              {joker.eternal && (
                <span className="text-[10px] font-display font-bold px-2 py-0.5 rounded-md bg-[#7c3aed] text-white shadow">
                  Eternal
                </span>
              )}
              {joker.perishableRoundsLeft !== undefined && (
                <span className="text-[10px] font-display font-bold px-2 py-0.5 rounded-md bg-[#0284c7] text-white shadow">
                  {joker.debuffed ? 'Debuffed' : `${joker.perishableRoundsLeft}/5`}
                </span>
              )}
              {joker.rental && (
                <span className="text-[10px] font-display font-bold px-2 py-0.5 rounded-md bg-[#d97706] text-white shadow">
                  Rental -$3
                </span>
              )}
            </div>
          </>
        )}
      </div>

      {/* Action tabs when selected */}
      {selected && (onSell || onMoveLeft || onMoveRight) && (
        <div className="absolute -bottom-9 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1">
          {onMoveLeft && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onMoveLeft(); }}
              className="px-1.5 py-1 rounded bg-[#3b4754] hover:bg-[#4c5b6b] text-white text-xs font-bold balatro-btn cursor-pointer"
              title="Move Left"
            >
              ◀
            </button>
          )}
          {onSell && !joker.eternal && sellValue !== undefined && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onSell(); }}
              className="px-2.5 py-1 rounded-lg bg-[#22c55e] text-[#052e16] font-display font-bold text-xs uppercase whitespace-nowrap balatro-btn cursor-pointer"
            >
              {lang === 'tr' ? `SAT $${sellValue}` : `SELL $${sellValue}`}
            </button>
          )}
          {onMoveRight && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onMoveRight(); }}
              className="px-1.5 py-1 rounded bg-[#3b4754] hover:bg-[#4c5b6b] text-white text-xs font-bold balatro-btn cursor-pointer"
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
  isScoringTrigger = false,
  triggerBadge = null,
}) => {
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

  return (
    <div className="relative group select-none">
      {triggerBadge && (
        <div className="absolute -bottom-7 left-1/2 z-40 px-2.5 py-0.5 rounded-md font-display font-bold text-sm whitespace-nowrap balatro-shadow balatro-text-shadow animate-float-badge bg-[#fe5f55] text-[#fef08a]">
          {triggerBadge.label}
        </div>
      )}

      <div
        onClick={onSelect}
        onMouseMove={handleCardTiltMove}
        onMouseLeave={handleCardTiltLeave}
        className={`relative ${compact ? 'w-[68px] h-[91px]' : 'w-[78px] h-[104px]'} rounded-lg cursor-pointer balatro-tilt overflow-hidden bg-transparent transition-transform duration-150 ${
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

      {/* Authentic Balatro Hover Tooltip */}
      <div className="hidden group-hover:block absolute left-1/2 -translate-x-1/2 top-full mt-2 z-50 w-52 bg-[#343f4b] border-2 border-[#7b8b9c] rounded-xl p-1.5 balatro-shadow pointer-events-none text-center">
        <div className="font-display font-bold text-sm text-white balatro-text-shadow pb-1 truncate px-1">
          {lang === 'tr' ? def.nameTr : def.name}
        </div>
        <div className="bg-[#f8fafc] text-[#334155] rounded-lg px-2 py-1.5 text-[11px] leading-snug shadow-inner">
          <BalatroDescription text={lang === 'tr' ? def.descriptionTr : def.description} />
        </div>
        <div className="flex items-center justify-center pt-1.5">
          <span
            className="text-[10px] uppercase font-display font-bold px-2.5 py-0.5 rounded-md text-white shadow"
            style={{ backgroundColor: kindColor }}
          >
            {def.kind}
          </span>
        </div>
      </div>

      {selected && (onUse || onSell) && (
        <div className="absolute -bottom-9 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1">
          {onUse && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onUse(); }}
              className="px-2.5 py-1 rounded-lg bg-[#fe5f55] text-white font-display font-bold text-xs uppercase whitespace-nowrap balatro-btn cursor-pointer"
            >
              {lang === 'tr' ? 'KULLAN' : 'USE'}
            </button>
          )}
          {onSell && sellValue !== undefined && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onSell(); }}
              className="px-2 py-1 rounded-lg bg-[#22c55e] text-[#052e16] font-display font-bold text-xs whitespace-nowrap balatro-btn cursor-pointer"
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
  const v = VOUCHER_MAP[voucherId];
  if (!v) return null;
  const displayCost = cost ?? v.cost;

  return (
    <div className="relative group flex flex-col items-center">
      <div className="mb-1 px-2.5 py-0.5 rounded-md bg-[#11161c] border-2 border-[#f5c542] font-mono-num font-bold text-xs text-[#f5c542] balatro-shadow">
        ${displayCost}
      </div>

      <div
        onMouseMove={handleCardTiltMove}
        onMouseLeave={handleCardTiltLeave}
        className="w-[88px] h-[118px] bg-transparent balatro-tilt drop-shadow-[0_6px_0_rgba(0,0,0,0.5)] flex items-center justify-center"
      >
        <VoucherSpriteImage def={v} className="w-full h-full object-contain" />
      </div>

      {onBuy && (
        <button
          type="button"
          onClick={onBuy}
          disabled={!canAfford}
          className={`mt-1.5 px-3.5 py-1 rounded-lg font-display font-bold text-xs uppercase balatro-btn cursor-pointer ${
            canAfford ? 'bg-[#f59e0b] text-black' : 'bg-slate-700 text-slate-400 cursor-not-allowed'
          }`}
        >
          {lang === 'tr' ? 'AL' : 'BUY'}
        </button>
      )}

      <div className="hidden group-hover:block absolute left-1/2 -translate-x-1/2 bottom-full mb-2 z-50 w-52 bg-[#343f4b] border-2 border-[#7b8b9c] rounded-xl p-1.5 balatro-shadow pointer-events-none text-center">
        <div className="font-display font-bold text-sm text-white balatro-text-shadow pb-1">
          {lang === 'tr' ? v.nameTr : v.name}
        </div>
        <div className="bg-[#f8fafc] text-[#334155] rounded-lg px-2 py-1.5 text-[11px] leading-snug shadow-inner">
          {lang === 'tr' ? v.descriptionTr : v.description}
        </div>
        <div className="pt-1.5">
          <span className="text-[10px] uppercase font-display font-bold px-2.5 py-0.5 rounded-md bg-[#d97706] text-white shadow">
            {lang === 'tr' ? 'Kupon' : 'Voucher'}
          </span>
        </div>
      </div>
    </div>
  );
};

export const BoosterPackView: React.FC<{
  pack: BoosterPack;
  lang: 'en' | 'tr';
  onBuy: () => void;
  canAfford: boolean;
}> = ({ pack, lang, onBuy, canAfford }) => {
  const [imgErrored, setImgErrored] = useState(false);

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
    <div className="relative group flex flex-col items-center">
      <div className="mb-1 px-2.5 py-0.5 rounded-md bg-[#11161c] border-2 border-[#f5c542] font-mono-num font-bold text-xs text-[#f5c542] balatro-shadow">
        {pack.cost === 0 ? (lang === 'tr' ? 'ÜCRETSİZ' : 'FREE') : `$${pack.cost}`}
      </div>

      <button
        type="button"
        onClick={onBuy}
        disabled={!canAfford}
        onMouseMove={handleCardTiltMove}
        onMouseLeave={handleCardTiltLeave}
        style={imgErrored ? { background: `linear-gradient(155deg, ${c1} 0%, ${c2} 100%)` } : undefined}
        className={`relative w-[88px] h-[118px] bg-transparent balatro-tilt drop-shadow-[0_6px_0_rgba(0,0,0,0.5)] flex flex-col items-center justify-center text-center transition-transform cursor-pointer ${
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
            <div className="font-display font-bold text-xs text-white drop-shadow leading-tight">
              {label}
            </div>
          </div>
        )}
      </button>

      <div className="hidden group-hover:block absolute left-1/2 -translate-x-1/2 bottom-full mb-2 z-50 w-48 bg-[#343f4b] border-2 border-[#7b8b9c] rounded-xl p-1.5 balatro-shadow pointer-events-none text-center">
        <div className="font-display font-bold text-sm text-white balatro-text-shadow pb-1">{label}</div>
        <div className="bg-[#f8fafc] text-[#334155] rounded-lg px-2 py-1.5 text-[11px] leading-snug shadow-inner">
          {lang === 'tr' ? `${pack.choices} karttan ${pack.picks} seç` : `Choose ${pack.picks} of up to ${pack.choices} cards`}
        </div>
      </div>
    </div>
  );
};
