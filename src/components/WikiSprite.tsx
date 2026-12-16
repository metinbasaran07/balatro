import React, { useState } from 'react';
import { BOSS_BLIND_MAP, DECK_MAP, SKIP_TAG_MAP, STAKE_DEFS } from '../data/vouchers_blinds_decks';

export const SpriteImg: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallback?: React.ReactNode;
}> = ({ src, alt, className = 'w-full h-full object-contain', fallback = null }) => {
  const [errored, setErrored] = useState(false);

  if (errored || !src) {
    return <>{fallback}</>;
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={`${className} pixelated`}
      draggable={false}
    />
  );
};

export const BlindChipSprite: React.FC<{
  blindIndex: 0 | 1 | 2;
  bossBlindId?: string;
  className?: string;
}> = ({ blindIndex, bossBlindId, className = 'w-12 h-12 object-contain drop-shadow-[0_3px_4px_rgba(0,0,0,0.65)]' }) => {
  const boss = blindIndex === 2 && bossBlindId ? BOSS_BLIND_MAP[bossBlindId] : null;
  const src =
    blindIndex === 0
      ? '/blinds/small_blind.png'
      : blindIndex === 1
        ? '/blinds/big_blind.png'
        : boss?.image ?? '/blinds/the_hook.png';
  const alt =
    blindIndex === 0 ? 'Small Blind' : blindIndex === 1 ? 'Big Blind' : boss?.name ?? 'Boss Blind';
  const color =
    blindIndex === 0 ? '#1d4ed8' : blindIndex === 1 ? '#d97706' : boss?.color ?? '#b91c1c';

  return (
    <SpriteImg
      src={src}
      alt={alt}
      className={className}
      fallback={
        <div
          className="w-10 h-10 rounded-full border-2 border-white/60 shrink-0 shadow"
          style={{ backgroundColor: color }}
        />
      }
    />
  );
};

export const SkipTagSprite: React.FC<{
  tagId: string;
  className?: string;
}> = ({ tagId, className = 'w-9 h-9 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]' }) => {
  const tag = SKIP_TAG_MAP[tagId];
  if (!tag) return null;

  return (
    <SpriteImg
      src={tag.image}
      alt={tag.name}
      className={className}
      fallback={
        <span
          className="inline-block w-6 h-6 rounded-md border border-white/50"
          style={{ backgroundColor: tag.color }}
        />
      }
    />
  );
};

export const DeckSprite: React.FC<{
  deckId: string;
  className?: string;
}> = ({ deckId, className = 'w-full h-full object-contain' }) => {
  const deck = DECK_MAP[deckId];
  if (!deck) return null;

  return (
    <SpriteImg
      src={deck.image}
      alt={deck.name}
      className={className}
      fallback={
        <div
          className="w-full h-full rounded-lg border-2 border-white/50 flex items-center justify-center text-white font-display font-bold text-xs"
          style={{ backgroundColor: deck.color }}
        >
          {deck.name}
        </div>
      }
    />
  );
};

export const StakeChipSprite: React.FC<{
  stakeId: string;
  className?: string;
}> = ({ stakeId, className = 'w-7 h-7 object-contain shrink-0 drop-shadow' }) => {
  const stake = STAKE_DEFS.find((s) => s.id === stakeId);
  if (!stake) return null;

  return (
    <SpriteImg
      src={stake.image}
      alt={stake.name}
      className={className}
      fallback={
        <span
          className="w-5 h-5 rounded-full border-2 border-white/60 shrink-0"
          style={{ backgroundColor: stake.color }}
        />
      }
    />
  );
};

export const EternalStickerSprite: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5 object-contain drop-shadow',
}) => (
  <SpriteImg
    src="/modifiers/eternal_sticker.png"
    alt="Eternal"
    className={className}
    fallback={
      <span className="w-5 h-5 rounded-full bg-[#7c3aed] border border-white flex items-center justify-center text-[10px] font-bold text-white shadow">
        ∞
      </span>
    }
  />
);

export const PerishableStickerSprite: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5 object-contain drop-shadow',
}) => (
  <SpriteImg
    src="/modifiers/perishable_sticker.png"
    alt="Perishable"
    className={className}
    fallback={
      <span className="w-5 h-5 rounded-full bg-[#0284c7] border border-white flex items-center justify-center text-[9px] font-bold text-white shadow">
        ⏳
      </span>
    }
  />
);

export const RentalStickerSprite: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5 object-contain drop-shadow',
}) => (
  <SpriteImg
    src="/modifiers/rental_sticker.png"
    alt="Rental"
    className={className}
    fallback={
      <span className="w-5 h-5 rounded-full bg-[#d97706] border border-white flex items-center justify-center text-[10px] font-bold text-white shadow">
        $
      </span>
    }
  />
);
