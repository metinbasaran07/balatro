import React, { useState } from 'react';
import { PLANET_DEFS, SPECTRAL_DEFS, TAROT_DEFS } from '../data/consumables';
import { JOKER_DEFS } from '../data/jokers';
import {
  BOSS_BLIND_DEFS,
  BOSS_BLIND_MAP,
  DECK_DEFS,
  SKIP_TAG_DEFS,
  STAKE_DEFS,
  VOUCHER_DEFS,
  VOUCHER_MAP,
} from '../data/vouchers_blinds_decks';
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
import { formatBalatroNumber } from '../utils/format';

/* 1. NEW RUN MODAL */
export const NewRunModal: React.FC<{
  lang: 'en' | 'tr';
  onStart: (deckId: string, stakeId: string, seed: string) => void;
  onClose: () => void;
}> = ({ lang, onStart, onClose }) => {
  const t = UI_TEXT[lang];
  const [deckId, setDeckId] = useState('red');
  const [stakeId, setStakeId] = useState('white');
  const [seed, setSeed] = useState('');

  const selectedDeck = DECK_DEFS.find((d) => d.id === deckId)!;
  const selectedStake = STAKE_DEFS.find((s) => s.id === stakeId)!;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-[#1a222b] border-4 border-[#3a4654] rounded-2xl p-6 balatro-shadow flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-2xl text-white">{t.newRun}</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-200 font-display font-bold text-sm balatro-btn cursor-pointer"
          >
            {t.back}
          </button>
        </div>

        {/* Deck Selector */}
        <div>
          <h3 className="text-xs font-display font-bold uppercase tracking-wider text-slate-400 mb-2">
            {t.selectDeck} ({DECK_DEFS.length})
          </h3>
          <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
            {DECK_DEFS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDeckId(d.id)}
                className={`group relative h-24 rounded-xl border-2 p-1 flex flex-col items-center justify-center overflow-hidden bg-[#10151c] transition-transform cursor-pointer balatro-shadow ${
                  deckId === d.id ? 'border-[#f5c542] -translate-y-1 ring-2 ring-[#f5c542]' : 'border-white/25 opacity-80 hover:opacity-100'
                }`}
                title={lang === 'tr' ? d.nameTr : d.name}
              >
                <DeckSprite deckId={d.id} className="w-full h-full object-contain" />
                <span className="absolute bottom-0.5 inset-x-0.5 rounded bg-black/75 text-[9px] font-display font-bold text-white truncate px-1">
                  {lang === 'tr' ? d.nameTr.replace(' Destesi', '').replace(' Deste', '') : d.name.replace(' Deck', '')}
                </span>
              </button>
            ))}
          </div>
          <div className="mt-2.5 bg-[#10151c] rounded-xl p-3 border border-slate-700 flex items-center gap-4">
            <div className="w-12 h-16 shrink-0">
              <DeckSprite deckId={selectedDeck.id} className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="font-display font-bold text-base text-white">
                {lang === 'tr' ? selectedDeck.nameTr : selectedDeck.name}
              </div>
              <div className="text-sm text-slate-300">
                {lang === 'tr' ? selectedDeck.descriptionTr : selectedDeck.description}
              </div>
            </div>
          </div>
        </div>

        {/* Stake Selector */}
        <div>
          <h3 className="text-xs font-display font-bold uppercase tracking-wider text-slate-400 mb-2">
            {t.selectStake}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {STAKE_DEFS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStakeId(s.id)}
                className={`rounded-xl border-2 p-2 flex items-center gap-2.5 bg-[#10151c] cursor-pointer transition-all ${
                  stakeId === s.id ? 'border-[#f5c542] ring-1 ring-[#f5c542]' : 'border-slate-700 hover:border-slate-500'
                }`}
              >
                <StakeChipSprite stakeId={s.id} className="w-7 h-7 object-contain shrink-0" />
                <span className="font-display font-bold text-xs text-white text-left">
                  {lang === 'tr' ? s.nameTr : s.name}
                </span>
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate-300 px-1">
            {lang === 'tr' ? selectedStake.descriptionTr : selectedStake.description}
          </p>
        </div>

        {/* Seed + Start */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2 border-t border-slate-700">
          <input
            type="text"
            value={seed}
            onChange={(e) => setSeed(e.target.value.toUpperCase())}
            placeholder={t.seedPlaceholder}
            maxLength={12}
            className="flex-1 bg-[#10151c] border-2 border-slate-600 rounded-xl px-4 py-2.5 font-mono-num text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#009dff]"
          />
          <button
            type="button"
            onClick={() => onStart(deckId, stakeId, seed)}
            className="px-8 py-3 rounded-xl bg-[#009dff] text-white font-display font-bold text-lg uppercase tracking-wide balatro-btn cursor-pointer"
          >
            {t.startRun}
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
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#1a222b] border-4 border-[#3a4654] rounded-2xl p-5 balatro-shadow flex flex-col gap-4 max-h-[88vh]">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {(['hands', 'blinds', 'vouchers'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`px-4 py-2 rounded-xl font-display font-bold text-sm balatro-btn cursor-pointer ${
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
            className="px-3 py-1.5 rounded-lg bg-slate-700 text-white font-display font-bold text-sm balatro-btn cursor-pointer"
          >
            {t.close}
          </button>
        </div>

        <div className="overflow-y-auto pr-1 flex-1">
          {tab === 'hands' && (
            <div className="flex flex-col gap-1.5">
              {POKER_HAND_ORDER.map((handName) => {
                const info = state.handLevels[handName];
                const stats = getHandStats(info);
                return (
                  <div
                    key={handName}
                    className="flex items-center justify-between bg-[#11161c] rounded-xl px-3.5 py-2 border border-slate-700/80"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num text-xs font-bold text-amber-300 w-10">
                        Lv.{info.level}
                      </span>
                      <span className="font-display font-bold text-sm text-white">
                        {lang === 'tr' ? POKER_HAND_NAMES_TR[handName] : handName}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#009dff] font-mono-num font-bold text-xs text-white min-w-[54px] text-right">
                        {stats.chips}
                      </span>
                      <span className="text-[#fe5f55] font-bold text-xs">×</span>
                      <span className="px-2 py-0.5 rounded bg-[#fe5f55] font-mono-num font-bold text-xs text-white min-w-[44px] text-left">
                        {stats.mult}
                      </span>
                      <span className="font-mono-num text-xs text-slate-400 w-10 text-right">
                        #{info.timesPlayed}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'blinds' && (
            <div className="flex flex-col gap-3">
              <div className="bg-[#11161c] rounded-xl p-4 border border-slate-700">
                <div className="text-xs uppercase text-slate-400 font-bold mb-1">
                  {t.ante} {state.ante} · {t.bossBlind}
                </div>
                {boss && (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="font-display font-bold text-lg text-white">
                        {lang === 'tr' ? boss.nameTr : boss.name}
                      </div>
                      <p className="text-sm text-amber-200 mt-0.5">
                        {lang === 'tr' ? boss.descriptionTr : boss.description}
                      </p>
                    </div>
                    <BlindChipSprite
                      blindIndex={2}
                      bossBlindId={boss.id}
                      className="w-14 h-14 object-contain shrink-0"
                    />
                  </div>
                )}
              </div>
              <div className="text-xs font-mono-num text-slate-400 px-1">
                {t.seed}: <span className="text-white font-bold">{state.seed}</span>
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
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-[#1a222b] border-4 border-[#3a4654] rounded-2xl p-5 balatro-shadow flex flex-col gap-4 max-h-[88vh]">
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
  onClose: () => void;
}> = ({ lang, onClose }) => {
  const t = UI_TEXT[lang];
  const [tab, setTab] = useState<'jokers' | 'tarot' | 'planet' | 'spectral' | 'vouchers' | 'tags' | 'bosses'>('jokers');

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-[#1a222b] border-4 border-[#3a4654] rounded-2xl p-5 balatro-shadow flex flex-col gap-4 max-h-[90vh]">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                ['jokers', `${t.jokers} (${JOKER_DEFS.length})`],
                ['tarot', `Tarot (${TAROT_DEFS.length})`],
                ['planet', `Planet (${PLANET_DEFS.length})`],
                ['spectral', `Spectral (${SPECTRAL_DEFS.length})`],
                ['vouchers', `${t.vouchers} (${VOUCHER_DEFS.length})`],
                ['tags', `${lang === 'tr' ? 'Etiketler' : 'Tags'} (${SKIP_TAG_DEFS.length})`],
                ['bosses', `${t.blinds} (${BOSS_BLIND_DEFS.length})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`px-3 py-1.5 rounded-xl font-display font-bold text-xs balatro-btn cursor-pointer ${
                  tab === k ? 'bg-[#009dff] text-white' : 'bg-[#28323e] text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-[#fe5f55] text-white font-display font-bold text-sm balatro-btn cursor-pointer"
          >
            {t.close}
          </button>
        </div>

        <div className="overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pr-1">
          {tab === 'jokers' &&
            JOKER_DEFS.map((j) => (
              <div key={j.id} className="bg-[#11161c] rounded-xl p-3 border border-slate-700 flex gap-3 items-center">
                <div className="w-14 h-20 rounded-lg overflow-hidden shrink-0 border border-slate-600 bg-[#161c24] p-0.5">
                  <JokerSpriteImage def={j} className="w-full h-full object-contain" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-sm text-white truncate">
                      {lang === 'tr' ? j.nameTr : j.name}
                    </span>
                    <span className="text-[10px] font-mono-num text-amber-300">${j.cost}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-semibold">{j.rarity}</div>
                  <p className="text-xs text-slate-300 mt-1 leading-snug">
                    {lang === 'tr' ? j.descriptionTr : j.description}
                  </p>
                </div>
              </div>
            ))}

          {(tab === 'tarot' || tab === 'planet' || tab === 'spectral') &&
            (tab === 'tarot' ? TAROT_DEFS : tab === 'planet' ? PLANET_DEFS : SPECTRAL_DEFS).map((c) => (
              <div key={c.id} className="bg-[#11161c] rounded-xl p-3 border border-slate-700 flex gap-3 items-center">
                <div className="w-14 h-20 rounded-lg overflow-hidden shrink-0 border border-white/30 bg-[#161c24]">
                  <ConsumableSpriteImage def={c} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-white">
                    {lang === 'tr' ? c.nameTr : c.name}
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-snug">
                    {lang === 'tr' ? c.descriptionTr : c.description}
                  </p>
                </div>
              </div>
            ))}

          {tab === 'vouchers' &&
            VOUCHER_DEFS.map((v) => (
              <div key={v.id} className="bg-[#11161c] rounded-xl p-3 border border-slate-700 flex gap-3 items-center">
                <div className="w-14 h-20 rounded-lg overflow-hidden shrink-0 border border-amber-300/60 bg-[#161c24] p-0.5">
                  <VoucherSpriteImage def={v} className="w-full h-full object-contain" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-amber-300">
                    {lang === 'tr' ? v.nameTr : v.name}
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-snug">
                    {lang === 'tr' ? v.descriptionTr : v.description}
                  </p>
                </div>
              </div>
            ))}

          {tab === 'tags' &&
            SKIP_TAG_DEFS.map((tg) => (
              <div key={tg.id} className="bg-[#11161c] rounded-xl p-3 border border-slate-700 flex gap-3 items-center">
                <SkipTagSprite tagId={tg.id} className="w-11 h-11 object-contain shrink-0" />
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-white">
                    {lang === 'tr' ? tg.nameTr : tg.name}
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                    {lang === 'tr' ? tg.descriptionTr : tg.description}
                  </p>
                </div>
              </div>
            ))}

          {tab === 'bosses' &&
            BOSS_BLIND_DEFS.map((b) => (
              <div key={b.id} className="bg-[#11161c] rounded-xl p-3 border border-slate-700 flex gap-3 items-center">
                <BlindChipSprite
                  blindIndex={2}
                  bossBlindId={b.id}
                  className="w-12 h-12 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-white">
                    {lang === 'tr' ? b.nameTr : b.name}
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                    {lang === 'tr' ? b.descriptionTr : b.description}
                  </p>
                </div>
              </div>
            ))}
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
  onClose: () => void;
}> = ({ settings, onUpdate, onMainMenu, onClose }) => {
  const t = UI_TEXT[settings.language];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#1a222b] border-4 border-[#3a4654] rounded-2xl p-6 balatro-shadow flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-2xl text-white">{t.options}</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-slate-700 text-white font-display font-bold text-sm balatro-btn cursor-pointer"
          >
            {t.close}
          </button>
        </div>

        {/* Language */}
        <div className="flex items-center justify-between bg-[#11161c] p-3 rounded-xl border border-slate-700">
          <span className="font-display font-bold text-sm text-white">{t.language}</span>
          <div className="flex gap-1.5">
            {(['en', 'tr'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => onUpdate({ ...settings, language: l })}
                className={`px-3 py-1 rounded-lg font-display font-bold text-xs uppercase cursor-pointer ${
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
          <span className="font-display font-bold text-sm text-white">{t.gameSpeed}</span>
          <div className="flex gap-1.5">
            {([1, 2, 4] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onUpdate({ ...settings, gameSpeed: spd })}
                className={`px-3 py-1 rounded-lg font-mono-num font-bold text-xs cursor-pointer ${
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
            <span className="font-display font-bold text-sm text-white">{label}</span>
            <input
              type="checkbox"
              checked={settings[key]}
              onChange={(e) => onUpdate({ ...settings, [key]: e.target.checked })}
              className="w-5 h-5 accent-[#009dff] cursor-pointer"
            />
          </label>
        ))}

        <label className="flex items-center justify-between bg-[#11161c] p-3 rounded-xl border border-slate-700 cursor-pointer">
          <span className="font-display font-bold text-sm text-white">{t.music}</span>
          <input
            type="checkbox"
            checked={settings.musicEnabled ?? true}
            onChange={(e) => onUpdate({ ...settings, musicEnabled: e.target.checked })}
            className="w-5 h-5 accent-[#009dff] cursor-pointer"
          />
        </label>

        {/* Volume */}
        <div className="bg-[#11161c] p-3 rounded-xl border border-slate-700 flex items-center justify-between gap-4">
          <span className="font-display font-bold text-sm text-white">{t.volume}</span>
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

        {onMainMenu && (
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-sm uppercase balatro-btn cursor-pointer"
          >
            {t.mainMenu}
          </button>
        )}
      </div>
    </div>
  );
};

/* 6. GAME OVER / VICTORY MODAL */
export const EndScreenModal: React.FC<{
  state: RunState;
  lang: 'en' | 'tr';
  isVictory: boolean;
  onContinueEndless?: () => void;
  onNewRun: () => void;
  onMainMenu: () => void;
}> = ({ state, lang, isVictory, onContinueEndless, onNewRun, onMainMenu }) => {
  const t = UI_TEXT[lang];
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#1a222b] border-4 border-[#3a4654] rounded-2xl p-6 balatro-shadow text-center flex flex-col gap-4">
        <h2
          className={`font-display font-bold text-4xl tracking-wider ${
            isVictory ? 'text-[#f5c542]' : 'text-[#fe5f55]'
          }`}
        >
          {isVictory ? t.victory : t.gameOver}
        </h2>

        <div className="bg-[#11161c] rounded-xl p-4 border border-slate-700 flex flex-col gap-2 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-400">{t.ante}</span>
            <span className="font-mono-num font-bold text-amber-300">{state.ante}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t.round}</span>
            <span className="font-mono-num font-bold text-white">{state.round}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t.bestHand}</span>
            <span className="font-mono-num font-bold text-[#009dff]">
              {formatBalatroNumber(state.stats.bestHandScore)} ({state.stats.bestHandName})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t.handsPlayed}</span>
            <span className="font-mono-num font-bold text-white">{state.stats.handsPlayed}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t.blindsCleared}</span>
            <span className="font-mono-num font-bold text-white">{state.stats.blindsDefeated}</span>
          </div>
          <div className="flex justify-between border-t border-slate-700 pt-2 mt-1">
            <span className="text-slate-400">{t.seed}</span>
            <span className="font-mono-num font-bold text-slate-200">{state.seed}</span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {isVictory && onContinueEndless && (
            <button
              type="button"
              onClick={onContinueEndless}
              className="w-full py-3 rounded-xl bg-[#a855f7] text-white font-display font-bold text-base uppercase balatro-btn cursor-pointer"
            >
              {t.endlessMode}
            </button>
          )}
          <button
            type="button"
            onClick={onNewRun}
            className="w-full py-3 rounded-xl bg-[#009dff] text-white font-display font-bold text-base uppercase balatro-btn cursor-pointer"
          >
            {t.newRunBtn}
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-sm uppercase balatro-btn cursor-pointer"
          >
            {t.mainMenu}
          </button>
        </div>
      </div>
    </div>
  );
};
