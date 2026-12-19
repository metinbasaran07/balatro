import React, { useState } from 'react';
import { PLANET_DEFS, SPECTRAL_DEFS, TAROT_DEFS } from '../data/consumables';
import { JOKER_DEFS, JOKER_MAP } from '../data/jokers';
import {
  BOSS_BLIND_DEFS,
  BOSS_BLIND_MAP,
  DECK_DEFS,
  SKIP_TAG_DEFS,
  SKIP_TAG_MAP,
  STAKE_DEFS,
  VOUCHER_DEFS,
  VOUCHER_MAP,
} from '../data/vouchers_blinds_decks';
import { getBlindTargetScore } from '../engine/gameLogic';
import { POKER_HAND_NAMES_TR, UI_TEXT } from '../engine/i18n';
import { POKER_HAND_ORDER, getHandStats } from '../engine/poker';
import { GameSettings, Rank, RunState, Suit } from '../types/game';
import {
  ConsumableSpriteImage,
  JokerSpriteImage,
  VoucherSpriteImage,
} from './JokerCard';
import { SuitIcon, formatRank, getSuitColor } from './PlayingCard';
import { BlindChipSprite, DeckSprite, SkipTagSprite, StakeChipSprite } from './WikiSprite';
import { PWAInstallButton } from './PWAInstallButton';
import { formatBalatroNumber } from '../utils/format';
import {
  DECK_UNLOCK_TASKS,
  JOKER_UNLOCK_TASKS,
  PlayerProgress,
  STAKE_UNLOCK_TASKS,
  VOUCHER_UNLOCK_TASKS,
  getTotalCollectionCount,
  getTotalDiscoveredCount,
  isDeckUnlocked,
  isJokerUnlocked,
  isStakeUnlocked,
  isVoucherUnlocked,
} from '../engine/progression';

