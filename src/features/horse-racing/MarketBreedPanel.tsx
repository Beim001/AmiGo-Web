/**
 * 本月马市交易与良马繁育面板。
 */

import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HeartHandshake, ShoppingBag, Sparkles } from 'lucide-react';
import { CURRENCY } from '../../data/seasons';
import { HorsePortrait } from './HorsePortrait';
import {
  BREED_FEE,
  RANCH_BREED_FEE,
  breedBlocked,
  breedWithExternalStudBlocked,
  estimateBreedingPotentialRange,
  horseQualityBreakdown,
  livingHorsesOf,
} from './horseStable';
import type { StableState } from './horseRaceTypes';

/** 本月马市与繁育室面板属性 */
export interface MarketBreedPanelProps {
  stable: StableState;
  coins: number;
  hasRanch: boolean;
  gameYear: number;
  gameMonth: number;
  onBuyOffer: (offerId: string) => void;
  onBreed: (sireId: string, damId: string, foalName: string) => void;
  onBreedExternal: (offerId: string, damId: string, foalName: string, ranchDisplayName: string) => void;
}

export const MarketBreedPanel: React.FC<MarketBreedPanelProps> = ({
  stable,
  coins,
  hasRanch,
  gameYear,
  gameMonth,
  onBuyOffer,
  onBreed,
  onBreedExternal,
}) => {
  const { t } = useTranslation('horseracing');
  const tDyn = t as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const money = (n: number) => `${n.toLocaleString()} ${CURRENCY.symbol}`;

  const living = useMemo(() => livingHorsesOf(stable), [stable]);
  const stallions = useMemo(() => living.filter((h) => h.gender === 'stallion'), [living]);
  const mares = useMemo(() => living.filter((h) => h.gender === 'mare'), [living]);

  const [sireSource, setSireSource] = useState<'own' | 'external'>('own');
  const [sireId, setSireId] = useState<string>(stallions[0]?.id ?? '');
  const [externalOfferId, setExternalOfferId] = useState<string>(stable.studOffers[0]?.offerId ?? '');
  const [damId, setDamId] = useState<string>(mares[0]?.id ?? '');
  const [foalName, setFoalName] = useState('');

  const resolvedSireId = stallions.some((h) => h.id === sireId) ? sireId : stallions[0]?.id ?? '';
  const resolvedExternalId = stable.studOffers.some((o) => o.offerId === externalOfferId)
    ? externalOfferId
    : stable.studOffers[0]?.offerId ?? '';
  const resolvedDamId = mares.some((h) => h.id === damId) ? damId : mares[0]?.id ?? '';

  const ownSire = stallions.find((h) => h.id === resolvedSireId);
  const externalOffer = stable.studOffers.find((o) => o.offerId === resolvedExternalId);
  const activeSire = sireSource === 'own' ? ownSire : externalOffer?.stallion;
  const dam = mares.find((h) => h.id === resolvedDamId);

  const breedFee =
    sireSource === 'own' ? (hasRanch ? RANCH_BREED_FEE : BREED_FEE) : externalOffer?.fee ?? BREED_FEE;
  const blocked =
    sireSource === 'own'
      ? resolvedSireId && resolvedDamId
        ? breedBlocked(stable, resolvedSireId, resolvedDamId, coins, gameYear, gameMonth, hasRanch)
        : { key: 'errors.breedNeedPair' }
      : resolvedExternalId && resolvedDamId
        ? breedWithExternalStudBlocked(stable, resolvedExternalId, resolvedDamId, coins, gameYear, gameMonth, hasRanch)
        : { key: 'errors.breedNeedExternalPair' };

  return (
    <div className="space-y-4">
      {/* 本月马市 */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
            <ShoppingBag size={14} />
            <span>{t('market.title')}</span>
          </div>
          <span className="text-[10px] text-gray-400 font-bold">{t('market.refreshHint')}</span>
        </div>

        {stable.marketOffers.length === 0 ? (
          <div className="bg-[#21232e] border-2 border-black rounded-2xl p-4 text-center text-xs text-gray-400 font-bold">
            {t('market.soldOut')}
          </div>
        ) : (
          <div className="space-y-2">
            {stable.marketOffers.map((offer) => {
              const h = offer.horse;
              const q = horseQualityBreakdown(h);
              return (
                <div
                  key={offer.offerId}
                  className="bg-[#21232e] border-2 border-black rounded-2xl p-3 shadow-[0_2px_0_#000] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <HorsePortrait
                        breed={h.breed}
                        coat={h.coat}
                        alt={h.name}
                        className="w-20 h-15 rounded-xl border-2 border-black shrink-0 bg-[#1a1c28]"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black shrink-0"
                            style={{ backgroundColor: h.coat.body }}
                          />
                          <span className="text-sm font-black truncate">{h.name}</span>
                          <span className="text-[10px] bg-[#2d3042] px-1.5 py-0.5 rounded border border-black font-bold text-gray-200">
                            {t(`gender.${h.gender}`)}
                          </span>
                          <span className="text-[10px] bg-amber-400/20 text-amber-300 px-1.5 py-0.5 rounded font-black">
                            {t(`styles.${h.style}`)}
                          </span>
                        </div>
                        <div className="text-[10px] text-gray-400 font-bold mt-0.5">
                          {t(`breeds.${h.breed}`)} · {t('market.potential', { val: h.potential })} ·{' '}
                          {t('stable.ageDetail', {
                            age: (h.ageMonths / 12).toFixed(1),
                            max: Math.floor(h.maxAgeMonths / 12),
                          })}
                          {' · '}
                          {t('stable.upkeep', { cost: money(h.upkeep) })}
                        </div>
                        <div className="text-[10px] text-amber-200/80 font-bold mt-0.5 line-clamp-1">
                          {t(`breedsDesc.${h.breed}`)}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => onBuyOffer(offer.offerId)}
                      disabled={coins < offer.price}
                      className="bg-gradient-to-b from-[#ffe56c] to-[#f5b822] disabled:opacity-40 disabled:cursor-not-allowed text-black text-xs font-black px-3 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer shrink-0"
                    >
                      {money(offer.price)}
                    </button>
                  </div>

                  <div className="grid grid-cols-5 gap-1 text-center text-[10px] font-mono bg-[#181a24] p-1.5 rounded-xl border border-black">
                    <div>
                      <div className="text-gray-400">{t('stable.overall')}</div>
                      <div className="font-black text-amber-300">{q.overall}</div>
                    </div>
                    <div>
                      <div className="text-gray-400">{t('stats.speed')}</div>
                      <div className="font-black text-white">{h.stats.speed}</div>
                    </div>
                    <div>
                      <div className="text-gray-400">{t('stats.stamina')}</div>
                      <div className="font-black text-white">{h.stats.stamina}</div>
                    </div>
                    <div>
                      <div className="text-gray-400">{t('stats.acceleration')}</div>
                      <div className="font-black text-white">{h.stats.acceleration}</div>
                    </div>
                    <div>
                      <div className="text-gray-400">{t('stats.handling')}</div>
                      <div className="font-black text-white">{h.stats.handling}</div>
                    </div>
                  </div>

                  {h.traits.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {h.traits.map((tr) => (
                        <span
                          key={tr}
                          className="text-[10px] bg-indigo-500/20 text-indigo-200 border border-indigo-400/40 px-1.5 py-0.5 rounded font-bold flex items-center gap-0.5"
                        >
                          <Sparkles size={9} />
                          {t(`traits.${tr}.name`)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 良马繁育室 */}
      <div className="bg-[#21232e] border-2 border-black rounded-2xl p-3.5 shadow-[0_2px_0_#000] space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-black text-purple-200 flex items-center gap-1.5">
            <HeartHandshake size={15} />
            <span>{t('breeding.title')}</span>
          </div>
          <span className="text-[11px] font-mono font-black text-amber-300">
            {t('breeding.fee', { cost: money(breedFee) })}
          </span>
        </div>
        <p className="text-[11px] text-gray-400 font-bold">{t('breeding.desc')}</p>

        {/* 父马来源切换：自家公马 / 外场马场种马 */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => setSireSource('own')}
            className={`py-1.5 rounded-xl border-2 border-black text-xs font-black cursor-pointer ${
              sireSource === 'own' ? 'bg-purple-400 text-black' : 'bg-[#2b2f42] text-gray-300'
            }`}
          >
            {t('breeding.sourceOwn')}
          </button>
          <button
            onClick={() => setSireSource('external')}
            className={`py-1.5 rounded-xl border-2 border-black text-xs font-black cursor-pointer ${
              sireSource === 'external' ? 'bg-amber-400 text-black' : 'bg-[#2b2f42] text-gray-300'
            }`}
          >
            {t('breeding.sourceExternal')}
          </button>
        </div>

        {sireSource === 'external' && (
          <div className="space-y-1.5">
            {stable.studOffers.map((offer) => {
              const st = offer.stallion;
              const selected = offer.offerId === resolvedExternalId;
              const ranchName = tDyn(`studRanches.${offer.ranchKey}`);
              return (
                <button
                  key={offer.offerId}
                  onClick={() => setExternalOfferId(offer.offerId)}
                  className={`w-full text-left p-2 rounded-xl border-2 border-black cursor-pointer flex items-center gap-2 ${
                    selected ? 'bg-[#312d47] ring-2 ring-amber-400' : 'bg-[#181a24] hover:bg-[#232638]'
                  }`}
                >
                  <HorsePortrait
                    breed={st.breed}
                    coat={st.coat}
                    alt={st.name}
                    className="w-14 h-10 rounded-lg border border-black shrink-0 bg-[#1a1c28]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-black text-white truncate">
                        {st.name} · {ranchName}
                      </span>
                      <span className="text-[11px] font-mono font-black text-amber-300 shrink-0">
                        {money(offer.fee)}
                      </span>
                    </div>
                    <div className="text-[10px] text-gray-300 font-bold">
                      {t(`breeds.${st.breed}`)} · {t('stable.overall')} {horseQualityBreakdown(st).overall} ·{' '}
                      {t('market.potential', { val: st.potential })}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          {sireSource === 'own' ? (
            <div className="space-y-1">
              <label className="text-[10px] text-gray-300 font-black">{t('breeding.sireLabel')}</label>
              <select
                value={resolvedSireId}
                onChange={(e) => setSireId(e.target.value)}
                className="w-full bg-[#151722] border-2 border-black rounded-xl px-2.5 py-1.5 text-xs font-bold text-white"
              >
                {stallions.length === 0 ? (
                  <option value="">{t('breeding.noneStallion')}</option>
                ) : (
                  stallions.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} (G{h.generation} · {horseQualityBreakdown(h).overall})
                    </option>
                  ))
                )}
              </select>
            </div>
          ) : (
            <div className="space-y-1">
              <label className="text-[10px] text-gray-300 font-black">{t('breeding.externalSireLabel')}</label>
              <div className="bg-[#151722] border-2 border-black rounded-xl px-2.5 py-1.5 text-xs font-bold text-amber-200 truncate">
                {externalOffer
                  ? `${externalOffer.stallion.name}（${tDyn(`studRanches.${externalOffer.ranchKey}`)}）`
                  : t('breeding.noneStallion')}
              </div>
            </div>
          )}
          <div className="space-y-1">
            <label className="text-[10px] text-gray-300 font-black">{t('breeding.damLabel')}</label>
            <select
              value={resolvedDamId}
              onChange={(e) => setDamId(e.target.value)}
              className="w-full bg-[#151722] border-2 border-black rounded-xl px-2.5 py-1.5 text-xs font-bold text-white"
            >
              {mares.length === 0 ? (
                <option value="">{t('breeding.noneMare')}</option>
              ) : (
                mares.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} (G{h.generation} · {horseQualityBreakdown(h).overall})
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {activeSire && dam && (() => {
          const potRange = estimateBreedingPotentialRange(activeSire, dam, hasRanch);
          return (
            <div className="bg-[#181a24] border border-black rounded-xl p-2.5 text-[11px] space-y-1">
              <div className="font-black text-purple-200">
                {t('breeding.previewTitle', { gen: Math.max(activeSire.generation, dam.generation) + 1 })}
              </div>
              <div className="text-gray-300 font-bold">
                {t('breeding.previewPotential', {
                  min: potRange.min,
                  max: potRange.max,
                })}
              </div>
            </div>
          );
        })()}

        <div className="flex items-center gap-2">
          <input
            value={foalName}
            onChange={(e) => setFoalName(e.target.value)}
            maxLength={12}
            placeholder={t('breeding.namePlaceholder')}
            className="flex-1 min-w-0 bg-[#151722] border-2 border-black rounded-xl px-3 py-1.5 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
          />
          <button
            disabled={!!blocked}
            onClick={() => {
              if (sireSource === 'own' && resolvedSireId && resolvedDamId) {
                onBreed(resolvedSireId, resolvedDamId, foalName);
                setFoalName('');
              } else if (sireSource === 'external' && externalOffer && resolvedDamId) {
                onBreedExternal(
                  externalOffer.offerId,
                  resolvedDamId,
                  foalName,
                  tDyn(`studRanches.${externalOffer.ranchKey}`),
                );
                setFoalName('');
              }
            }}
            className="bg-gradient-to-b from-purple-400 to-purple-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-black px-3.5 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer shrink-0"
          >
            {t('breeding.submit')}
          </button>
        </div>

        {blocked && (
          <div className="text-[10px] text-rose-300 font-bold">
            {tDyn(blocked.key, blocked.params)}
          </div>
        )}
      </div>
    </div>
  );
};
