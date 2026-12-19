import React, { useEffect, useRef, useState } from 'react';
import { BOSS_BLIND_MAP } from '../data/vouchers_blinds_decks';
import { POKER_HAND_NAMES_TR, UI_TEXT } from '../engine/i18n';
import { PokerHandType, RunState } from '../types/game';
import { audio } from '../utils/audio';
import { formatBalatroNumber } from '../utils/format';
import { BlindChipSprite } from './WikiSprite';

interface LeftSidebarProps {
  state: RunState;
  lang: 'en' | 'tr';
  previewHand: PokerHandType | null;
  previewLevel: number;
  previewHidden?: boolean;
  disallowedReason?: string | null;
  displayChips: number;
  displayMult: number;
  isScoring: boolean;
  scoreSlam: number | null;
  handLevelUpNotice?: { handName: string; level: number } | null;
  gameSpeed: 1 | 2 | 4;
  onCycleSpeed?: () => void;
  onOpenRunInfo: () => void;
  onOpenOptions: () => void;
}

export const PokerChipGlyph: React.FC<{ className?: string; variant?: 'white' | 'red' | 'blue' }> = ({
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
  previewHidden = false,
  disallowedReason = null,
  displayChips,
  displayMult,
  isScoring,
  scoreSlam,
  handLevelUpNotice = null,
  gameSpeed,
  onOpenRunInfo,
  onOpenOptions,
}) => {
  const t = UI_TEXT[lang];
  const isBoss = state.blindIndex === 2;
  const boss = isBoss ? BOSS_BLIND_MAP[state.bossBlindId] : null;

  const [animatedRoundScore, setAnimatedRoundScore] = useState(state.roundScore);
  const [isScoreCounting, setIsScoreCounting] = useState(false);
  const displayedScoreRef = useRef(state.roundScore);

  useEffect(() => {
    const target = state.roundScore;
    const start = displayedScoreRef.current;
    if (start === target) return;
    if (target === 0 || target < start) {
      displayedScoreRef.current = target;
      setAnimatedRoundScore(target);
      setIsScoreCounting(false);
      return;
    }

    const duration = Math.max(220, Math.round(520 / gameSpeed));
    const startTime = performance.now();
    let rafId = 0;
    let lastTickStep = -1;
    setIsScoreCounting(true);

    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(start + (target - start) * eased);
      displayedScoreRef.current = val;
      setAnimatedRoundScore(val);

      const tickBucket = Math.floor(p * 6);
      if (tickBucket > lastTickStep && p < 0.98) {
        lastTickStep = tickBucket;
        audio.scoreTick(tickBucket);
      }

      if (p < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setIsScoreCounting(false);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [state.roundScore, gameSpeed]);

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
      ? '#3553b8'
      : state.blindIndex === 1
        ? '#b87b16'
        : boss?.color ?? '#b91c1c';

  const blindBodyBg =
    state.blindIndex === 0
      ? '#20315f'
      : state.blindIndex === 1
        ? '#634d17'
        : '#3a1a20';

  const sidebarAccentBorder =
    state.screen === 'SHOP'
      ? '#fe5f55'
      : state.screen === 'BLIND_SELECT'
        ? '#4e5e6e'
        : blindColor;

  const hidePreview = Boolean(previewHidden && !isScoring && previewHand !== null);
  const handDisplayName = hidePreview
    ? '???'
    : previewHand
      ? lang === 'tr'
        ? POKER_HAND_NAMES_TR[previewHand]
        : previewHand
      : '\u00A0';

  const potentialScore = disallowedReason && !isScoring ? 0 : Math.floor(displayChips * displayMult);
  const isHighFire = !hidePreview && !disallowedReason && potentialScore >= state.targetScore && (previewHand !== null || isScoring);
  const isMegaFire = !hidePreview && !disallowedReason && potentialScore >= state.targetScore * 2 && (previewHand !== null || isScoring);

  const roundScoreWords = t.roundScore.split(' ');

  return (
    <>
      {/* COMPACT MOBILE HUD HEADER (< 1024px) */}
      <header
        className="mobile-top-hud safe-mobile-header lg:hidden w-full shrink-0 bg-[#36414a] border-b-[3px] px-2 sm:px-3 py-1.5 sm:py-2 flex flex-col gap-1.5 z-20 shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
        style={{ borderBottomColor: sidebarAccentBorder }}
      >
        {/* Row 1: Screen/Blind Target + Round Score + Run Info / Options */}
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
          {state.screen === 'SHOP' ? (
            <div className="px-2.5 py-1 rounded-lg bg-[#161c22] border-2 border-[#fe5f55]/85 font-display font-bold text-sm sm:text-base text-[#fe5f55] uppercase tracking-wide shrink-0 leading-tight">
              {t.shop}
            </div>
          ) : state.screen === 'BLIND_SELECT' ? (
            <div className="px-2.5 py-1 rounded-lg bg-[#1c242c] border-2 border-[#3f4d5b] font-display font-bold text-xs sm:text-sm text-[#f5c542] shrink-0 leading-tight">
              {t.ante} {state.ante}/8
            </div>
          ) : (
            <div
              className="flex items-center gap-1.5 px-2 py-1 rounded-lg border-2 shrink-0 min-w-0"
              style={{ backgroundColor: blindBodyBg, borderColor: blindColor }}
            >
              <BlindChipSprite
                blindIndex={state.blindIndex}
                bossBlindId={state.bossBlindId}
                className="w-6 h-6 sm:w-7 sm:h-7 object-contain shrink-0"
              />
              <span className="hidden sm:inline font-display font-bold text-sm text-white truncate max-w-[110px] balatro-text-shadow">
                {blindTitle}
              </span>
              <div className="flex items-center gap-1 bg-[#1e262c] rounded px-1.5 py-0.5">
                <PokerChipGlyph className="w-4 h-4" variant="red" />
                <span className="font-mono-num font-extrabold text-sm sm:text-base text-[#fe5f55] balatro-text-shadow leading-none">
                  {formatBalatroNumber(state.targetScore)}
                </span>
              </div>
            </div>
          )}

          {/* Round Score */}
          <div
            className={`flex-1 min-w-0 bg-[#161c21] border-2 border-[#222a32] rounded-lg px-2 py-1 flex items-center justify-center gap-1.5 shadow-inner ${
              isScoreCounting ? 'ring-2 ring-[#f5c542]/80' : ''
            }`}
          >
            <PokerChipGlyph className="w-4 h-4 sm:w-5 sm:h-5" variant="white" />
            <span
              className={`font-mono-num font-extrabold text-base sm:text-lg balatro-text-shadow truncate leading-none ${
                isScoreCounting
                  ? 'text-[#fef08a]'
                  : state.screen === 'PLAYING' && animatedRoundScore >= state.targetScore
                    ? 'text-[#4ade80]'
                    : 'text-white'
              }`}
            >
              {formatBalatroNumber(animatedRoundScore)}
            </span>
          </div>

          {/* Info & Options */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenRunInfo}
              className="px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-lg bg-[#fe5f55] text-white font-display font-bold text-xs sm:text-sm balatro-btn shadow-[0_3px_0_#a32821] cursor-pointer leading-none balatro-text-shadow"
            >
              {lang === 'tr' ? 'Bilgi' : 'Info'}
            </button>
            <button
              type="button"
              onClick={onOpenOptions}
              className="px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-lg bg-[#f59e0b] text-white font-display font-bold text-xs sm:text-sm balatro-btn shadow-[0_3px_0_#a86505] cursor-pointer leading-none balatro-text-shadow"
            >
              {t.options}
            </button>
          </div>
        </div>

        {/* Boss Blind Banner on Mobile Playing Screen */}
        {boss && state.screen === 'PLAYING' && (
          <div
            className={`px-2 py-0.5 rounded bg-black/35 text-[11px] sm:text-xs font-medium text-center leading-tight truncate ${
              state.bossDisabledThisRound || state.jokers.some((j) => !j.debuffed && j.defId === 'chicot')
                ? 'line-through text-slate-300/70'
                : 'text-amber-100'
            }`}
          >
            <span className="font-display font-bold text-white mr-1">
              {lang === 'tr' ? boss.nameTr : boss.name}:
            </span>
            {lang === 'tr' ? boss.descriptionTr : boss.description}
          </div>
        )}

        {/* Row 2: Hand Preview (Chips x Mult) + Hands / Discards / $ / Ante */}
        <div className="flex items-stretch gap-1.5 sm:gap-2 min-w-0">
          <div className="relative flex-1 min-w-0 bg-[#222a32] border border-[#161c21] rounded-lg px-2 py-1 flex flex-col justify-center">
            <div className="flex items-baseline justify-center gap-1 min-h-[16px] mb-1 px-0.5">
              {scoreSlam !== null ? (
                <span className="font-mono-num font-extrabold text-sm sm:text-base text-[#f5c542] balatro-text-shadow truncate leading-none">
                  {formatBalatroNumber(scoreSlam)}
                </span>
              ) : handLevelUpNotice ? (
                <span className="font-display font-bold text-xs sm:text-sm text-[#7dd3fc] balatro-text-shadow truncate leading-none">
                  {handLevelUpNotice.handName} lvl.{handLevelUpNotice.level}
                </span>
              ) : disallowedReason && !isScoring ? (
                <span className="font-display font-bold text-[11px] sm:text-xs text-[#fca5a5] truncate leading-none">
                  {disallowedReason}
                </span>
              ) : (
                <>
                  <span className="font-display font-bold text-xs sm:text-sm text-white balatro-text-shadow truncate leading-none">
                    {handDisplayName}
                  </span>
                  {previewHand && !hidePreview && (
                    <span className="font-mono-num text-[11px] font-bold text-[#a5b4fc] shrink-0 leading-none">
                      lvl.{previewLevel}
                    </span>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-1">
              <div className="relative flex-1 min-w-0">
                {isHighFire && (
                  <div className="absolute -inset-x-0.5 -top-3 bottom-0 rounded-lg pointer-events-none balatro-flame-blue" />
                )}
                <div className="relative bg-[#009dff] rounded py-1 px-1.5 text-right font-mono-num font-extrabold text-sm sm:text-base text-white shadow-[0_3px_0_#005b99] balatro-text-shadow truncate leading-none">
                  {hidePreview ? '?' : formatBalatroNumber(displayChips)}
                </div>
              </div>
              <span className="font-display font-extrabold text-sm sm:text-base text-[#fe5f55] balatro-text-shadow leading-none shrink-0">
                X
              </span>
              <div className="relative flex-1 min-w-0">
                {isHighFire && (
                  <div className="absolute -inset-x-0.5 -top-3 bottom-0 rounded-lg pointer-events-none balatro-flame-red" />
                )}
                <div className="relative bg-[#fe5f55] rounded py-1 px-1.5 text-left font-mono-num font-extrabold text-sm sm:text-base text-white shadow-[0_3px_0_#a32821] balatro-text-shadow truncate leading-none">
                  {hidePreview ? '?' : formatBalatroNumber(displayMult)}
                </div>
              </div>
            </div>
          </div>

          <div className="shrink-0 grid grid-cols-4 gap-1 items-stretch">
            <div className="bg-[#222a32] border border-[#161c21] rounded-lg px-1 sm:px-1.5 py-1 flex flex-col items-center justify-center min-w-[38px] sm:min-w-[46px]">
              <span className="text-[9px] sm:text-[10px] font-display font-bold text-slate-200 leading-none whitespace-nowrap">
                {t.hands}
              </span>
              <span className="font-mono-num font-extrabold text-sm sm:text-base text-[#009dff] leading-tight mt-0.5">
                {state.handsLeft}
              </span>
            </div>
            <div className="bg-[#222a32] border border-[#161c21] rounded-lg px-1 sm:px-1.5 py-1 flex flex-col items-center justify-center min-w-[42px] sm:min-w-[48px]">
              <span className="text-[9px] sm:text-[10px] font-display font-bold text-slate-200 leading-none whitespace-nowrap">
                {t.discards}
              </span>
              <span className="font-mono-num font-extrabold text-sm sm:text-base text-[#fe5f55] leading-tight mt-0.5">
                {state.discardsLeft}
              </span>
            </div>
            <div className="bg-[#222a32] border border-[#161c21] rounded-lg px-1 sm:px-1.5 py-1 flex items-center justify-center min-w-[40px] sm:min-w-[54px]">
              <span className="font-mono-num font-extrabold text-sm sm:text-lg text-[#f5c542] balatro-text-shadow leading-none">
                ${state.money}
              </span>
            </div>
            <div className="bg-[#222a32] border border-[#161c21] rounded-lg px-1 sm:px-1.5 py-1 flex flex-col items-center justify-center min-w-[38px] sm:min-w-[48px]">
              <span className="font-mono-num font-extrabold text-[11px] sm:text-xs text-[#f59e0b] leading-none">
                A{state.ante}/8
              </span>
              <span className="font-mono-num font-bold text-[10px] sm:text-[11px] text-slate-200 leading-tight mt-0.5">
                R{state.round}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* AUTHENTIC DESKTOP SIDEBAR (>= 1024px) */}
      <aside
        className="desktop-aside safe-aside hidden lg:flex w-[318px] xl:w-[338px] shrink-0 h-full bg-[#36414a] border-r-[3px] p-3 flex-col gap-2.5 z-20 shadow-[6px_0_18px_rgba(0,0,0,0.45)]"
        style={{ borderRightColor: sidebarAccentBorder }}
      >
      {/* Blind / Shop / Blind Select Header Banner */}
      {state.screen === 'SHOP' ? (
        <div className="aside-shop-panel rounded-xl p-2.5 bg-[#161c22] border-[3px] border-[#fe5f55]/85 balatro-shadow text-center flex flex-col items-center">
          <div className="aside-shop-sign balatro-shop-sign w-[216px] h-[108px] xl:w-[244px] xl:h-[122px]" aria-label={t.shop} />
          <div className="aside-shop-sub text-sm font-display font-bold text-[#fe5f55] mt-1 tracking-wide">
            {lang === 'tr' ? 'Desteni güçlendir!' : 'Improve your run!'}
          </div>
        </div>
      ) : state.screen === 'BLIND_SELECT' ? (
        <div className="aside-blind-select-box rounded-xl py-4 px-3 bg-[#1c242c] border-[3px] border-[#3f4d5b] balatro-shadow text-center flex flex-col items-center gap-1">
          <div className="font-display font-bold text-2xl text-white balatro-text-shadow leading-tight">
            {lang === 'tr' ? 'Sonraki Körü Seç' : 'Choose your'}
          </div>
          <div className="font-display font-bold text-3xl text-[#f5c542] balatro-text-shadow leading-none">
            {lang === 'tr' ? `Ante ${state.ante}` : 'next Blind'}
          </div>
        </div>
      ) : state.screen === 'CASH_OUT' || state.screen === 'VICTORY' ? null : (
        <div className="flex flex-col gap-1.5">
          {/* Top Blind Title Pill */}
          <div
            className="aside-blind-title rounded-xl py-1.5 px-3 border-2 border-black/35 shadow-[0_3px_0_rgba(0,0,0,0.45)] text-center"
            style={{ backgroundColor: blindColor }}
          >
            <div className="font-display font-bold text-xl xl:text-[26px] text-white tracking-wide leading-tight balatro-text-shadow truncate">
              {blindTitle}
            </div>
          </div>

          {/* Darkened Blind Body */}
          <div
            className="aside-blind-body rounded-xl p-2.5 border-2 shadow-inner"
            style={{ backgroundColor: blindBodyBg, borderColor: blindColor }}
          >
            {boss && (
              <p
                className={`aside-blind-boss-desc mb-2 text-xs leading-tight font-medium px-2 py-1 rounded bg-black/35 text-center ${
                  state.bossDisabledThisRound || state.jokers.some((j) => !j.debuffed && j.defId === 'chicot')
                    ? 'line-through text-slate-300/70'
                    : 'text-amber-100'
                }`}
              >
                {lang === 'tr' ? boss.descriptionTr : boss.description}
              </p>
            )}

            <div className="flex items-center gap-2.5">
              <BlindChipSprite
                blindIndex={state.blindIndex}
                bossBlindId={state.bossBlindId}
                className="aside-blind-chip w-16 h-16 xl:w-[74px] xl:h-[74px] object-contain shrink-0 animate-card-idle drop-shadow-[0_4px_4px_rgba(0,0,0,0.7)]"
              />
              <div className="aside-blind-score flex-1 min-w-0 bg-[#1e262c] border border-black/40 rounded-xl py-2 px-2.5 flex flex-col items-center shadow-inner">
                <div className="text-xs xl:text-sm text-slate-100 font-display font-bold leading-none">
                  {t.scoreAtLeast}
                </div>
                <div className="flex items-center justify-center gap-1.5 mt-1.5">
                  <PokerChipGlyph className="w-6 h-6" variant="red" />
                  <span className="font-mono-num font-extrabold text-2xl xl:text-[28px] text-[#fe5f55] balatro-text-shadow leading-none">
                    {formatBalatroNumber(state.targetScore)}
                  </span>
                </div>
                <div className="text-xs xl:text-sm font-display font-bold text-slate-100 mt-1.5 leading-none">
                  {t.reward}:{' '}
                  <span className="font-mono-num text-[#f5c542] tracking-tight">
                    {state.blindIndex === 0 && state.stakeId !== 'white'
                      ? '$0'
                      : state.blindIndex === 0
                        ? '$$$'
                        : state.blindIndex === 1
                          ? '$$$$'
                          : '$$$$$'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Round Score */}
      <div
        className={`aside-score-box bg-[#222a32] border-2 border-[#161c21] rounded-xl px-2.5 py-2 flex items-center justify-between gap-2.5 transition-all ${
          state.screen === 'CASH_OUT' || state.screen === 'VICTORY' ? 'mt-auto' : ''
        } ${
          isScoreCounting ? 'ring-2 ring-[#f5c542]/80' : ''
        }`}
      >
        <div className="aside-score-label text-sm xl:text-base font-display font-bold text-white leading-[1.05] text-center px-1 shrink-0 balatro-text-shadow">
          {roundScoreWords.length > 1 ? (
            <>
              <div>{roundScoreWords[0]}</div>
              <div>{roundScoreWords.slice(1).join(' ')}</div>
            </>
          ) : (
            t.roundScore
          )}
        </div>
        <div
          className={`aside-score-inner flex-1 bg-[#161c21] rounded-lg px-2.5 py-1.5 flex items-center justify-center gap-2 min-w-0 shadow-inner transition-transform ${
            isScoreCounting ? 'scale-[1.03]' : ''
          }`}
        >
          <PokerChipGlyph className="w-6 h-6" variant="white" />
          <span
            className={`aside-score-num font-mono-num font-extrabold text-2xl xl:text-[28px] balatro-text-shadow truncate leading-none ${
              isScoreCounting
                ? 'text-[#fef08a]'
                : state.screen === 'PLAYING' && animatedRoundScore >= state.targetScore
                  ? 'text-[#4ade80]'
                  : 'text-white'
            }`}
          >
            {formatBalatroNumber(animatedRoundScore)}
          </span>
        </div>
      </div>

      {/* Chips x Mult Hand Evaluator with Score Flames */}
      <div className="aside-eval-box relative bg-[#222a32] border-2 border-[#161c21] rounded-xl p-2.5">
        <div className="aside-eval-header flex items-baseline justify-center gap-1.5 mb-2 min-h-[32px] relative z-10 px-0.5">
          {scoreSlam !== null ? (
            <div className="flex items-center gap-2 animate-count-bump">
              <span className="font-mono-num font-extrabold text-2xl xl:text-[28px] text-[#f5c542] balatro-text-shadow truncate leading-none">
                {formatBalatroNumber(scoreSlam)}
              </span>
            </div>
          ) : handLevelUpNotice ? (
            <div className="flex items-baseline gap-1.5 animate-count-bump">
              <span className="font-display font-bold text-xl xl:text-[24px] text-[#7dd3fc] balatro-text-shadow truncate leading-none">
                {handLevelUpNotice.handName}
              </span>
              <span className="font-mono-num text-sm font-bold text-[#a5b4fc] shrink-0 leading-none">
                lvl.{handLevelUpNotice.level}
              </span>
            </div>
          ) : (
            <>
              <span
                key={`hname_${handDisplayName}`}
                className={`font-display font-bold text-xl xl:text-[25px] balatro-text-shadow truncate leading-none ${
                  disallowedReason && !isScoring ? 'text-[#fe5f55]' : 'text-white'
                } ${previewHand ? 'animate-count-bump' : ''}`}
              >
                {handDisplayName}
              </span>
              {previewHand && !hidePreview && (
                <span className="font-mono-num text-sm xl:text-base font-bold text-[#a5b4fc] shrink-0 leading-none balatro-text-shadow">
                  lvl.{previewLevel}
                </span>
              )}
            </>
          )}
        </div>
        {disallowedReason && !isScoring && scoreSlam === null && (
          <div className="mb-1.5 -mt-1 text-center text-[11px] font-display font-bold text-[#fca5a5] bg-[#7f1d1d]/70 border border-[#fe5f55]/60 rounded px-2 py-0.5 leading-tight">
            {disallowedReason}
          </div>
        )}

        <div className="flex items-center gap-1.5 relative z-10">
          <div className="relative flex-1 min-w-0">
            {isHighFire && (
              <div
                className={`absolute -inset-x-1 -top-5 bottom-0 rounded-xl pointer-events-none balatro-flame-blue ${
                  isMegaFire ? '-top-8 scale-110' : ''
                }`}
              />
            )}
            <div
              key={displayChips > 0 ? `ch_${displayChips}` : 'ch_idle'}
              className={`aside-eval-num relative bg-[#009dff] rounded-lg py-2 xl:py-2.5 px-3 text-right font-mono-num font-extrabold text-2xl xl:text-[32px] text-white shadow-[0_5px_0_#005b99] balatro-text-shadow truncate leading-none ${
                isScoring || displayChips > 0 ? 'animate-count-bump' : ''
              }`}
            >
              {hidePreview ? '?' : formatBalatroNumber(displayChips)}
            </div>
          </div>

          <span className="aside-eval-x font-display font-extrabold text-2xl xl:text-3xl text-[#fe5f55] px-0.5 balatro-text-shadow leading-none">
            X
          </span>

          <div className="relative flex-1 min-w-0">
            {isHighFire && (
              <div
                className={`absolute -inset-x-1 -top-5 bottom-0 rounded-xl pointer-events-none balatro-flame-red ${
                  isMegaFire ? '-top-8 scale-110' : ''
                }`}
              />
            )}
            <div
              key={displayMult > 0 ? `mu_${displayMult}` : 'mu_idle'}
              className={`aside-eval-num relative bg-[#fe5f55] rounded-lg py-2 xl:py-2.5 px-3 text-left font-mono-num font-extrabold text-2xl xl:text-[32px] text-white shadow-[0_5px_0_#a32821] balatro-text-shadow truncate leading-none ${
                isScoring || displayMult > 0 ? 'animate-count-bump' : ''
              }`}
            >
              {hidePreview ? '?' : formatBalatroNumber(displayMult)}
            </div>
          </div>
        </div>

        {isScoring && !hidePreview && potentialScore > 0 && scoreSlam === null && (
          <div className="mt-2 text-center font-mono-num font-bold text-sm text-amber-300/95 balatro-text-shadow leading-none">
            = {formatBalatroNumber(potentialScore)}
          </div>
        )}
      </div>

      {/* Authentic Balatro Bottom 2-Column HUD Grid */}
      <div
        className={`aside-bottom-grid grid grid-cols-[96px_1fr] xl:grid-cols-[106px_1fr] gap-2.5 items-stretch ${
          state.screen === 'CASH_OUT' || state.screen === 'VICTORY' ? '' : 'mt-auto'
        }`}
      >
        {/* Left column: Run Info + Options (exact 2-button Balatro symmetry) */}
        <div className="aside-btn-col flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onOpenRunInfo}
            className="aside-btn flex-1 py-3 px-2 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-lg xl:text-xl tracking-wide balatro-btn shadow-[0_5px_0_#a32821] cursor-pointer leading-[1.08] flex flex-col items-center justify-center balatro-text-shadow"
          >
            {t.runInfo.includes(' ') ? (
              t.runInfo.split(' ').map((w, idx) => <span key={idx}>{w}</span>)
            ) : (
              <span>{t.runInfo}</span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenOptions}
            className="aside-btn flex-1 py-3 px-2 rounded-xl bg-[#f59e0b] text-white balatro-text-shadow font-display font-bold text-lg xl:text-xl tracking-wide balatro-btn shadow-[0_5px_0_#a86505] cursor-pointer leading-tight flex items-center justify-center"
          >
            {t.options}
          </button>
        </div>

        {/* Right column: Hands/Discards, Money, Ante/Round */}
        <div className="aside-stat-col flex flex-col gap-2">
          <div className="aside-stat-row grid grid-cols-2 gap-2">
            <div className="aside-stat-card bg-[#222a32] border-2 border-[#161c21] rounded-xl p-1.5 text-center flex flex-col justify-between">
              <div className="aside-stat-label text-xs xl:text-sm font-display font-bold text-white leading-tight balatro-text-shadow truncate">
                {t.hands}
              </div>
              <div className="aside-stat-val bg-[#161c21] rounded-lg py-1 mt-1 font-mono-num font-extrabold text-2xl xl:text-[28px] text-[#009dff] leading-none shadow-inner">
                {state.handsLeft}
              </div>
            </div>
            <div className="aside-stat-card bg-[#222a32] border-2 border-[#161c21] rounded-xl p-1.5 text-center flex flex-col justify-between">
              <div className="aside-stat-label text-xs xl:text-sm font-display font-bold text-white leading-tight balatro-text-shadow truncate">
                {t.discards}
              </div>
              <div className="aside-stat-val bg-[#161c21] rounded-lg py-1 mt-1 font-mono-num font-extrabold text-2xl xl:text-[28px] text-[#fe5f55] leading-none shadow-inner">
                {state.discardsLeft}
              </div>
            </div>
          </div>

          <div className="aside-stat-card bg-[#222a32] border-2 border-[#161c21] rounded-xl p-1.5 text-center">
            <div className="aside-money-val bg-[#161c21] rounded-lg py-1.5 px-2 font-mono-num font-extrabold text-3xl xl:text-[36px] text-[#f5c542] leading-none balatro-text-shadow shadow-inner">
              ${state.money}
            </div>
          </div>

          <div className="aside-stat-row grid grid-cols-2 gap-2">
            <div className="aside-stat-card bg-[#222a32] border-2 border-[#161c21] rounded-xl p-1.5 text-center flex flex-col justify-between">
              <div
                className="aside-stat-label text-xs xl:text-sm font-display font-bold text-white leading-tight balatro-text-shadow truncate"
                title={state.stakeId}
              >
                {t.ante}
              </div>
              <div className="aside-ante-val bg-[#161c21] rounded-lg py-1 mt-1 font-mono-num font-extrabold text-xl xl:text-2xl text-[#f59e0b] leading-none shadow-inner">
                {state.ante}
                <span className="text-sm text-white/95 ml-0.5">/8</span>
              </div>
            </div>
            <div className="aside-stat-card bg-[#222a32] border-2 border-[#161c21] rounded-xl p-1.5 text-center flex flex-col justify-between">
              <div className="aside-stat-label text-xs xl:text-sm font-display font-bold text-white leading-tight balatro-text-shadow truncate">
                {t.round}
              </div>
              <div className="aside-ante-val bg-[#161c21] rounded-lg py-1 mt-1 font-mono-num font-extrabold text-xl xl:text-2xl text-[#f59e0b] leading-none shadow-inner">
                {state.round}
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
    </>
  );
};
