import React from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Layers,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  TrendingUp,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import {
  CountryVisaGroup,
  IssuedVisa,
  VisaItem,
  VisaSortOption,
  visaCountryName,
  visaText,
} from '../../lib/visa';
import { HistoricalFlag } from '../HistoricalFlag';

/** 签证申办大厅标签页属性 */
export interface VisaHallTabProps {
  selectedCountryGroup: CountryVisaGroup | null;
  onSelectCountryGroup: (group: CountryVisaGroup | null) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filteredCountryGroups: CountryVisaGroup[];
  currentGroupVisas: VisaItem[];
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  sortBy: VisaSortOption;
  onSortByChange: (sortBy: VisaSortOption) => void;
  viewMode: 'list' | 'grid';
  onViewModeChange: (mode: 'list' | 'grid') => void;
  issuedVisas: IssuedVisa[];
  isApplying: boolean;
  onSelectVisaDetail: (visa: VisaItem) => void;
  onApplyVisa: (visa: VisaItem, isExpedited: boolean) => void;
}

/** 签证申办大厅：国家目录视图与驻华领事馆具体签证列表 */
export const VisaHallTab: React.FC<VisaHallTabProps> = ({
  selectedCountryGroup,
  onSelectCountryGroup,
  searchQuery,
  onSearchChange,
  filteredCountryGroups,
  currentGroupVisas,
  selectedCategory,
  onCategoryChange,
  sortBy,
  onSortByChange,
  viewMode,
  onViewModeChange,
  issuedVisas,
  isApplying,
  onSelectVisaDetail,
  onApplyVisa,
}) => {
  const { t } = useTranslation('visa');

  return (
    <div className="space-y-3.5 max-w-2xl mx-auto">
      {!selectedCountryGroup ? (
        <div className="space-y-3.5">
          <div className="relative flex items-center">
            <Search size={15} className="absolute left-3.5 text-gray-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t('search')}
              className="w-full bg-[#11131c] border-2 border-black/90 rounded-xl pl-9 pr-9 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-sky-400 transition-colors shadow-inner"
            />
            {searchQuery && (
              <button
                onClick={() => onSearchChange('')}
                className="absolute right-3 p-0.5 text-gray-400 hover:text-white cursor-pointer rounded-full hover:bg-white/10 transition-colors"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="bg-[#1b1e2b] border-2 border-black rounded-2xl overflow-hidden shadow-[0_4px_0_#000] divide-y divide-black/60">
            {filteredCountryGroups.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <div className="text-gray-400 text-xs font-bold">{t('noMatch')}</div>
                <button onClick={() => onSearchChange('')} className="text-sky-400 text-xs underline font-bold cursor-pointer">
                  {t('clearSearch')}
                </button>
              </div>
            ) : (
              filteredCountryGroups.map((countryGroup) => {
                const hasValidVisa = issuedVisas.some(
                  (v) => v.countryCode === countryGroup.countryCode && v.status === 'valid',
                );

                return (
                  <div
                    key={countryGroup.countryCode}
                    onClick={() => {
                      onSelectCountryGroup(countryGroup);
                      onCategoryChange('all');
                    }}
                    className="p-3.5 hover:bg-[#222636] active:bg-[#282c40] transition-colors cursor-pointer flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <HistoricalFlag code={countryGroup.countryCode} width={38} height={24} className="shadow-sm rounded-sm flex-shrink-0" />
                      <div className="flex items-center gap-2 truncate">
                        <span className="text-white font-black text-sm tracking-wide group-hover:text-sky-300 transition-colors">
                          {visaCountryName(countryGroup.countryCode, countryGroup.country)}
                        </span>
                        {hasValidVisa && (
                          <span className="bg-emerald-950 text-emerald-300 border border-emerald-500/50 text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 flex-shrink-0">
                            <CheckCircle2 size={11} />
                            <span>{t('granted')}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-[11px] text-gray-400 font-mono font-bold bg-[#12141e] px-2.5 py-1 rounded-lg border border-black">
                        {t('visaCount', { count: countryGroup.visas.length })}
                      </span>
                      <ChevronRight size={16} className="text-gray-400 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="bg-[#1b1e2b] border-2 border-black rounded-2xl p-3 shadow-[0_3px_0_#000] flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <HistoricalFlag code={selectedCountryGroup.countryCode} width={34} height={22} className="shadow-sm shrink-0" />
              <div className="min-w-0">
                <span className="text-white font-black text-sm leading-snug block">
                  {t('consulate', { country: visaCountryName(selectedCountryGroup.countryCode, selectedCountryGroup.country) })}
                </span>
                <span className="text-gray-400 text-[10px] font-mono block mt-0.5">
                  {t('consulateCount', { count: selectedCountryGroup.visas.length })}
                </span>
              </div>
            </div>

            <button
              onClick={() => onSelectCountryGroup(null)}
              className="bg-[#2a2d3e] hover:bg-[#363a50] text-xs text-gray-200 font-bold px-2.5 py-1.5 rounded-xl border border-black cursor-pointer active:translate-y-0.5 transition-all flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <ChevronLeft size={14} className="shrink-0" />
              <span>{t('backToCountries')}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-1.5 p-2.5 bg-[#1b1e2b] border-2 border-black rounded-2xl shadow-[0_3px_0_#000]">
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <div className="relative flex-1 min-w-0 sm:max-w-[11.5rem]">
                <SlidersHorizontal size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sky-400 pointer-events-none z-10" />
                <select
                  value={selectedCategory}
                  onChange={(e) => onCategoryChange(e.target.value)}
                  className="w-full appearance-none bg-[#131622] border border-black/90 hover:border-sky-400/60 rounded-xl pl-7 pr-6 py-1.5 text-[11px] sm:text-xs text-sky-200 font-bold focus:outline-none focus:border-sky-400 cursor-pointer transition-colors shadow-inner truncate"
                >
                  <option value="all">{t('categories.all')}</option>
                  <option value="business">{t('categories.business')}</option>
                  <option value="tourism">{t('categories.tourism')}</option>
                  <option value="study">{t('categories.study')}</option>
                  <option value="investment">{t('categories.investment')}</option>
                  <option value="work">{t('categories.work')}</option>
                </select>
                <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>

              <div className="relative flex-1 min-w-0 sm:max-w-[11.5rem]">
                <TrendingUp size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-amber-400 pointer-events-none z-10" />
                <select
                  value={sortBy}
                  onChange={(e) => onSortByChange(e.target.value as VisaSortOption)}
                  className="w-full appearance-none bg-[#131622] border border-black/90 hover:border-sky-400/60 rounded-xl pl-7 pr-6 py-1.5 text-[11px] sm:text-xs text-gray-200 font-bold focus:outline-none focus:border-sky-400 cursor-pointer transition-colors shadow-inner truncate"
                >
                  <option value="default">{t('sorts.default')}</option>
                  <option value="cost_asc">{t('sorts.cost_asc')}</option>
                  <option value="cost_desc">{t('sorts.cost_desc')}</option>
                  <option value="duration">{t('sorts.duration')}</option>
                </select>
                <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
            </div>

            <div className="flex items-center bg-[#131622] border border-black/90 rounded-xl p-0.5 shadow-inner flex-shrink-0">
              <button
                onClick={() => onViewModeChange('list')}
                title={t('listView')}
                className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                  viewMode === 'list' ? 'bg-sky-400 text-black font-bold' : 'text-gray-400 hover:text-white'
                }`}
              >
                <Layers size={14} />
              </button>
              <button
                onClick={() => onViewModeChange('grid')}
                title={t('gridView')}
                className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                  viewMode === 'grid' ? 'bg-sky-400 text-black font-bold' : 'text-gray-400 hover:text-white'
                }`}
              >
                <SlidersHorizontal size={14} />
              </button>
            </div>
          </div>

          {currentGroupVisas.length === 0 ? (
            <div className="bg-[#1b1e2b] border-2 border-black rounded-2xl p-8 text-center space-y-2 shadow-[0_3px_0_#000]">
              <div className="text-white font-bold text-xs">{t('noVisaInType')}</div>
              <button
                onClick={() => onCategoryChange('all')}
                className="bg-sky-500 hover:bg-sky-400 text-black text-xs font-black py-1.5 px-4 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer"
              >
                {t('showAllTypes')}
              </button>
            </div>
          ) : viewMode === 'list' ? (
            <div className="bg-[#1b1e2b] border-2 border-black rounded-2xl overflow-hidden shadow-[0_4px_0_#000] divide-y divide-black/60">
              {currentGroupVisas.map((visa) => {
                const isHeld = issuedVisas.some((v) => v.visaId === visa.id && v.status === 'valid');
                const vt = visaText(visa);

                return (
                  <div
                    key={visa.id}
                    className="p-3 sm:p-4 hover:bg-[#222636] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                  >
                    <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="text-[10px] font-bold px-1.5 py-0.2 rounded border"
                            style={{ backgroundColor: `${visa.color}20`, color: visa.color, borderColor: `${visa.color}50` }}
                          >
                            {vt.categoryLabel}
                          </span>
                          <span className="text-[10px] text-gray-400 font-mono bg-[#14161f] px-1.5 py-0.2 rounded border border-black/60">
                            {visa.visaCode}
                          </span>
                          {isHeld && (
                            <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 px-1.5 py-0.2 rounded font-bold">
                              {t('heldBadge')}
                            </span>
                          )}
                        </div>

                        <div className="text-sky-300 font-black text-xs sm:text-sm mt-1 leading-snug">{vt.visaType}</div>
                        <div className="text-gray-400 text-[11px] mt-1 line-clamp-2 leading-snug">{vt.description}</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 flex-shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-black/40">
                      <div className="text-left sm:text-right">
                        <div className="text-amber-300 font-mono font-black text-xs sm:text-sm">
                          {visa.cost.toLocaleString()} {CURRENCY.symbol}
                        </div>
                        <div className="text-[10px] text-gray-400 font-mono">
                          {t('listMeta', { months: visa.durationMonths, amount: visa.minAssets.toLocaleString(), symbol: CURRENCY.symbol })}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => onSelectVisaDetail(visa)}
                          className="bg-[#2a2e40] hover:bg-[#353a50] text-gray-200 hover:text-white px-2.5 py-1.5 rounded-xl border border-black text-xs font-bold active:translate-y-0.5 cursor-pointer shadow-[0_2px_0_#000] whitespace-nowrap shrink-0"
                        >
                          {t('detailButton')}
                        </button>

                        <button
                          onClick={() => onApplyVisa(visa, false)}
                          disabled={isApplying || isHeld}
                          className={`py-1.5 px-3 rounded-xl font-black text-xs border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0 transition-all ${
                            isHeld ? 'bg-gray-700 text-gray-400 cursor-not-allowed border-gray-600' : 'bg-sky-500 hover:bg-sky-400 text-black'
                          }`}
                        >
                          <Stamp size={13} className="shrink-0" />
                          <span>{isHeld ? t('held') : t('apply')}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {currentGroupVisas.map((visa) => {
                const isHeld = issuedVisas.some((v) => v.visaId === visa.id && v.status === 'valid');
                const vt = visaText(visa);
                return (
                  <div
                    key={visa.id}
                    className="bg-[#1e212f] border-2 border-black rounded-2xl p-4 shadow-[0_4px_0_#000] flex flex-col justify-between space-y-3 relative overflow-hidden group hover:border-sky-500/60 transition-all"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded border"
                            style={{ backgroundColor: `${visa.color}20`, color: visa.color, borderColor: `${visa.color}50` }}
                          >
                            {visa.visaCode}
                          </span>
                          <span className="text-[10px] bg-[#14161f] text-gray-300 px-1.5 py-0.2 rounded border border-black">
                            {vt.categoryLabel}
                          </span>
                          {isHeld && (
                            <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 px-1.5 py-0.2 rounded font-bold">
                              {t('heldValid')}
                            </span>
                          )}
                        </div>
                        <div className="text-sky-300 text-sm font-black mt-1">{vt.visaType}</div>
                      </div>

                      <div className="text-right">
                        <div className="text-amber-300 font-mono font-black text-sm">
                          {visa.cost.toLocaleString()} {CURRENCY.symbol}
                        </div>
                        <div className="text-[10px] text-gray-400 font-mono">{t('validity', { months: visa.durationMonths })}</div>
                      </div>
                    </div>

                    <p className="text-gray-300 text-[11px] leading-relaxed bg-[#151722] p-2.5 rounded-xl border border-black/60">
                      {vt.description}
                    </p>

                    <div className="space-y-2 text-[11px]">
                      <div className="text-gray-400 font-bold flex items-center gap-1.5">
                        <ShieldCheck size={13} className="text-sky-400" />
                        <span>{t('requirements')}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {vt.requirements.map((req, i) => (
                          <span key={i} className="bg-[#151722] text-gray-300 px-2 py-0.5 rounded-md border border-black/40 text-[10px]">
                            • {req}
                          </span>
                        ))}
                      </div>

                      <div className="text-gray-400 font-bold flex items-center gap-1.5 pt-1">
                        <Sparkles size={13} className="text-amber-400" />
                        <span>{t('perks')}</span>
                      </div>
                      <div className="text-amber-300/90 text-[10px] space-y-1">
                        {vt.benefits.slice(0, 2).map((b, i) => (
                          <div key={i} className="flex items-start gap-1.5">
                            <Check size={12} className="text-amber-400 flex-shrink-0 mt-0.5" />
                            <span className="leading-snug">{b}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-black/60 flex items-center gap-2">
                      <button
                        onClick={() => onSelectVisaDetail(visa)}
                        className="bg-[#2a2e40] hover:bg-[#353a50] text-gray-200 hover:text-white px-3 py-2 rounded-xl border border-black text-xs font-bold active:translate-y-0.5 cursor-pointer shadow-[0_2px_0_#000]"
                      >
                        {t('detailButton')}
                      </button>
                      <button
                        onClick={() => onApplyVisa(visa, false)}
                        disabled={isApplying || isHeld}
                        className={`flex-1 py-2 px-3 rounded-xl font-black text-xs border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-1.5 transition-all ${
                          isHeld ? 'bg-gray-700 text-gray-400 cursor-not-allowed border-gray-600' : 'bg-sky-500 hover:bg-sky-400 text-black'
                        }`}
                      >
                        <Stamp size={14} />
                        <span>{isHeld ? t('heldValidVisa') : t('applyNow')}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
