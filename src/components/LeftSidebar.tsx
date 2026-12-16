import React, { useEffect, useRef, useState } from 'react';
import { BOSS_BLIND_MAP } from '../data/vouchers_blinds_decks';
import { POKER_HAND_NAMES_TR, UI_TEXT } from '../engine/i18n';
import { PokerHandType, RunState } from '../types/game';
import { formatBalatroNumber } from '../utils/format';
import { BlindChipSprite, StakeChipSprite } from './WikiSprite';

interface LeftSidebarProps {
  state: RunState;
  lang: 'en' | 'tr';
  previewHand: PokerHandType | null;
  previewLevel: number;
  displayChips: number;
  displayMult: number;
  isScoring: boolean;
  scoreSlam: number | null;
  gameSpeed: 1 | 2 | 4;
  onCycleSpeed: () => void;
  onOpenRunInfo: () => void;
  onOpenOptions: () => void;
}

const PokerChipGlyph: React.FC<{ className?: string; variant?: 'white' | 'red' | 'blue' }> = ({
  className = 'w-5 h-5 shrink-0',
  variant = 'white',
}) => {
  const col = variant === 'red' ? 1 : variant === 'blue' ? 3 : 0;
  return (
    <span
      className={`inline-block pixelated ${className}`}
      style={{
        backgroundImage: "url('/atlas/chips.png')",
        backgroundSize: '500% 200%',
        backgroundPosition: `${(col / 4) * 100}% 0%`,
      }}
      aria-hidden="true"
    />
  );
};

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  state,
  lang,
  previewHand,
  previewLevel,
  displayChips,
  displayMult,
  isScoring,
  scoreSlam,
  gameSpeed,
  onCycleSpeed,
  onOpenRunInfo,
  onOpenOptions,
}) => {
  const t = UI_TEXT[lang];
  const isBoss = state.blindIndex === 2;
  const boss = isBoss ? BOSS_BLIND_MAP[state.bossBlindId] : null;

  const [animatedRoundScore, setAnimatedRoundScore] = useState(state.roundScore);
  const displayedScoreRef = useRef(state.roundScore);

  useEffect(() => {
    const target = state.roundScore;
    const start = displayedScoreRef.current;
    if (start === target) return;
    if (target === 0 || target < start) {
      displayedScoreRef.current = target;
      setAnimatedRoundScore(target);
      return;
    }

    const duration = 380;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(start + (target - start) * eased);
      displayedScoreRef.current = val;
      setAnimatedRoundScore(val);
      if (p < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [state.roundScore]);

  const blindTitle =
    state.blindIndex === 0
      ? t.smallBlind
      : state.blindIndex === 1
        ? t.bigBlind
        : boss
          ? lang === 'tr'
            ? boss.nameTr
            : boss.name
          : t.bossBlind;

  const blindColor =
    state.blindIndex === 0
      ? '#1d4ed8'
      : state.blindIndex === 1
        ? '#d97706'
        : boss?.color ?? '#b91c1c';

  const handDisplayName = previewHand
    ? lang === 'tr'
      ? POKER_HAND_NAMES_TR[previewHand]
      : previewHand
    : '\u00A0';

  const potentialScore = Math.round(displayChips * displayMult);
  const isHighFire = potentialScore >= state.targetScore && (previewHand !== null || isScoring);
  const isMegaFire = potentialScore >= state.targetScore * 2 && (previewHand !== null || isScoring);

  return (
    <aside className="w-[276px] shrink-0 h-full balatro-panel !border-y-0 !border-l-0 p-3 flex flex-col gap-2.5 z-20">
      {/* Blind / Shop / Blind Select Header Banner */}
      {state.screen === 'SHOP' ? (
        <div className="rounded-xl p-2 bg-[#161c22] border-4 border-[#fe5f55]/85 balatro-shadow text-center flex flex-col items-center">
          <div className="balatro-shop-sign w-[190px] h-[95px]" aria-label={t.shop} />
          <div className="text-[11px] font-display font-bold text-[#fe5f55] mt-0.5 tracking-wide">
            {lang === 'tr' ? 'Desteni güçlendir!' : 'Improve your run!'}
          </div>
        </div>
      ) : state.screen === 'BLIND_SELECT' ? (
        <div className="rounded-xl py-3 px-2 bg-[#1c242c] border-4 border-[#3f4d5b] balatro-shadow text-center flex flex-col items-center gap-0.5">
          <div className="font-display font-bold text-xl text-white balatro-text-shadow leading-tight">
            {lang === 'tr' ? 'Sonraki Körü Seç' : 'Choose your'}
          </div>
          <div className="font-display font-bold text-2xl text-[#f5c542] balatro-text-shadow leading-none">
            {lang === 'tr' ? `Ante ${state.ante}` : 'next Blind'}
          </div>
        </div>
      ) : (
        <div
          className="rounded-xl p-2 border-2 border-white/20 balatro-shadow text-center"
          style={{ backgroundColor: blindColor }}
        >
          <div className="bg-black/25 rounded-lg py-1 px-2">
            <div className="font-display font-bold text-lg text-white tracking-wide leading-tight balatro-text-shadow truncate">
              {blindTitle}
            </div>
          </div>

          {boss && (
            <p
              className={`mt-1.5 text-[11px] leading-tight font-medium px-2 py-1 rounded bg-black/25 ${
                state.bossDisabledThisRound || state.jokers.some((j) => j.defId === 'chicot')
                  ? 'line-through text-slate-300/70'
                  : 'text-amber-100'
              }`}
            >
              {lang === 'tr' ? boss.descriptionTr : boss.description}
            </p>
          )}

          <div className="mt-2 bg-[#192027] rounded-xl py-2 px-2.5 flex items-center gap-2.5 shadow-inner">
            <BlindChipSprite
              blindIndex={state.blindIndex}
              bossBlindId={state.bossBlindId}
              className="w-13 h-13 object-contain shrink-0 animate-card-idle drop-shadow-[0_3px_5px_rgba(0,0,0,0.7)]"
            />
            <div className="flex-1 min-w-0 flex flex-col items-center">
              <div className="text-[11px] text-slate-200 font-display font-bold leading-none">
                {t.scoreAtLeast}
              </div>
              <div className="flex items-center justify-center gap-1.5 mt-1">
                <PokerChipGlyph className="w-5 h-5" variant="red" />
                <span className="font-mono-num font-extrabold text-2xl text-[#fe5f55] balatro-text-shadow leading-none">
                  {formatBalatroNumber(state.targetScore)}
                </span>
              </div>
              <div className="text-[11px] font-mono-num text-[#f5c542] mt-1 leading-none">
                {t.reward}:{' '}
                {state.blindIndex === 0 && state.stakeId === 'red'
                  ? '$0'
                  : state.blindIndex === 0
                    ? '$$$'
                    : state.blindIndex === 1
                      ? '$$$$'
                      : '$$$$$'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Round Score */}
      <div className="balatro-well rounded-xl px-2.5 py-2 flex items-center justify-between gap-2">
        <div className="text-[11px] font-display font-bold text-slate-200 leading-tight text-center px-1">
          {t.roundScore}
        </div>
        <div className="flex-1 bg-[#11161c] rounded-lg px-2.5 py-1.5 flex items-center justify-center gap-1.5 min-w-0 shadow-inner">
          <PokerChipGlyph className="w-4 h-4" variant="white" />
          <span className="font-mono-num font-extrabold text-xl text-white balatro-text-shadow truncate">
            {formatBalatroNumber(animatedRoundScore)}
          </span>
        </div>
      </div>

      {/* Chips x Mult Hand Evaluator with Score Flames */}
      <div className="relative balatro-well rounded-xl p-2.5">
        <div className="flex items-center justify-center gap-2 mb-2 min-h-[26px] relative z-10 px-0.5">
          {scoreSlam !== null ? (
            <span className="font-mono-num font-extrabold text-xl text-[#f5c542] balatro-text-shadow truncate animate-hud-pop">
              {formatBalatroNumber(scoreSlam)}
            </span>
          ) : (
            <>
              <span className="font-display font-bold text-base text-white balatro-text-shadow truncate">
                {handDisplayName}
              </span>
              {previewHand && (
                <span className="font-mono-num text-xs font-bold px-1.5 py-0.5 rounded bg-[#273340] text-[#7dd3fc] shrink-0">
                  lvl.{previewLevel}
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 relative z-10">
          <div className="relative flex-1 min-w-0">
            {isHighFire && (
              <div
                className={`absolute -inset-x-1 -top-4 bottom-0 rounded-xl pointer-events-none balatro-flame-blue ${
                  isMegaFire ? '-top-7 scale-110' : ''
                }`}
              />
            )}
            <div
              key={isScoring ? `ch_${displayChips}` : 'ch_idle'}
              className={`relative bg-[#009dff] rounded-lg py-1.5 px-2.5 text-right font-mono-num font-extrabold text-xl text-white shadow-[0_4px_0_#005b99] balatro-text-shadow truncate ${
                isScoring ? 'animate-hud-pop' : ''
              }`}
            >
              {formatBalatroNumber(displayChips)}
            </div>
          </div>

          <span className="font-display font-extrabold text-2xl text-[#fe5f55] px-0.5 balatro-text-shadow">×</span>

          <div className="relative flex-1 min-w-0">
            {isHighFire && (
              <div
                className={`absolute -inset-x-1 -top-4 bottom-0 rounded-xl pointer-events-none balatro-flame-red ${
                  isMegaFire ? '-top-7 scale-110' : ''
                }`}
              />
            )}
            <div
              key={isScoring ? `mu_${displayMult}` : 'mu_idle'}
              className={`relative bg-[#fe5f55] rounded-lg py-1.5 px-2.5 text-left font-mono-num font-extrabold text-xl text-white shadow-[0_4px_0_#a32821] balatro-text-shadow truncate ${
                isScoring ? 'animate-hud-pop' : ''
              }`}
            >
              {formatBalatroNumber(displayMult)}
            </div>
          </div>
        </div>
      </div>

      {/* Authentic Balatro Bottom 2-Column HUD Grid */}
      <div className="mt-auto grid grid-cols-[88px_1fr] gap-2 items-stretch">
        {/* Left column: Run Info + Options + Speed */}
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={onOpenRunInfo}
            className="flex-1 py-2 px-1.5 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-sm tracking-wide balatro-btn shadow-[0_4px_0_#9e2a23] cursor-pointer leading-tight"
          >
            {t.runInfo}
          </button>
          <button
            type="button"
            onClick={onOpenOptions}
            className="flex-1 py-2 px-1.5 rounded-xl bg-[#f59e0b] text-white balatro-text-shadow font-display font-bold text-sm tracking-wide balatro-btn shadow-[0_4px_0_#995c00] cursor-pointer leading-tight"
          >
            {t.options}
          </button>
          <button
            type="button"
            onClick={onCycleSpeed}
            className="py-1 px-1.5 rounded-lg bg-[#1b2229] hover:bg-[#27323d] border border-[#3f4d5b] text-amber-300 font-mono-num font-bold text-xs cursor-pointer leading-tight"
            title={t.gameSpeed}
          >
            {gameSpeed}x
          </button>
        </div>

        {/* Right column: Hands/Discards, Money, Ante/Round */}
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-1.5">
            <div className="balatro-well rounded-xl p-1 text-center flex flex-col justify-between">
              <div className="text-[10px] font-display font-bold text-slate-200">{t.hands}</div>
              <div className="bg-[#11161c] rounded-lg py-0.5 mt-0.5 font-mono-num font-extrabold text-xl text-[#009dff] leading-tight">
                {state.handsLeft}
              </div>
            </div>
            <div className="balatro-well rounded-xl p-1 text-center flex flex-col justify-between">
              <div className="text-[10px] font-display font-bold text-slate-200">{t.discards}</div>
              <div className="bg-[#11161c] rounded-lg py-0.5 mt-0.5 font-mono-num font-extrabold text-xl text-[#fe5f55] leading-tight">
                {state.discardsLeft}
              </div>
            </div>
          </div>

          <div className="balatro-well rounded-xl p-1 text-center">
            <div className="bg-[#11161c] rounded-lg py-1 px-2 font-mono-num font-extrabold text-2xl text-[#f5c542] leading-tight balatro-text-shadow">
              ${state.money}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <div className="balatro-well rounded-xl p-1 text-center flex flex-col justify-between">
              <div className="flex items-center justify-center gap-1">
                <StakeChipSprite stakeId={state.stakeId} className="w-3.5 h-3.5 object-contain" />
                <span className="text-[10px] font-display font-bold text-slate-200">{t.ante}</span>
              </div>
              <div className="bg-[#11161c] rounded-lg py-0.5 mt-0.5 font-mono-num font-extrabold text-base text-[#f59e0b] leading-tight">
                {state.ante}
                <span className="text-[11px] text-slate-300">/8</span>
              </div>
            </div>
            <div className="balatro-well rounded-xl p-1 text-center flex flex-col justify-between">
              <div className="text-[10px] font-display font-bold text-slate-200">{t.round}</div>
              <div className="bg-[#11161c] rounded-lg py-0.5 mt-0.5 font-mono-num font-extrabold text-base text-[#f59e0b] leading-tight">
                {state.round}
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