/* 1. NEW RUN MODAL (Authentic Balatro Deck & Stake Showcase + Seeded Toggle) */
export const NewRunModal: React.FC<{
  lang: 'en' | 'tr';
  progress: PlayerProgress;
  onStart: (deckId: string, stakeId: string, seed: string) => void;
  onClose: () => void;
}> = ({ lang, progress, onStart, onClose }) => {
  const t = UI_TEXT[lang];
  const [deckIdx, setDeckIdx] = useState(0);
  const [stakeIdx, setStakeIdx] = useState(0);
  const [seededMode, setSeededMode] = useState(false);
  const [seed, setSeed] = useState('');

  const selectedDeck = DECK_DEFS[deckIdx] ?? DECK_DEFS[0];
  const selectedStake = STAKE_DEFS[stakeIdx] ?? STAKE_DEFS[0];
  const deckUnlocked = isDeckUnlocked(selectedDeck.id, progress);
  const stakeUnlocked = isStakeUnlocked(selectedStake.id, progress);
  const canStart = deckUnlocked && stakeUnlocked;
  const deckTask = DECK_UNLOCK_TASKS[selectedDeck.id];
  const stakeTask = STAKE_UNLOCK_TASKS[selectedStake.id];
  const deckProg = deckTask?.progress?.(progress);

  const stepDeck = (delta: -1 | 1) => {
    setDeckIdx((prev) => (prev + delta + DECK_DEFS.length) % DECK_DEFS.length);
  };

  const stepStake = (delta: -1 | 1) => {
    setStakeIdx((prev) => (prev + delta + STAKE_DEFS.length) % STAKE_DEFS.length);
  };

  return (
    <div className="safe-modal fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4">
      <div className="w-full max-w-3xl balatro-panel rounded-2xl p-3.5 sm:p-6 flex flex-col gap-3 sm:gap-4 max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#4e5e6e]/60 pb-2.5 sm:pb-3">
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-white balatro-text-shadow tracking-wide">
            {t.newRun}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-sm sm:text-base balatro-btn shadow-[0_4px_0_#a32821] cursor-pointer"
          >
            {t.back}
          </button>
        </div>

        {/* Deck Carousel Showcase */}
        <div className="balatro-well rounded-2xl p-3 sm:p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-display font-bold uppercase tracking-wider text-slate-300">
              {t.selectDeck}
            </span>
            <span className="text-sm font-mono-num font-bold text-[#f5c542]">
              {progress.unlockedDecks.length}/{DECK_DEFS.length}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => stepDeck(-1)}
              className="w-9 sm:w-11 h-20 sm:h-24 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-xl sm:text-2xl balatro-btn shadow-[0_4px_0_#a32821] cursor-pointer shrink-0 flex items-center justify-center"
              aria-label="Previous Deck"
            >
              ◀
            </button>

            <div className="flex-1 bg-[#11161c] rounded-xl p-3.5 border-2 border-[#33404d] flex flex-col sm:flex-row items-center gap-4 min-w-0">
              <div className="relative w-24 h-32 shrink-0 flex items-center justify-center">
                <div className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-lg bg-slate-300/25 border border-slate-500/40" />
                <div className="relative w-full h-full rounded-lg overflow-hidden drop-shadow-[0_6px_0_rgba(0,0,0,0.6)]">
                  <DeckSprite
                    deckId={selectedDeck.id}
                    className={`w-full h-full object-contain ${!deckUnlocked ? 'grayscale brightness-50' : ''}`}
                  />
                </div>
                {!deckUnlocked && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/45 rounded-lg">
                    <span className="px-2.5 py-1 rounded-lg bg-black/85 border border-slate-500 text-base font-display font-bold text-amber-300">
                      🔒
                    </span>
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 text-center sm:text-left">
                <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                  <h3 className="font-display font-bold text-2xl text-white balatro-text-shadow">
                    {lang === 'tr' ? selectedDeck.nameTr : selectedDeck.name}
                  </h3>
                  {!deckUnlocked && (
                    <span className="px-2.5 py-0.5 rounded-md bg-[#fe5f55] text-white font-display font-bold text-xs uppercase">
                      {t.locked}
                    </span>
                  )}
                </div>

                {deckUnlocked ? (
                  <p className="mt-1.5 text-base text-slate-200 leading-snug bg-[#1b2229] rounded-lg px-3 py-2 border border-slate-700/80">
                    {lang === 'tr' ? selectedDeck.descriptionTr : selectedDeck.description}
                  </p>
                ) : (
                  <div className="mt-1.5 bg-[#1b2229] rounded-lg px-3 py-2 border border-amber-500/35">
                    <p className="text-sm text-amber-300 leading-snug">
                      {deckTask ? (lang === 'tr' ? deckTask.tr : deckTask.en) : t.locked}
                    </p>
                    {deckProg && (
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#f5c542]"
                            style={{ width: `${Math.min(100, (deckProg.current / deckProg.target) * 100)}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono-num font-bold text-white">
                          {deckProg.current}/{deckProg.target}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => stepDeck(1)}
              className="w-9 sm:w-11 h-20 sm:h-24 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-xl sm:text-2xl balatro-btn shadow-[0_4px_0_#a32821] cursor-pointer shrink-0 flex items-center justify-center"
              aria-label="Next Deck"
            >
              ▶
            </button>
          </div>

          {/* Quick-jump deck thumbnail strip */}
          <div className="flex items-center justify-center gap-1.5 flex-wrap pt-1">
            {DECK_DEFS.map((d, idx) => {
              const unlocked = isDeckUnlocked(d.id, progress);
              const active = idx === deckIdx;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDeckIdx(idx)}
                  title={lang === 'tr' ? d.nameTr : d.name}
                  className={`relative w-9 h-12 rounded-md border-2 overflow-hidden transition-transform cursor-pointer ${
                    active
                      ? 'border-[#f5c542] -translate-y-1 ring-2 ring-[#f5c542]/70 scale-110 z-10'
                      : unlocked
                        ? 'border-white/25 opacity-80 hover:opacity-100'
                        : 'border-slate-700 opacity-45 hover:opacity-75'
                  }`}
                >
                  <DeckSprite
                    deckId={d.id}
                    className={`w-full h-full object-contain ${!unlocked ? 'grayscale brightness-50' : ''}`}
                  />
                  {!unlocked && (
                    <span className="absolute inset-0 flex items-center justify-center text-[10px] bg-black/35">
                      🔒
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Stake Carousel Selector */}
        <div className="balatro-well rounded-2xl p-3 sm:p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-display font-bold uppercase tracking-wider text-slate-300">
              {t.selectStake}
            </span>
            <span className="text-sm font-mono-num font-bold text-[#f5c542]">
              {progress.unlockedStakes.length}/{STAKE_DEFS.length}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => stepStake(-1)}
              className="w-9 sm:w-11 h-14 sm:h-16 rounded-xl bg-[#f59e0b] text-white balatro-text-shadow font-display font-bold text-xl sm:text-2xl balatro-btn shadow-[0_4px_0_#995c00] cursor-pointer shrink-0 flex items-center justify-center"
              aria-label="Previous Stake"
            >
              ◀
            </button>

            <div className="flex-1 bg-[#11161c] rounded-xl p-2.5 sm:p-3 border-2 border-[#33404d] flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className={`shrink-0 ${!stakeUnlocked ? 'grayscale opacity-60' : ''}`}>
                <StakeChipSprite stakeId={selectedStake.id} className="w-10 h-10 sm:w-12 sm:h-12 object-contain" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-display font-bold text-lg sm:text-xl text-white balatro-text-shadow">
                    {!stakeUnlocked ? '🔒 ' : ''}
                    {lang === 'tr' ? selectedStake.nameTr : selectedStake.name}
                  </span>
                  {stakeUnlocked && stakeIdx > 0 && (
                    <span className="text-xs font-display font-bold px-2 py-0.5 rounded bg-[#273340] text-amber-300">
                      {t.includesPreviousStakes}
                    </span>
                  )}
                </div>
                <p className={`text-xs sm:text-sm mt-0.5 leading-snug ${stakeUnlocked ? 'text-slate-200' : 'text-amber-300'}`}>
                  {stakeUnlocked
                    ? lang === 'tr'
                      ? selectedStake.descriptionTr
                      : selectedStake.description
                    : stakeTask
                      ? `${t.locked}: ${lang === 'tr' ? stakeTask.tr : stakeTask.en}`
                      : t.locked}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => stepStake(1)}
              className="w-9 sm:w-11 h-14 sm:h-16 rounded-xl bg-[#f59e0b] text-white balatro-text-shadow font-display font-bold text-xl sm:text-2xl balatro-btn shadow-[0_4px_0_#995c00] cursor-pointer shrink-0 flex items-center justify-center"
              aria-label="Next Stake"
            >
              ▶
            </button>
          </div>

          <div className="flex items-center justify-center gap-2.5 flex-wrap">
            {STAKE_DEFS.map((s, idx) => {
              const unlocked = isStakeUnlocked(s.id, progress);
              const active = idx === stakeIdx;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStakeIdx(idx)}
                  title={lang === 'tr' ? s.nameTr : s.name}
                  className={`relative p-1.5 rounded-full border-2 transition-transform cursor-pointer ${
                    active
                      ? 'border-[#f5c542] bg-[#1b2229] scale-115 ring-2 ring-[#f5c542]/70'
                      : unlocked
                        ? 'border-slate-700 bg-[#11161c] opacity-85 hover:opacity-100'
                        : 'border-slate-800 bg-[#11161c] opacity-45 hover:opacity-75'
                  }`}
                >
                  <StakeChipSprite
                    stakeId={s.id}
                    className={`w-7 h-7 object-contain ${!unlocked ? 'grayscale' : ''}`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Seeded Run Toggle + PLAY CTA */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
          <label className="flex items-center gap-2.5 bg-[#11161c] border-2 border-[#33404d] rounded-xl px-3.5 py-2.5 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={seededMode}
              onChange={(e) => {
                setSeededMode(e.target.checked);
                if (!e.target.checked) setSeed('');
              }}
              className="w-5 h-5 accent-[#009dff] cursor-pointer"
            />
            <span className="font-display font-bold text-base text-white">{t.seededRun}</span>
          </label>

          {seededMode ? (
            <input
              type="text"
              value={seed}
              onChange={(e) => setSeed(e.target.value.toUpperCase())}
              placeholder={t.seedPlaceholder}
              maxLength={12}
              autoFocus
              className="flex-1 bg-[#10151c] border-2 border-[#009dff] rounded-xl px-4 py-2.5 font-mono-num text-base text-white placeholder:text-slate-500 focus:outline-none"
            />
          ) : (
            <div className="flex-1 hidden sm:block" />
          )}

          <button
            type="button"
            disabled={!canStart}
            onClick={() => canStart && onStart(selectedDeck.id, selectedStake.id, seededMode ? seed : '')}
            className={`px-10 py-3 rounded-xl font-display font-bold text-xl uppercase tracking-wider balatro-btn ${
              canStart
                ? 'bg-[#009dff] text-white shadow-[0_5px_0_#005b99] cursor-pointer'
                : 'bg-slate-700 text-slate-400 cursor-not-allowed'
            }`}
          >
            {canStart ? t.startRun : t.locked}
          </button>
        </div>
      </div>
    </div>
  );
};

/* 2. RUN INFO MODAL */
export const RunInfoModal: React.FC<{
  state: RunState;
  lang: 'en' | 'tr';
  onClose: () => void;
}> = ({ state, lang, onClose }) => {
  const t = UI_TEXT[lang];
  const [tab, setTab] = useState<'hands' | 'blinds' | 'vouchers'>('hands');
  const boss = BOSS_BLIND_MAP[state.bossBlindId];

  return (
    <div className="safe-modal fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4">
      <div className="w-full max-w-2xl bg-[#1a222b] border-4 border-[#3a4654] rounded-2xl p-3.5 sm:p-5 balatro-shadow flex flex-col gap-3 sm:gap-4 max-h-[90dvh]">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {(['hands', 'blinds', 'vouchers'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl font-display font-bold text-xs sm:text-sm balatro-btn cursor-pointer ${
                  tab === k ? 'bg-[#fe5f55] text-white' : 'bg-[#28323e] text-slate-300'
                }`}
              >
                {k === 'hands' ? t.pokerHands : k === 'blinds' ? t.blinds : t.vouchers}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-slate-700 text-white font-display font-bold text-xs sm:text-sm balatro-btn cursor-pointer ml-auto"
          >
            {t.close}
          </button>
        </div>

        <div className="overflow-y-auto pr-1 flex-1">
          {tab === 'hands' && (
            <div className="flex flex-col gap-1.5">
              {POKER_HAND_ORDER.map((handName) => {
                const info = state.handLevels[handName];
                if (
                  (handName === 'Five of a Kind' || handName === 'Flush House' || handName === 'Flush Five') &&
                  info.timesPlayed === 0 &&
                  info.level <= 1
                ) {
                  return null;
                }
                const stats = getHandStats(info);
                return (
                  <div
                    key={handName}
                    className="flex items-center justify-between gap-2 bg-[#11161c] rounded-xl px-2.5 sm:px-3.5 py-2 border border-slate-700/80"
                  >
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                      <span className="font-mono-num text-xs font-bold text-amber-300 w-8 sm:w-10 shrink-0">
                        Lv.{info.level}
                      </span>
                      <span className="font-display font-bold text-xs sm:text-sm text-white truncate">
                        {lang === 'tr' ? POKER_HAND_NAMES_TR[handName] : handName}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                      <span className="px-1.5 sm:px-2 py-0.5 rounded bg-[#009dff] font-mono-num font-bold text-xs text-white min-w-[40px] sm:min-w-[54px] text-right">
                        {stats.chips}
                      </span>
                      <span className="text-[#fe5f55] font-bold text-xs">×</span>
                      <span className="px-1.5 sm:px-2 py-0.5 rounded bg-[#fe5f55] font-mono-num font-bold text-xs text-white min-w-[34px] sm:min-w-[44px] text-left">
                        {stats.mult}
                      </span>
                      <span className="font-mono-num text-[11px] sm:text-xs text-slate-400 w-7 sm:w-10 text-right">
                        #{info.timesPlayed}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'blinds' && (
            <div className="flex flex-col gap-2.5">
              {([0, 1, 2] as const).map((idx) => {
                const isCurrent = state.blindIndex === idx;
                const isSkipped = (state.skippedBlindsThisAnte ?? []).includes(idx);
                const isDefeated = state.blindIndex > idx && !isSkipped;
                const target = getBlindTargetScore(state, idx);
                const tag =
                  idx === 0
                    ? SKIP_TAG_MAP[state.smallBlindTagId]
                    : idx === 1
                      ? SKIP_TAG_MAP[state.bigBlindTagId]
                      : null;
                const name =
                  idx === 0
                    ? t.smallBlind
                    : idx === 1
                      ? t.bigBlind
                      : boss
                        ? lang === 'tr'
                          ? boss.nameTr
                          : boss.name
                        : t.bossBlind;
                const statusLabel = isCurrent
                  ? lang === 'tr'
                    ? 'Mevcut'
                    : 'Current'
                  : isSkipped
                    ? lang === 'tr'
                      ? 'Atlandı'
                      : 'Skipped'
                    : isDefeated
                      ? lang === 'tr'
                        ? 'Yenildi'
                        : 'Defeated'
                      : lang === 'tr'
                        ? 'Sıradaki'
                        : 'Upcoming';

                return (
                  <div
                    key={idx}
                    className={`bg-[#11161c] rounded-xl p-3.5 border flex items-center justify-between gap-4 ${
                      isCurrent ? 'border-[#f59e0b]' : 'border-slate-700/80 opacity-85'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <BlindChipSprite
                        blindIndex={idx}
                        bossBlindId={idx === 2 ? state.bossBlindId : undefined}
                        className="w-12 h-12 object-contain shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold text-base text-white">{name}</span>
                          <span
                            className={`text-[10px] font-display font-bold uppercase px-1.5 py-0.5 rounded ${
                              isCurrent
                                ? 'bg-[#f59e0b]/25 text-[#f5c542]'
                                : isSkipped
                                  ? 'bg-slate-700 text-slate-300'
                                  : isDefeated
                                    ? 'bg-emerald-900/50 text-emerald-300'
                                    : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                        <div className="text-xs font-mono-num text-[#fe5f55] font-bold mt-0.5">
                          {t.scoreAtLeast}: {formatBalatroNumber(target)}
                        </div>
                        {idx === 2 && boss && (
                          <p className="text-xs text-amber-200 mt-1">
                            {lang === 'tr' ? boss.descriptionTr : boss.description}
                          </p>
                        )}
                        {tag && (
                          <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-300">
                            <SkipTagSprite tagId={tag.id} className="w-4 h-4 object-contain shrink-0" />
                            <span className="font-semibold text-amber-300">
                              {lang === 'tr' ? tag.nameTr : tag.name}:
                            </span>
                            <span className="truncate">{lang === 'tr' ? tag.descriptionTr : tag.description}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div className="text-xs font-mono-num text-slate-400 px-1 pt-1">
                {t.ante} {state.ante} · {t.seed}: <span className="text-white font-bold">{state.seed}</span>
              </div>
            </div>
          )}

          {tab === 'vouchers' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {state.vouchers.length === 0 ? (
                <p className="text-sm text-slate-400 col-span-2 py-8 text-center">
                  {lang === 'tr' ? 'Henüz kupon satın alınmadı.' : 'No vouchers redeemed yet.'}
                </p>
              ) : (
                state.vouchers.map((vid) => {
                  const v = VOUCHER_MAP[vid];
                  if (!v) return null;
                  return (
                    <div key={vid} className="bg-[#11161c] rounded-xl p-3 border border-amber-500/40 flex gap-3 items-center">
                      <div className="w-11 h-14 shrink-0 rounded-lg bg-[#161c24] border border-amber-400/50 p-0.5">
                        <VoucherSpriteImage def={v} className="w-full h-full object-contain" />
                      </div>
                      <div>
                        <div className="font-display font-bold text-sm text-amber-300">
                          {lang === 'tr' ? v.nameTr : v.name}
                        </div>
                        <div className="text-xs text-slate-300 mt-0.5">
                          {lang === 'tr' ? v.descriptionTr : v.description}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* 3. DECK INSPECTOR MODAL */
export const DeckInspectorModal: React.FC<{
  state: RunState;
  lang: 'en' | 'tr';
  highContrast: boolean;
  onClose: () => void;
}> = ({ state, lang, highContrast, onClose }) => {
  const t = UI_TEXT[lang];
  const drawIds = new Set(state.drawPile.map((c) => c.id));
  const suits: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];
  const ranks: Rank[] = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];

  return (
    <div className="safe-modal fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4">
      <div className="w-full max-w-3xl bg-[#1a222b] border-4 border-[#3a4654] rounded-2xl p-3.5 sm:p-5 balatro-shadow flex flex-col gap-3 sm:gap-4 max-h-[90dvh]">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-xl text-white">{t.deckPreview}</h2>
            <p className="text-xs text-slate-400 font-mono-num">
              {state.drawPile.length} / {state.fullDeck.length} {lang === 'tr' ? 'destede kaldı' : 'remaining in draw pile'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-slate-700 text-white font-display font-bold text-sm balatro-btn cursor-pointer"
          >
            {t.close}
          </button>
        </div>

        <div className="overflow-y-auto flex flex-col gap-2.5 pr-1">
          {suits.map((s) => {
            const suitCards = state.fullDeck.filter((c) => c.suit === s && c.enhancement !== 'stone');
            const color = getSuitColor(s, highContrast);
            return (
              <div key={s} className="bg-[#11161c] rounded-xl p-2.5 border border-slate-700 flex items-center gap-3 flex-wrap">
                <div className="w-8 flex justify-center" style={{ color }}>
                  <SuitIcon suit={s} className="w-6 h-6" />
                </div>
                <div className="flex flex-wrap gap-1.5 flex-1">
                  {ranks.map((r) => {
                    const matching = suitCards.filter((c) => c.rank === r);
                    if (matching.length === 0) return null;
                    return matching.map((c) => {
                      const inDraw = state.screen === 'PLAYING' ? drawIds.has(c.id) : true;
                      return (
                        <div
                          key={c.id}
                          className={`relative w-8 h-10 rounded-md border flex flex-col items-center justify-center text-xs font-display font-bold ${
                            inDraw ? 'bg-white border-slate-300' : 'bg-slate-800 border-slate-700 opacity-40'
                          }`}
                          style={{ color: inDraw ? color : '#94a3b8' }}
                          title={`${formatRank(c.rank)} ${c.suit}${c.enhancement !== 'none' ? ` · ${c.enhancement}` : ''}${c.edition !== 'base' ? ` · ${c.edition}` : ''}${c.seal !== 'none' ? ` · ${c.seal} seal` : ''}`}
                        >
                          <span>{formatRank(c.rank)}</span>
                          {c.enhancement !== 'none' && (
                            <span className="text-[7px] uppercase text-purple-600 leading-none">
                              {c.enhancement.slice(0, 3)}
                            </span>
                          )}
                          {c.seal !== 'none' && (
                            <span
                              className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full border border-white"
                              style={{
                                backgroundColor:
                                  c.seal === 'gold'
                                    ? '#eab308'
                                    : c.seal === 'red'
                                      ? '#ef4444'
                                      : c.seal === 'blue'
                                        ? '#0ea5e9'
                                        : '#9333ea',
                              }}
                            />
                          )}
                          {c.edition !== 'base' && (
                            <span className="absolute bottom-0.5 right-0.5 text-[7px] font-bold uppercase text-cyan-600 leading-none">
                              {c.edition[0]}
                            </span>
                          )}
                        </div>
                      );
                    });
                  })}
                </div>
              </div>
            );
          })}
          {state.fullDeck.some((c) => c.enhancement === 'stone') && (
            <div className="bg-[#11161c] rounded-xl p-2.5 border border-slate-700 text-xs text-slate-300">
              Stone Cards: {state.fullDeck.filter((c) => c.enhancement === 'stone').length}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* 4. COLLECTION MODAL */
export const CollectionModal: React.FC<{
  lang: 'en' | 'tr';
  progress: PlayerProgress;
  onClose: () => void;
}> = ({ lang, progress, onClose }) => {
  const t = UI_TEXT[lang];
  const [tab, setTab] = useState<
    'jokers' | 'decks' | 'stakes' | 'tarot' | 'planet' | 'spectral' | 'vouchers' | 'tags' | 'bosses'
  >('jokers');

  const discoveredTotal = getTotalDiscoveredCount(progress);
  const collectionTotal = getTotalCollectionCount();

  const renderLockedCard = (
    key: string,
    title: string,
    req?: { en: string; tr: string; progress?: (p: PlayerProgress) => { current: number; target: number } }
  ) => {
    const prog = req?.progress?.(progress);
    return (
      <div
        key={key}
        className="bg-[#0e1318] rounded-xl p-3 border border-slate-700/80 flex gap-3 items-center opacity-85"
      >
        <div className="w-14 h-20 rounded-lg shrink-0 border-2 border-slate-700 bg-[#1a222b] flex flex-col items-center justify-center text-slate-400">
          <span className="text-xl">🔒</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-display font-bold text-base text-slate-400 truncate">
            {t.locked}
          </div>
          <p className="text-sm text-amber-300/90 mt-0.5 leading-snug">
            {req ? (lang === 'tr' ? req.tr : req.en) : title}
          </p>
          {prog && (
            <div className="mt-1.5 flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#f5c542]"
                  style={{ width: `${Math.min(100, Math.round((prog.current / prog.target) * 100))}%` }}
                />
              </div>
              <span className="text-xs font-mono-num font-bold text-slate-300">
                {formatBalatroNumber(prog.current)}/{formatBalatroNumber(prog.target)}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderUndiscoveredCard = (key: string, subLabel?: string) => (
    <div
      key={key}
      className="bg-[#11161c] rounded-xl p-3 border border-slate-700/80 flex gap-3 items-center"
    >
      <div className="w-14 h-20 rounded-lg shrink-0 border-2 border-slate-600/80 bg-[#1b242e] flex items-center justify-center">
        <span className="font-display font-bold text-3xl text-slate-500">?</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-display font-bold text-base text-slate-300">{t.undiscovered}</div>
        {subLabel && <div className="text-xs text-slate-500 font-semibold">{subLabel}</div>}
        <p className="text-sm text-slate-400 mt-1 leading-snug">{t.undiscoveredHint}</p>
      </div>
    </div>
  );

  return (
    <div className="safe-modal fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4">
      <div className="w-full max-w-6xl bg-[#1a222b] border-4 border-[#3a4654] rounded-2xl p-3.5 sm:p-5 balatro-shadow flex flex-col gap-3 sm:gap-4 max-h-[92dvh]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap pb-1 sm:pb-0">
            {(
              [
                ['jokers', `${t.jokers} (${progress.discoveredJokers.length}/${JOKER_DEFS.length})`],
                ['decks', `${t.decks} (${progress.unlockedDecks.length}/${DECK_DEFS.length})`],
                ['stakes', `${t.stakes} (${progress.unlockedStakes.length}/${STAKE_DEFS.length})`],
                ['tarot', `Tarot (${progress.discoveredTarots.length}/${TAROT_DEFS.length})`],
                ['planet', `Planet (${progress.discoveredPlanets.length}/${PLANET_DEFS.length})`],
                ['spectral', `Spectral (${progress.discoveredSpectrals.length}/${SPECTRAL_DEFS.length})`],
                ['vouchers', `${t.vouchers} (${progress.discoveredVouchers.length}/${VOUCHER_DEFS.length})`],
                ['tags', `${lang === 'tr' ? 'Etiketler' : 'Tags'} (${progress.discoveredTags.length}/${SKIP_TAG_DEFS.length})`],
                ['bosses', `${t.blinds} (${progress.discoveredBosses.length}/${BOSS_BLIND_DEFS.length})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-xl font-display font-bold text-xs sm:text-sm balatro-btn cursor-pointer whitespace-nowrap shrink-0 ${
                  tab === k ? 'bg-[#009dff] text-white' : 'bg-[#28323e] text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
            <span className="text-xs sm:text-sm font-mono-num font-bold text-[#f5c542]">
              {t.discoveredCount}: {discoveredTotal}/{collectionTotal}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-[#fe5f55] text-white font-display font-bold text-xs sm:text-sm balatro-btn cursor-pointer"
            >
              {t.close}
            </button>
          </div>
        </div>

        <div className="overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pr-1">
          {tab === 'jokers' &&
            JOKER_DEFS.map((j) => {
              const unlocked = isJokerUnlocked(j.id, progress);
              if (!unlocked) {
                return renderLockedCard(j.id, lang === 'tr' ? j.nameTr : j.name, JOKER_UNLOCK_TASKS[j.id]);
              }
              const discovered = progress.discoveredJokers.includes(j.id);
              if (!discovered) {
                return renderUndiscoveredCard(j.id, j.rarity);
              }
              return (
                <div key={j.id} className="bg-[#11161c] rounded-xl p-3 border border-slate-700 flex gap-3 items-center">
                  <div className="w-15 h-20 rounded-lg overflow-hidden shrink-0 border border-slate-600 bg-[#161c24] p-0.5">
                    <JokerSpriteImage def={j} className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-base text-white truncate">
                        {lang === 'tr' ? j.nameTr : j.name}
                      </span>
                      <span className="text-xs font-mono-num text-amber-300 font-bold">${j.cost}</span>
                    </div>
                    <div className="text-xs text-slate-400 font-semibold">{j.rarity}</div>
                    <p className="text-sm text-slate-200 mt-1 leading-snug">
                      {lang === 'tr' ? j.descriptionTr : j.description}
                    </p>
                  </div>
                </div>
              );
            })}

          {tab === 'decks' &&
            DECK_DEFS.map((d) => {
              const unlocked = isDeckUnlocked(d.id, progress);
              if (!unlocked) {
                return renderLockedCard(d.id, lang === 'tr' ? d.nameTr : d.name, DECK_UNLOCK_TASKS[d.id]);
              }
              return (
                <div key={d.id} className="bg-[#11161c] rounded-xl p-3 border border-slate-700 flex gap-3 items-center">
                  <div className="w-15 h-20 rounded-lg overflow-hidden shrink-0 border border-slate-600 bg-[#161c24] p-0.5">
                    <DeckSprite deckId={d.id} className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-base text-white">
                      {lang === 'tr' ? d.nameTr : d.name}
                    </div>
                    <p className="text-sm text-slate-200 mt-1 leading-snug">
                      {lang === 'tr' ? d.descriptionTr : d.description}
                    </p>
                  </div>
                </div>
              );
            })}

          {tab === 'stakes' &&
            STAKE_DEFS.map((s) => {
              const unlocked = isStakeUnlocked(s.id, progress);
              if (!unlocked) {
                return renderLockedCard(s.id, lang === 'tr' ? s.nameTr : s.name, STAKE_UNLOCK_TASKS[s.id]);
              }
              return (
                <div key={s.id} className="bg-[#11161c] rounded-xl p-3 border border-slate-700 flex gap-3 items-center">
                  <StakeChipSprite stakeId={s.id} className="w-12 h-12 object-contain shrink-0" />
                  <div className="min-w-0">
                    <div className="font-display font-bold text-base text-white">
                      {lang === 'tr' ? s.nameTr : s.name}
                    </div>
                    <p className="text-sm text-slate-200 mt-1 leading-snug">
                      {lang === 'tr' ? s.descriptionTr : s.description}
                    </p>
                  </div>
                </div>
              );
            })}

          {(tab === 'tarot' || tab === 'planet' || tab === 'spectral') &&
            (tab === 'tarot' ? TAROT_DEFS : tab === 'planet' ? PLANET_DEFS : SPECTRAL_DEFS).map((c) => {
              const discSet =
                tab === 'tarot'
                  ? progress.discoveredTarots
                  : tab === 'planet'
                    ? progress.discoveredPlanets
                    : progress.discoveredSpectrals;
              if (!discSet.includes(c.id)) {
                return renderUndiscoveredCard(c.id, c.kind.toUpperCase());
              }
              return (
                <div key={c.id} className="bg-[#11161c] rounded-xl p-3 border border-slate-700 flex gap-3 items-center">
                  <div className="w-15 h-20 rounded-lg overflow-hidden shrink-0 border border-white/30 bg-[#161c24]">
                    <ConsumableSpriteImage def={c} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-base text-white">
                      {lang === 'tr' ? c.nameTr : c.name}
                    </div>
                    <p className="text-sm text-slate-200 mt-1 leading-snug">
                      {lang === 'tr' ? c.descriptionTr : c.description}
                    </p>
                  </div>
                </div>
              );
            })}

          {tab === 'vouchers' &&
            VOUCHER_DEFS.map((v) => {
              const unlocked = isVoucherUnlocked(v.id, progress);
              if (!unlocked) {
                return renderLockedCard(v.id, lang === 'tr' ? v.nameTr : v.name, VOUCHER_UNLOCK_TASKS[v.id]);
              }
              if (!progress.discoveredVouchers.includes(v.id)) {
                return renderUndiscoveredCard(v.id, t.vouchers);
              }
              return (
                <div key={v.id} className="bg-[#11161c] rounded-xl p-3 border border-slate-700 flex gap-3 items-center">
                  <div className="w-15 h-20 rounded-lg overflow-hidden shrink-0 border border-amber-300/60 bg-[#161c24] p-0.5">
                    <VoucherSpriteImage def={v} className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-base text-amber-300">
                      {lang === 'tr' ? v.nameTr : v.name}
                    </div>
                    <p className="text-sm text-slate-200 mt-1 leading-snug">
                      {lang === 'tr' ? v.descriptionTr : v.description}
                    </p>
                  </div>
                </div>
              );
            })}

          {tab === 'tags' &&
            SKIP_TAG_DEFS.map((tg) => {
              if (!progress.discoveredTags.includes(tg.id)) {
                return renderUndiscoveredCard(tg.id);
              }
              return (
                <div key={tg.id} className="bg-[#11161c] rounded-xl p-3 border border-slate-700 flex gap-3 items-center">
                  <SkipTagSprite tagId={tg.id} className="w-12 h-12 object-contain shrink-0" />
                  <div className="min-w-0">
                    <div className="font-display font-bold text-base text-white">
                      {lang === 'tr' ? tg.nameTr : tg.name}
                    </div>
                    <p className="text-sm text-slate-200 mt-0.5 leading-snug">
                      {lang === 'tr' ? tg.descriptionTr : tg.description}
                    </p>
                  </div>
                </div>
              );
            })}

          {tab === 'bosses' &&
            BOSS_BLIND_DEFS.map((b) => {
              if (!progress.discoveredBosses.includes(b.id)) {
                return renderUndiscoveredCard(b.id);
              }
              return (
                <div key={b.id} className="bg-[#11161c] rounded-xl p-3 border border-slate-700 flex gap-3 items-center">
                  <BlindChipSprite
                    blindIndex={2}
                    bossBlindId={b.id}
                    className="w-12 h-12 object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-display font-bold text-base text-white">
                      {lang === 'tr' ? b.nameTr : b.name}
                    </div>
                    <p className="text-sm text-slate-200 mt-0.5 leading-snug">
                      {lang === 'tr' ? b.descriptionTr : b.description}
                    </p>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};

/* 5. OPTIONS MODAL */
export const OptionsModal: React.FC<{
  settings: GameSettings;
  onUpdate: (next: GameSettings) => void;
  onMainMenu?: () => void;
  onResetProgress?: () => void;
  cloudUser?: { email?: string | null; displayName?: string | null } | null;
  onSignInGoogle?: () => void;
  onSignOut?: () => void;
  cloudBusy?: boolean;
  onClose: () => void;
}> = ({
  settings,
  onUpdate,
  onMainMenu,
  onResetProgress,
  cloudUser,
  onSignInGoogle,
  onSignOut,
  cloudBusy = false,
  onClose,
}) => {
  const t = UI_TEXT[settings.language];
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="safe-modal fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4">
      <div className="w-full max-w-md bg-[#1a222b] border-4 border-[#3a4654] rounded-2xl p-4 sm:p-6 balatro-shadow flex flex-col gap-3 sm:gap-3.5 max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-2xl text-white">{t.options}</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-700 text-white font-display font-bold text-sm balatro-btn cursor-pointer"
          >
            {t.close}
          </button>
        </div>

        {/* Cloud Save */}
        {(onSignInGoogle || onSignOut) && (
          <div className="bg-[#11161c] p-3 rounded-xl border border-slate-700 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-display font-bold text-base text-white">{t.cloudSave}</div>
              <div className="text-xs text-slate-300 truncate">
                {cloudUser
                  ? `${t.cloudSynced}: ${cloudUser.displayName || cloudUser.email || 'Google'}`
                  : settings.language === 'tr'
                    ? 'İlerlemeyi bulutta yedekle'
                    : 'Back up unlocks & collection'}
              </div>
            </div>
            {cloudUser ? (
              onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  disabled={cloudBusy}
                  className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 font-display font-bold text-xs uppercase balatro-btn cursor-pointer shrink-0"
                >
                  {t.signOut}
                </button>
              )
            ) : (
              onSignInGoogle && (
                <button
                  type="button"
                  onClick={onSignInGoogle}
                  disabled={cloudBusy}
                  className="px-3 py-1.5 rounded-lg bg-[#009dff] text-white font-display font-bold text-xs uppercase balatro-btn cursor-pointer shrink-0"
                >
                  {t.signInGoogle}
                </button>
              )
            )}
          </div>
        )}

        <div className="flex justify-center empty:hidden">
          <PWAInstallButton lang={settings.language} compact />
        </div>

        {/* Language */}
        <div className="flex items-center justify-between bg-[#11161c] p-3 rounded-xl border border-slate-700">
          <span className="font-display font-bold text-base text-white">{t.language}</span>
          <div className="flex gap-1.5">
            {(['en', 'tr'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => onUpdate({ ...settings, language: l })}
                className={`px-3 py-1 rounded-lg font-display font-bold text-sm uppercase cursor-pointer ${
                  settings.language === l ? 'bg-[#009dff] text-white' : 'bg-slate-700 text-slate-300'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {/* Game Speed */}
        <div className="flex items-center justify-between bg-[#11161c] p-3 rounded-xl border border-slate-700">
          <span className="font-display font-bold text-base text-white">{t.gameSpeed}</span>
          <div className="flex gap-1.5">
            {([1, 2, 4] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onUpdate({ ...settings, gameSpeed: spd })}
                className={`px-3 py-1 rounded-lg font-mono-num font-bold text-sm cursor-pointer ${
                  settings.gameSpeed === spd ? 'bg-[#fe5f55] text-white' : 'bg-slate-700 text-slate-300'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        {/* Toggles */}
        {(
          [
            ['crtEnabled', t.crtShader],
            ['highContrastSuits', t.highContrast],
            ['soundEnabled', t.soundFx],
          ] as const
        ).map(([key, label]) => (
          <label
            key={key}
            className="flex items-center justify-between bg-[#11161c] p-3 rounded-xl border border-slate-700 cursor-pointer"
          >
            <span className="font-display font-bold text-base text-white">{label}</span>
            <input
              type="checkbox"
              checked={settings[key]}
              onChange={(e) => onUpdate({ ...settings, [key]: e.target.checked })}
              className="w-5 h-5 accent-[#009dff] cursor-pointer"
            />
          </label>
        ))}

        <label className="flex items-center justify-between bg-[#11161c] p-3 rounded-xl border border-slate-700 cursor-pointer">
          <span className="font-display font-bold text-base text-white">{t.music}</span>
          <input
            type="checkbox"
            checked={settings.musicEnabled ?? true}
            onChange={(e) => onUpdate({ ...settings, musicEnabled: e.target.checked })}
            className="w-5 h-5 accent-[#009dff] cursor-pointer"
          />
        </label>

        {/* Volume */}
        <div className="bg-[#11161c] p-3 rounded-xl border border-slate-700 flex items-center justify-between gap-4">
          <span className="font-display font-bold text-base text-white">{t.volume}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={(e) => onUpdate({ ...settings, volume: Number(e.target.value) })}
            className="w-40 accent-[#f5c542]"
          />
        </div>

        {onResetProgress && (
          <div className="flex items-center gap-2">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full py-2.5 rounded-xl bg-[#28323e] hover:bg-[#344150] text-slate-200 font-display font-bold text-sm uppercase balatro-btn cursor-pointer"
              >
                {t.resetProgress}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-sm uppercase balatro-btn cursor-pointer"
                >
                  {settings.language === 'tr' ? 'Onayla' : 'Confirm'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-700 text-slate-200 font-display font-bold text-sm uppercase balatro-btn cursor-pointer"
                >
                  {settings.language === 'tr' ? 'İptal' : 'Cancel'}
                </button>
              </>
            )}
          </div>
        )}

        {onMainMenu && (
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-base uppercase balatro-btn cursor-pointer"
          >
            {t.mainMenu}
          </button>
        )}
      </div>
    </div>
  );
};

/* 6. GAME OVER / VICTORY MODAL (Authentic Balatro 2-Column Layout inside Center Workspace) */
const JIMBO_LOSS_QUIPS_EN = [
  "Maybe Go Fish is more our speed...",
  'We folded like a cheap suit!',
  'Time for us to cash in our chips...',
  "Looks like the joke's on us!",
  'What a flop!',
];

const JIMBO_LOSS_QUIPS_TR = [
  'Belki Pişti bizim için daha uygundur...',
  'Ucuz bir takım gibi pas geçtik!',
  'Fişlerimizi bozdurma vakti geldi...',
  'Görünüşe göre şaka bize patladı!',
  'Ne talihsiz bir eldi!',
];

const JIMBO_WIN_QUIPS_EN = [
  "You're a Winner!",
  'You really know how to play your cards right!',
  'Ace job!',
];

const JIMBO_WIN_QUIPS_TR = [
  'Kazanan sensin!',
  'Kartlarını gerçekten çok iyi oynadın!',
  'As gibi iş çıkardın!',
];

export const EndScreenModal: React.FC<{
  state: RunState;
  lang: 'en' | 'tr';
  isVictory: boolean;
  onContinueEndless?: () => void;
  onNewRun: () => void;
  onMainMenu: () => void;
}> = ({ state, lang, isVictory, onContinueEndless, onNewRun, onMainMenu }) => {
  const t = UI_TEXT[lang];
  const [peeking, setPeeking] = useState(false);
  const [copiedSeed, setCopiedSeed] = useState(false);

  const seedHash = state.seed.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), state.round * 13);
  const quipPool = isVictory
    ? lang === 'tr'
      ? JIMBO_WIN_QUIPS_TR
      : JIMBO_WIN_QUIPS_EN
    : lang === 'tr'
      ? JIMBO_LOSS_QUIPS_TR
      : JIMBO_LOSS_QUIPS_EN;
  const quip = quipPool[Math.abs(seedHash) % quipPool.length];

  const boss = state.blindIndex === 2 ? BOSS_BLIND_MAP[state.bossBlindId] : null;
  const blindName =
    state.blindIndex === 0
      ? t.smallBlind
      : state.blindIndex === 1
        ? t.bigBlind
        : boss
          ? lang === 'tr'
            ? boss.nameTr
            : boss.name
          : t.bossBlind;

  const deckDef = DECK_DEFS.find((d) => d.id === state.deckId) ?? DECK_DEFS[0];
  const stakeDef = STAKE_DEFS.find((s) => s.id === state.stakeId) ?? STAKE_DEFS[0];
  const jimboDef = JOKER_MAP['joker'] ?? JOKER_DEFS[0];

  const mostPlayedCount = state.handLevels[state.mostPlayedHand]?.timesPlayed ?? 0;
  const mostPlayedLabel =
    lang === 'tr' ? POKER_HAND_NAMES_TR[state.mostPlayedHand] ?? state.mostPlayedHand : state.mostPlayedHand;
  const bestHandLabel = state.stats.bestHandName && state.stats.bestHandName !== '-' ? state.stats.bestHandName : '—';
  const cardsPlayedCount = state.stats.cardsPlayed ?? state.stats.handsPlayed;
  const cardsPurchasedCount = state.stats.cardsPurchased ?? state.stats.jokersBought;

  const handleCopySeed = () => {
    try {
      void navigator.clipboard?.writeText(state.seed);
      setCopiedSeed(true);
      window.setTimeout(() => setCopiedSeed(false), 1600);
    } catch {
      // ignore clipboard restriction
    }
  };

  if (peeking) {
    return (
      <div className="absolute inset-x-0 top-2 z-30 flex justify-center px-3 pointer-events-none">
        <div className="pointer-events-auto balatro-panel rounded-2xl px-3.5 py-2 flex items-center gap-3">
          <span
            className={`font-display font-extrabold text-base sm:text-lg tracking-wider uppercase balatro-text-shadow ${
              isVictory ? 'text-[#f5c542]' : 'text-[#fe5f55]'
            }`}
          >
            {isVictory ? t.victory : t.gameOver}
          </span>
          <button
            type="button"
            onClick={() => setPeeking(false)}
            className="px-3 py-1.5 rounded-xl bg-[#009dff] text-white font-display font-bold text-xs sm:text-sm uppercase balatro-btn shadow-[0_3px_0_#005b99] cursor-pointer"
          >
            {t.showResults}
          </button>
          <button
            type="button"
            onClick={onNewRun}
            className="px-3 py-1.5 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-xs sm:text-sm uppercase balatro-btn shadow-[0_3px_0_#991b1b] cursor-pointer"
          >
            {t.newRunBtn}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-2 sm:p-3 pointer-events-none">
      <div
        className={`end-screen-panel pointer-events-auto w-full max-w-[660px] balatro-panel rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 max-h-full overflow-y-auto animate-panel-slide-up ${
          isVictory ? '!border-[#f5c542]' : '!border-[#fe5f55]'
        }`}
      >
        {/* Top Banner: Authentic Balatro GAME OVER / YOU WIN! Header */}
        <div className="relative flex items-center justify-center">
          <div
            className={`w-full rounded-xl py-2 px-20 sm:px-24 text-center border-2 ${
              isVictory
                ? 'bg-gradient-to-r from-[#d97706] via-[#f5c542] to-[#d97706] border-[#fef08a] shadow-[0_4px_0_#92400e]'
                : 'bg-[#fe5f55] border-[#fca5a5]/70 shadow-[0_4px_0_#991b1b]'
            }`}
          >
            <h2 className="font-display font-extrabold text-xl sm:text-3xl md:text-4xl tracking-wider text-white uppercase balatro-text-shadow leading-none truncate">
              {isVictory ? t.victory : t.gameOver}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setPeeking(true)}
            className="absolute right-1.5 sm:right-2 px-2 sm:px-2.5 py-1 rounded-lg bg-[#1b2229]/95 hover:bg-[#33404d] border border-slate-500/80 text-slate-100 font-display font-bold text-[10px] sm:text-xs uppercase balatro-btn cursor-pointer"
          >
            {t.viewBoard}
          </button>
        </div>

        {/* 2-Column Original Balatro Body: Left Jimbo + Buttons, Right Stat Rows */}
        <div className="grid grid-cols-1 md:grid-cols-[196px_1fr] gap-3 sm:gap-3.5 items-stretch">
          {/* LEFT COLUMN: Speech Bubble + Jimbo + Action Buttons */}
          <div className="flex flex-col items-center justify-between gap-2.5">
            <div className="w-full flex flex-row md:flex-col items-center gap-2.5">
              {/* Comic Speech Bubble */}
              <div className="relative flex-1 md:w-full bg-[#f8fafc] text-[#111827] rounded-xl px-3 py-2 border-2 border-[#cbd5e1] shadow-[0_3px_0_rgba(0,0,0,0.45)] text-center">
                <p className="font-display font-bold text-xs sm:text-sm leading-snug text-[#1e293b]">
                  “{quip}”
                </p>
                <span
                  className="hidden md:block absolute -bottom-2 left-1/2 -translate-x-1/2 w-3 h-3 bg-[#f8fafc] border-r-2 border-b-2 border-[#cbd5e1] rotate-45"
                  aria-hidden="true"
                />
              </div>

              {/* Jimbo Joker Card */}
              <div className="w-16 sm:w-20 md:w-24 aspect-[71/95] shrink-0 rounded-lg border-2 border-white bg-[#f8fafc] p-0.5 shadow-[0_6px_0_rgba(0,0,0,0.55)] overflow-hidden animate-card-idle">
                <JokerSpriteImage def={jimboDef} className="w-full h-full object-contain" />
              </div>
            </div>

            {/* Stacked Action Buttons */}
            <div className="w-full grid grid-cols-2 md:flex md:flex-col gap-2 mt-auto">
              {isVictory && onContinueEndless && (
                <button
                  type="button"
                  onClick={onContinueEndless}
                  className="col-span-2 w-full py-2.5 rounded-xl bg-[#a855f7] text-white font-display font-bold text-sm sm:text-base uppercase balatro-btn shadow-[0_4px_0_#6b21a8] cursor-pointer"
                >
                  {t.endlessMode}
                </button>
              )}
              <button
                type="button"
                onClick={onNewRun}
                className="w-full py-2.5 rounded-xl bg-[#009dff] text-white font-display font-bold text-sm sm:text-base uppercase balatro-btn shadow-[0_4px_0_#005b99] cursor-pointer"
              >
                {t.newRunBtn}
              </button>
              <button
                type="button"
                onClick={onMainMenu}
                className="w-full py-2.5 md:py-2 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-sm uppercase balatro-btn shadow-[0_4px_0_#991b1b] cursor-pointer"
              >
                {t.mainMenu}
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN: Authentic Balatro Horizontal Stat Rows */}
          <div className="flex flex-col gap-1.5 justify-between text-xs sm:text-sm">
            {/* Best Hand */}
            <div className="balatro-well rounded-xl px-3 py-1.5 flex items-center justify-between gap-2">
              <span className="text-slate-300 font-display font-bold">{t.bestHand}</span>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs text-slate-400 truncate max-w-[100px]">{bestHandLabel}</span>
                <span className="px-2 py-0.5 rounded-md bg-[#009dff]/25 border border-[#009dff]/60 font-mono-num font-extrabold text-[#38bdf8]">
                  {formatBalatroNumber(state.stats.bestHandScore)}
                </span>
              </div>
            </div>

            {/* Most Played Hand */}
            <div className="balatro-well rounded-xl px-3 py-1.5 flex items-center justify-between gap-2">
              <span className="text-slate-300 font-display font-bold">{t.mostPlayedHand}</span>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-display font-bold text-amber-300 truncate">{mostPlayedLabel}</span>
                <span className="px-1.5 py-0.5 rounded-md bg-[#2c353d] font-mono-num font-bold text-xs text-slate-200">
                  ({mostPlayedCount})
                </span>
              </div>
            </div>

            {/* Cards Played & Cards Discarded */}
            <div className="grid grid-cols-2 gap-1.5">
              <div className="balatro-well rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-1">
                <span className="text-slate-400 truncate">{t.cardsPlayed}</span>
                <span className="font-mono-num font-bold text-white">{cardsPlayedCount}</span>
              </div>
              <div className="balatro-well rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-1">
                <span className="text-slate-400 truncate">{t.cardsDiscarded}</span>
                <span className="font-mono-num font-bold text-white">{state.stats.cardsDiscarded}</span>
              </div>
            </div>

            {/* Cards Purchased & Times Reroll */}
            <div className="grid grid-cols-2 gap-1.5">
              <div className="balatro-well rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-1">
                <span className="text-slate-400 truncate">{t.cardsPurchased}</span>
                <span className="font-mono-num font-bold text-white">{cardsPurchasedCount}</span>
              </div>
              <div className="balatro-well rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-1">
                <span className="text-slate-400 truncate">{t.timesReroll}</span>
                <span className="font-mono-num font-bold text-white">{state.stats.rerollsUsed}</span>
              </div>
            </div>

            {/* Ante & Round */}
            <div className="grid grid-cols-2 gap-1.5">
              <div className="balatro-well rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-1">
                <span className="text-slate-400">{t.ante}</span>
                <span className="font-mono-num font-bold text-amber-300">{state.ante}</span>
              </div>
              <div className="balatro-well rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-1">
                <span className="text-slate-400">{t.round}</span>
                <span className="font-mono-num font-bold text-amber-300">{state.round}</span>
              </div>
            </div>

            {/* Defeated By (Loss) OR Deck & Stake (Victory) */}
            {!isVictory ? (
              <div className="balatro-well rounded-xl px-3 py-1.5 flex items-center justify-between gap-2">
                <span className="font-display font-bold text-rose-300 shrink-0">{t.defeatedBy}</span>
                <div className="flex items-center gap-2 min-w-0">
                  <BlindChipSprite
                    blindIndex={state.blindIndex}
                    bossBlindId={state.bossBlindId}
                    className="w-7 h-7 object-contain shrink-0 drop-shadow-[0_2px_3px_rgba(0,0,0,0.75)]"
                  />
                  <div className="text-right min-w-0">
                    <div className="font-display font-bold text-sm text-white leading-tight truncate">
                      {blindName}
                    </div>
                    <div className="font-mono-num text-[11px] text-rose-300 leading-tight">
                      {formatBalatroNumber(state.roundScore)} / {formatBalatroNumber(state.targetScore)}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="balatro-well rounded-xl px-3 py-1.5 flex items-center justify-between gap-2">
                <span className="font-display font-bold text-[#f5c542] shrink-0">{t.ante8Cleared}</span>
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-6 h-8 shrink-0 rounded overflow-hidden shadow">
                    <DeckSprite deckId={state.deckId} className="w-full h-full object-contain" />
                  </div>
                  <StakeChipSprite stakeId={state.stakeId} className="w-6 h-6 object-contain shrink-0" />
                  <span className="font-display font-bold text-xs sm:text-sm text-white truncate">
                    {lang === 'tr' ? deckDef.nameTr : deckDef.name} · {lang === 'tr' ? stakeDef.nameTr : stakeDef.name}
                  </span>
                </div>
              </div>
            )}

            {/* Seed + Copy */}
            <div className="balatro-well rounded-xl px-3 py-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-slate-400 font-display font-bold">{t.seed}</span>
                <span className="font-mono-num font-bold text-white tracking-wider truncate">
                  {state.seed}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopySeed}
                className="px-2.5 py-0.5 rounded-lg bg-[#2c353d] hover:bg-[#3a4654] border border-slate-500/60 text-xs font-display font-bold text-amber-300 uppercase cursor-pointer shrink-0"
              >
                {copiedSeed ? t.copied : t.copySeed}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

