import { CURRENCY } from '../data/seasons';
import i18n from '../i18n';
import { SCORE_RISK_FAILURE, SCORE_RISK_SUCCESS, SCORE_SAFE } from './simEvents';
import { loadStored, saveStored } from './storage';

/** 阿米诺斯苏维埃时期起始年份与月份（1920 年 2 月帝国覆亡） */
export const SOVIET_ERA_YEAR = 1920;
export const SOVIET_ERA_MONTH = 2;

export const HISTORICAL_EVENTS_KEY = 'amigo_historical_events';
export const MILITARY_SERVICE_KEY = 'amigo_military_service';
export const SECRET_SOCIETY_KEY = 'amigo_secret_society_invited';

export const HISTORICAL_MIN_INTERACT_AGE = 16;
export const EAGLE_ARMY_MIN_AGE = 18;
export const EAGLE_ARMY_MAX_AGE = 40;
export const WW1_CONSCRIPT_MIN_AGE = 18;
export const WW1_CONSCRIPT_MAX_AGE = 45;

export const GNATIS_BOYCOTT_COST = 1_000;
export const GNATIS_FUND_COST = 20_000;
export const EAGLE_FUND_COST = 50_000;
export const EAGLE_REFUGE_CASH_SHARE = 0.1;
export const EAGLE_RAID_CASH_SHARE = 0.1;

export const WW1_SERVICE_MONTHS = 12;
export const WW1_SERVICE_HEALTH_LOSS = 3;
export const WW1_SERVICE_REWARD_COINS = 10_000;
export const WW1_SERVICE_REWARD_REP = 5;
export const WW1_SERVICE_MEDAL_CHANCE = 0.1;
export const WW1_EXEMPT_FEE = 10_000;
export const WW1_EVADE_REP_PENALTY = -3;

export const EAGLE_HEIRLOOM_ID = 'eagle_badge';
export const WW1_MEDAL_HEIRLOOM_ID = 'army_medal';

export const CRIME_GNATIS_PROTEST = '参加格纳提斯游行';
export const CRIME_EAGLE_UPRISING = '参加神鹰军起义';
export const CRIME_REVOLUTION_1905 = '参加再革命起义';
export const CRIME_DRAFT_EVASION = '逃避兵役';

const SOCIETY_ELIGIBLE_CLASSES = new Set(['merchant', 'noble', 'royal']);
const EXEMPT_FREE_CLASSES = new Set(['noble', 'royal']);

/** 判断指定年月是否已进入阿米诺斯苏维埃时期 */
export const isSovietEra = (year: number, month = 1): boolean =>
  year > SOVIET_ERA_YEAR || (year === SOVIET_ERA_YEAR && month >= SOVIET_ERA_MONTH);

/** 返回当前语言下的时代名称 */
export const eraLabel = (year: number, month = 1): string =>
  i18n.t(isSovietEra(year, month) ? 'movement:era.soviet' : 'movement:era.empire');

/** 历史大事件的交互类型：常规抉择、强制征兵、纯时代新闻与政权更迭 */
export type HistoricalEventKind = 'choice' | 'conscription' | 'news' | 'regime_change';

/** 历史大事件卡片与时间线使用的图标键 */
export type HistoricalEventIcon = 'megaphone' | 'flame' | 'flag' | 'shield' | 'scroll' | 'landmark' | 'crown';

/** 历史大事件定义 */
export interface HistoricalEventDef {
  id: string;
  year: number;
  month: number;
  kind: HistoricalEventKind;
  mandatory?: boolean;
  icon: HistoricalEventIcon;
  title: string;
  headline: string;
  desc: string;
  summary: string;
}

/** 评估历史事件选项与资格所需的当家人上下文 */
export interface HistoricalOptionContext {
  age: number;
  gender: string | null;
  classId: string;
  coins: number;
  inPrison?: boolean;
  inMilitaryService?: boolean;
}

/** 历史大事件单个抉择项 */
export interface HistoricalOption {
  id: string;
  label: string;
  hint: string;
  kind: 'safe' | 'risky';
  requires?: number;
  special?: 'noble_free' | 'society';
  autoDefault?: boolean;
}

/** 历史大事件抉择结算结果 */
export interface HistoricalResolution {
  optionId: string;
  outcomeVariant: string;
  coins: number;
  health: number;
  reputation: number;
  score: number;
  succeeded: boolean | null;
  text: string;
  extraAmount?: number;
  heirloom?: string;
  jail?: { crime: string; months: number };
  criminalRecord?: { crime: string };
  grantSecretSociety?: boolean;
  startMilitaryService?: number;
}

/** 已历经的历史大事件时间线记录 */
export interface HistoricalEventRecord {
  eventId: string;
  year: number;
  month: number;
  mode: 'resolved' | 'news' | 'regime_change';
  optionId?: string;
  outcomeVariant?: string;
  extraAmount?: number;
  demotedFromClassId?: string;
  liquidatedDeposit?: number;
  liquidatedLoan?: number;
  summary: string;
  playerName: string;
  age: number;
}

/** 卡罗尼亚仆从军服役状态 */
export interface MilitaryServiceState {
  eventId: string;
  totalMonths: number;
  monthsLeft: number;
  startYear: number;
  startMonth: number;
}

/** 历史大事件目录（按时间先后排列） */
export const HISTORICAL_EVENTS: readonly HistoricalEventDef[] = [
  {
    id: 'gnatis_1878',
    year: 1878,
    month: 9,
    kind: 'choice',
    icon: 'megaphone',
    title: '格纳提斯运动',
    headline: '格纳提斯运动席卷厅和与伊布因！',
    desc: '俄国驻厅和总督遇刺后，厅和、欧内德搜与伊布因爆发十万余人参与的罢工与焚烧俄货浪潮。沙俄驻军与巡捕已进城戒严，街巷暗流涌动。',
    summary: '俄国驻厅和总督遇刺引发大规模反俄罢工与抵制浪潮，后遭驻军与警察镇压。',
  },
  {
    id: 'eagle_uprising_1880',
    year: 1880,
    month: 4,
    kind: 'choice',
    icon: 'flame',
    title: '神鹰军大起义',
    headline: '神鹰军在伊巴什守举事，围困厅和港！',
    desc: '秘密结社组织的神鹰军在伊巴什守起事并进逼厅和港，沙俄急调约一万驻军南下干涉。城内外战鼓震天，人心惶惶。',
    summary: '神鹰军在伊巴什守举事围困厅和港，沙俄出兵约万人强势干涉。',
  },
  {
    id: 'revolution_1905',
    year: 1905,
    month: 5,
    kind: 'choice',
    icon: 'flag',
    title: '再革命运动',
    headline: '地下结社响应时局，再革命运动爆发！',
    desc: '受俄国局势剧变鼓舞，卡罗尼亚各地地下结社再次发动起义，呼吁推翻保护国桎梏，当局正迅速集结兵力清剿。',
    summary: '卡罗尼亚地下结社借势发动再革命起义，不久遭到当局强力镇压。',
  },
  {
    id: 'ww1_conscription_1914',
    year: 1914,
    month: 11,
    kind: 'conscription',
    mandatory: true,
    icon: 'shield',
    title: '一战仆从军征兵',
    headline: '大战爆发，帝国征召仆从军随俄军出征！',
    desc: '第一次世界大战燃及东线，卡罗尼亚帝国奉命编组仆从军随俄军开赴前线。兵役署将征召令贴满街巷，凡 18 至 45 岁适龄男子皆须即刻作出抉择。',
    summary: '第一次世界大战期间，卡罗尼亚仆从军随沙俄军队开赴东线参战。',
  },
  {
    id: 'deportation_1915',
    year: 1915,
    month: 6,
    kind: 'news',
    icon: 'scroll',
    title: '强制迁移悲剧',
    headline: '战时戒严令下，大批伊巴什守人与阿米诺斯人遭强制迁移',
    desc: '前线战事吃紧之际，当局借口清野与防务安全，将大批伊巴什守人与阿米诺斯平民强行迁离故土。漫长迁徙路上苦难深重，这一页伤痛长久留在民族记忆之中。',
    summary: '战时大量伊巴什守人与阿米诺斯人被迫迁离家园，成为卡罗尼亚历史上的沉重伤痛。',
  },
  {
    id: 'independence_1917',
    year: 1917,
    month: 11,
    kind: 'choice',
    icon: 'landmark',
    title: '尼唐脱俄与地方割据',
    headline: '汗王尼唐宣布脱离沙俄，各地势力群起割据！',
    desc: '沙俄政权土崩瓦解，汗王尼唐顺势宣布卡罗尼亚脱离俄国保护。但王室权威早已衰微，神鹰军余部、工人苏维埃与地方军阀在各地对峙，各方都在争取民间声援。',
    summary: '汗王尼唐宣布脱离沙俄，帝国陷入军阀、结社与工人组织并立割据的动荡期。',
  },
  {
    id: 'provisional_soviet_1918',
    year: 1918,
    month: 3,
    kind: 'news',
    icon: 'scroll',
    title: '临时人民苏维埃成立',
    headline: '阿米诺斯临时人民苏维埃宣告成立！',
    desc: '工人代表与革命组织在动荡中联合召开大会，宣布成立阿米诺斯临时人民苏维埃。旧帝国秩序摇摇欲坠，新的政治力量正式走上历史舞台。',
    summary: '阿米诺斯临时人民苏维埃成立，革命政权与旧帝国王室进入最后摊牌阶段。',
  },
  {
    id: 'empire_fall_1920',
    year: 1920,
    month: 2,
    kind: 'regime_change',
    icon: 'crown',
    title: '帝国覆亡与阿苏建立',
    headline: '卡罗尼亚帝国覆亡，阿米诺斯苏维埃人民共和国建立！',
    desc: '1920 年 2 月，延续近三百年的卡罗尼亚帝国宣告终结，阿米诺斯苏维埃人民共和国正式成立。新政权宣布废除贵族与皇室特权，旧俄资银行同步停业清算，历史翻开全新一页。',
    summary: '卡罗尼亚帝国覆亡，阿米诺斯苏维埃人民共和国建立，贵族皇室降为平民，旧俄资银行停业清算。',
  },
];

/** 按事件 ID 查找历史大事件定义 */
export const historicalEventById = (id: string): HistoricalEventDef | undefined =>
  HISTORICAL_EVENTS.find((ev) => ev.id === id);

/** 按精确游戏年月查找当月触发的历史大事件 */
export const historicalEventAt = (year: number, month: number): HistoricalEventDef | undefined =>
  HISTORICAL_EVENTS.find((ev) => ev.year === year && ev.month === month);

/** 判断事件定义 ID 是否属于历史大事件 */
export const isHistoricalEventId = (defId: string): boolean => historicalEventById(defId) !== undefined;

/** 判断事件定义 ID 是否属于未处理前阻止推进月份的强制历史事件 */
export const isMandatoryHistoricalEvent = (defId: string): boolean => Boolean(historicalEventById(defId)?.mandatory);

/** 判断待处理推演队列中是否仍有必须先作抉择的历史大事件（如一战征兵） */
export const hasBlockingHistoricalEvent = (pending: ReadonlyArray<{ defId: string }>): boolean =>
  pending.some((item) => isMandatoryHistoricalEvent(item.defId));

/** 判断当前玩家在指定历史大事件中是否需要弹出抉择卡，否则返回仅记新闻的原因 */
export const evaluateHistoricalTrigger = (
  def: HistoricalEventDef,
  ctx: HistoricalOptionContext,
):
  | { interactive: true }
  | { interactive: false; reason: 'news' | 'regime_change' | 'underage' | 'in_prison' | 'not_conscripted' | 'already_serving' } => {
  if (def.kind === 'news') {
    return { interactive: false, reason: 'news' };
  }
  if (def.kind === 'regime_change') {
    return { interactive: false, reason: 'regime_change' };
  }
  if (ctx.inPrison) {
    return { interactive: false, reason: 'in_prison' };
  }
  if (def.kind === 'conscription') {
    if (ctx.inMilitaryService) {
      return { interactive: false, reason: 'already_serving' };
    }
    if (ctx.gender !== '男' || ctx.age < WW1_CONSCRIPT_MIN_AGE || ctx.age > WW1_CONSCRIPT_MAX_AGE) {
      return { interactive: false, reason: 'not_conscripted' };
    }
    return { interactive: true };
  }
  if (ctx.age < HISTORICAL_MIN_INTERACT_AGE) {
    return { interactive: false, reason: 'underage' };
  }
  return { interactive: true };
};

/** 按当家人年龄、阶层与身份生成当前历史大事件的可选方案列表 */
export const historicalOptionsFor = (def: HistoricalEventDef, ctx: HistoricalOptionContext): HistoricalOption[] => {
  switch (def.id) {
    case 'gnatis_1878': {
      const options: HistoricalOption[] = [
        {
          id: 'march',
          label: '参加游行',
          hint: '高风险 · 可能增声望，也可能负伤或入狱',
          kind: 'risky',
        },
        {
          id: 'boycott',
          label: `抵制俄货（${GNATIS_BOYCOTT_COST.toLocaleString()} ${CURRENCY.symbol}）`,
          hint: '稳妥 · 花钱表态提升声望',
          kind: 'safe',
          requires: GNATIS_BOYCOTT_COST,
        },
        {
          id: 'watch',
          label: '旁观',
          hint: '稳妥 · 明哲保身',
          kind: 'safe',
          autoDefault: true,
        },
      ];
      if (SOCIETY_ELIGIBLE_CLASSES.has(ctx.classId)) {
        options.push({
          id: 'fund_society',
          label: `暗中资助结社（${GNATIS_FUND_COST.toLocaleString()} ${CURRENCY.symbol}）`,
          hint: '稳妥 · 获得秘密结社引荐资格',
          kind: 'safe',
          requires: GNATIS_FUND_COST,
          special: 'society',
        });
      }
      return options;
    }

    case 'eagle_uprising_1880': {
      const options: HistoricalOption[] = [];
      if (ctx.age >= EAGLE_ARMY_MIN_AGE && ctx.age <= EAGLE_ARMY_MAX_AGE) {
        options.push({
          id: 'join_army',
          label: '加入神鹰军',
          hint: '极高风险 · 可能荣获神鹰军徽，也可能重伤入狱',
          kind: 'risky',
        });
      }
      options.push(
        {
          id: 'fund_uprising',
          label: `资助起义（${EAGLE_FUND_COST.toLocaleString()} ${CURRENCY.symbol}）`,
          hint: '有风险 · 提升声望，可能遭查抄',
          kind: 'risky',
          requires: EAGLE_FUND_COST,
        },
        {
          id: 'flee',
          label: '举家避难',
          hint: '稳妥 · 破财避祸保平安',
          kind: 'safe',
        },
        {
          id: 'watch',
          label: '旁观',
          hint: '稳妥 · 静观其变',
          kind: 'safe',
          autoDefault: true,
        },
      );
      return options;
    }

    case 'revolution_1905':
      return [
        {
          id: 'join_revolt',
          label: '参加起义',
          hint: '极高风险 · 可能名望大振，大概率入狱',
          kind: 'risky',
        },
        {
          id: 'watch',
          label: '旁观',
          hint: '稳妥 · 暂避风头',
          kind: 'safe',
          autoDefault: true,
        },
      ];

    case 'ww1_conscription_1914': {
      const freeExempt = EXEMPT_FREE_CLASSES.has(ctx.classId);
      return [
        {
          id: 'enlist',
          label: `应征服役 ${WW1_SERVICE_MONTHS} 个月`,
          hint: '期间不可工作且损健康，退伍有犒赏与授勋机会',
          kind: 'safe',
        },
        {
          id: 'exempt',
          label: freeExempt ? '凭爵位特权免役' : `花钱免役（${WW1_EXEMPT_FEE.toLocaleString()} ${CURRENCY.symbol}）`,
          hint: freeExempt ? '贵族与皇族免费免役' : '稳妥 · 破财免征',
          kind: 'safe',
          requires: freeExempt ? undefined : WW1_EXEMPT_FEE,
          special: freeExempt ? 'noble_free' : undefined,
        },
        {
          id: 'evade',
          label: '潜逃避役',
          hint: '免于出征 · 留下前科并损声望',
          kind: 'safe',
        },
      ];
    }

    case 'independence_1917':
      return [
        {
          id: 'support_eagle',
          label: '支持神鹰军',
          hint: '稳妥 · 表明立场并获声望',
          kind: 'safe',
        },
        {
          id: 'support_soviet',
          label: '支持工人苏维埃',
          hint: '稳妥 · 表明立场并获声望',
          kind: 'safe',
        },
        {
          id: 'neutral',
          label: '保持中立',
          hint: '稳妥 · 不涉派系纷争',
          kind: 'safe',
          autoDefault: true,
        },
      ];

    default:
      return [];
  }
};

/** 校验某历史大事件选项是否因现金不足不可选 */
export const historicalOptionBlocked = (option: HistoricalOption, coins: number): string | null =>
  option.requires && coins < option.requires
    ? i18n.t('sim:blocked', { amount: option.requires.toLocaleString(), symbol: CURRENCY.symbol })
    : null;

/** 简洁模式自动抉择：常规历史事件自动选「旁观 / 保持中立」，征兵优先免役、现金不足时应征 */
export const autoHistoricalOptionId = (def: HistoricalEventDef, ctx: HistoricalOptionContext): string | null => {
  const options = historicalOptionsFor(def, ctx);
  if (options.length === 0) {
    return null;
  }
  if (def.id === 'ww1_conscription_1914') {
    const exempt = options.find((o) => o.id === 'exempt');
    if (exempt && !historicalOptionBlocked(exempt, ctx.coins)) {
      return exempt.id;
    }
    return 'enlist';
  }
  const preferred = options.find((o) => o.autoDefault && !historicalOptionBlocked(o, ctx.coins));
  if (preferred) {
    return preferred.id;
  }
  const fallback = options.find((o) => !historicalOptionBlocked(o, ctx.coins));
  return fallback?.id ?? null;
};

/** 结算玩家在历史大事件中的指定选项 */
export const resolveHistoricalOption = (
  def: HistoricalEventDef,
  optionId: string,
  ctx: HistoricalOptionContext,
  rng: () => number = Math.random,
): HistoricalResolution | null => {
  const options = historicalOptionsFor(def, ctx);
  const option = options.find((o) => o.id === optionId);
  if (!option) {
    return null;
  }

  switch (def.id) {
    case 'gnatis_1878':
      if (optionId === 'march') {
        if (rng() < 0.5) {
          return {
            optionId,
            outcomeVariant: 'success',
            coins: 0,
            health: 0,
            reputation: 5,
            score: SCORE_RISK_SUCCESS,
            succeeded: true,
            text: '你在街头振臂声援，市民敬佩你的胆识，声望 +5。',
          };
        }
        if (rng() < 0.5) {
          return {
            optionId,
            outcomeVariant: 'fail_injury',
            coins: 0,
            health: -20,
            reputation: 0,
            score: SCORE_RISK_FAILURE,
            succeeded: false,
            text: '驻军骑兵冲散人群，你在混乱中受了重伤，健康 -20。',
          };
        }
        return {
          optionId,
          outcomeVariant: 'fail_jail',
          coins: 0,
          health: 0,
          reputation: 0,
          score: SCORE_RISK_FAILURE,
          succeeded: false,
          jail: { crime: CRIME_GNATIS_PROTEST, months: 3 },
          text: '巡捕当场封锁街口，你被押入大牢关押 3 个月。',
        };
      }
      if (optionId === 'boycott') {
        return {
          optionId,
          outcomeVariant: 'safe',
          coins: -GNATIS_BOYCOTT_COST,
          health: 0,
          reputation: 2,
          score: SCORE_SAFE,
          succeeded: null,
          text: `你停购俄货改用本土物资，多花 1,000 ${CURRENCY.symbol}，赢得邻里称赞，声望 +2。`,
        };
      }
      if (optionId === 'fund_society') {
        return {
          optionId,
          outcomeVariant: 'safe',
          coins: -GNATIS_FUND_COST,
          health: 0,
          reputation: 3,
          score: SCORE_SAFE,
          succeeded: null,
          grantSecretSociety: true,
          text: `你暗中资助反俄秘密结社 20,000 ${CURRENCY.symbol}，声望 +3，并获得了秘密结社引荐资格。`,
        };
      }
      return {
        optionId: 'watch',
        outcomeVariant: 'safe',
        coins: 0,
        health: 0,
        reputation: 0,
        score: SCORE_SAFE,
        succeeded: null,
        text: '你紧闭门户静观局势，平安度过了这场风波。',
      };

    case 'eagle_uprising_1880':
      if (optionId === 'join_army') {
        if (rng() < 0.3) {
          return {
            optionId,
            outcomeVariant: 'success',
            coins: 0,
            health: 0,
            reputation: 10,
            score: SCORE_RISK_SUCCESS,
            succeeded: true,
            heirloom: EAGLE_HEIRLOOM_ID,
            text: '你在伊巴什守险境中脱身并立下义名，声望 +10，获颁传家宝「神鹰军徽」。',
          };
        }
        return {
          optionId,
          outcomeVariant: 'fail_jail',
          coins: 0,
          health: -40,
          reputation: 0,
          score: SCORE_RISK_FAILURE,
          succeeded: false,
          jail: { crime: CRIME_EAGLE_UPRISING, months: 12 },
          text: '起义遭俄军大举镇压，你身负重伤被俘，健康 -40，判刑入狱 12 个月。',
        };
      }
      if (optionId === 'fund_uprising') {
        if (rng() < 0.8) {
          return {
            optionId,
            outcomeVariant: 'success',
            coins: -EAGLE_FUND_COST,
            health: 0,
            reputation: 5,
            score: SCORE_RISK_SUCCESS,
            succeeded: true,
            text: `你暗中捐资 50,000 ${CURRENCY.symbol} 支援义军，账目隐秘未露痕迹，声望 +5。`,
          };
        }
        const remainingCash = Math.max(0, ctx.coins - EAGLE_FUND_COST);
        const raidLoss = Math.round(remainingCash * EAGLE_RAID_CASH_SHARE);
        return {
          optionId,
          outcomeVariant: 'fail_raid',
          coins: -(EAGLE_FUND_COST + raidLoss),
          extraAmount: raidLoss,
          health: 0,
          reputation: 5,
          score: SCORE_RISK_FAILURE,
          succeeded: false,
          text: `捐资 50,000 ${CURRENCY.symbol} 令声望 +5，但风声走漏遭当局查抄，额外损失 ${raidLoss.toLocaleString()} ${CURRENCY.symbol}。`,
        };
      }
      if (optionId === 'flee') {
        const fleeCost = Math.round(Math.max(0, ctx.coins) * EAGLE_REFUGE_CASH_SHARE);
        return {
          optionId,
          outcomeVariant: 'safe',
          coins: -fleeCost,
          extraAmount: fleeCost,
          health: 0,
          reputation: 0,
          score: SCORE_SAFE,
          succeeded: null,
          text: `举家暂避战火耗费 ${fleeCost.toLocaleString()} ${CURRENCY.symbol}，全家人安然无恙。`,
        };
      }
      return {
        optionId: 'watch',
        outcomeVariant: 'safe',
        coins: 0,
        health: 0,
        reputation: 0,
        score: SCORE_SAFE,
        succeeded: null,
        text: '你留在城中静待局势平息，没有卷入战火。',
      };

    case 'revolution_1905':
      if (optionId === 'join_revolt') {
        if (rng() < 0.2) {
          return {
            optionId,
            outcomeVariant: 'success',
            coins: 0,
            health: 0,
            reputation: 8,
            score: SCORE_RISK_SUCCESS,
            succeeded: true,
            text: '你在军警合围前巧妙掩护同伴撤离，民间口耳相传，声望 +8。',
          };
        }
        return {
          optionId,
          outcomeVariant: 'fail_jail',
          coins: 0,
          health: 0,
          reputation: 0,
          score: SCORE_RISK_FAILURE,
          succeeded: false,
          jail: { crime: CRIME_REVOLUTION_1905, months: 6 },
          text: '起义很快遭到清剿，你被巡捕缉拿归案，入狱 6 个月。',
        };
      }
      return {
        optionId: 'watch',
        outcomeVariant: 'safe',
        coins: 0,
        health: 0,
        reputation: 0,
        score: SCORE_SAFE,
        succeeded: null,
        text: '你按兵不动，目睹了又一次起义在枪声中沉寂。',
      };

    case 'ww1_conscription_1914':
      if (optionId === 'enlist') {
        return {
          optionId,
          outcomeVariant: 'safe',
          coins: 0,
          health: 0,
          reputation: 0,
          score: SCORE_SAFE,
          succeeded: null,
          startMilitaryService: WW1_SERVICE_MONTHS,
          text: `你应征入伍编入卡罗尼亚仆从军，须服役 ${WW1_SERVICE_MONTHS} 个月，期间无法工作。`,
        };
      }
      if (optionId === 'exempt') {
        if (EXEMPT_FREE_CLASSES.has(ctx.classId)) {
          return {
            optionId,
            outcomeVariant: 'exempt_free',
            coins: 0,
            health: 0,
            reputation: 0,
            score: SCORE_SAFE,
            succeeded: null,
            text: '你凭贵族与宗室身份免除了兵役，留在后方照常度日。',
          };
        }
        return {
          optionId,
          outcomeVariant: 'exempt_paid',
          coins: -WW1_EXEMPT_FEE,
          health: 0,
          reputation: 0,
          score: SCORE_SAFE,
          succeeded: null,
          text: `你缴纳 ${WW1_EXEMPT_FEE.toLocaleString()} ${CURRENCY.symbol} 买通兵役署官员，获准免服兵役。`,
        };
      }
      return {
        optionId: 'evade',
        outcomeVariant: 'safe',
        coins: 0,
        health: 0,
        reputation: WW1_EVADE_REP_PENALTY,
        score: SCORE_RISK_FAILURE,
        succeeded: null,
        criminalRecord: { crime: CRIME_DRAFT_EVASION },
        text: '你藏匿乡间躲过征召，但被官府通缉记入逃役前科（10 年），声望 -3。',
      };

    case 'independence_1917':
      if (optionId === 'support_eagle') {
        return {
          optionId,
          outcomeVariant: 'safe',
          coins: 0,
          health: 0,
          reputation: 3,
          score: SCORE_SAFE,
          succeeded: null,
          text: '你公开表态支持神鹰军维持秩序，在民族派人士中赢得声望 +3。',
        };
      }
      if (optionId === 'support_soviet') {
        return {
          optionId,
          outcomeVariant: 'safe',
          coins: 0,
          health: 0,
          reputation: 3,
          score: SCORE_SAFE,
          succeeded: null,
          text: '你声援工人苏维埃主张变革，在底层工农中赢得声望 +3。',
        };
      }
      return {
        optionId: 'neutral',
        outcomeVariant: 'safe',
        coins: 0,
        health: 0,
        reputation: 0,
        score: SCORE_SAFE,
        succeeded: null,
        text: '乱世割据之下你选择保持中立，暂不站队任何一方。',
      };

    default:
      return null;
  }
};

// ---------- 服役状态与月度结算 ----------

/** 创建卡罗尼亚仆从军服役状态 */
export const createMilitaryService = (
  eventId: string,
  startYear: number,
  startMonth: number,
  totalMonths = WW1_SERVICE_MONTHS,
): MilitaryServiceState => ({
  eventId,
  totalMonths,
  monthsLeft: totalMonths,
  startYear,
  startMonth,
});

/** 校验并规范化存档中的兵役状态对象 */
export const parseMilitaryService = (raw: unknown): MilitaryServiceState | null => {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const s = raw as Partial<MilitaryServiceState>;
  if (typeof s.eventId !== 'string' || typeof s.monthsLeft !== 'number' || s.monthsLeft <= 0) {
    return null;
  }
  return {
    eventId: s.eventId,
    totalMonths: typeof s.totalMonths === 'number' && s.totalMonths > 0 ? Math.ceil(s.totalMonths) : Math.ceil(s.monthsLeft),
    monthsLeft: Math.ceil(s.monthsLeft),
    startYear: typeof s.startYear === 'number' ? s.startYear : 1914,
    startMonth: typeof s.startMonth === 'number' ? s.startMonth : 11,
  };
};

/** 从本地存储读取当前兵役状态 */
export const loadMilitaryService = (): MilitaryServiceState | null =>
  parseMilitaryService(loadStored<unknown>(MILITARY_SERVICE_KEY, null));

/** 将当前兵役状态写入本地存储 */
export const saveMilitaryService = (service: MilitaryServiceState | null): void => {
  saveStored(MILITARY_SERVICE_KEY, service);
};

/** 判断当家人目前是否正在前线服役 */
export const isInMilitaryService = (): boolean => loadMilitaryService() !== null;

/** 每月推进服役进度；满期时返回退伍犒赏、声望与授勋判定 */
export const serveMilitaryMonth = (
  service: MilitaryServiceState,
  rng: () => number = Math.random,
): {
  service: MilitaryServiceState | null;
  discharged: boolean;
  rewardCoins: number;
  rewardRep: number;
  medalAwarded: boolean;
} => {
  const left = service.monthsLeft - 1;
  if (left > 0) {
    return {
      service: { ...service, monthsLeft: left },
      discharged: false,
      rewardCoins: 0,
      rewardRep: 0,
      medalAwarded: false,
    };
  }
  return {
    service: null,
    discharged: true,
    rewardCoins: WW1_SERVICE_REWARD_COINS,
    rewardRep: WW1_SERVICE_REWARD_REP,
    medalAwarded: rng() < WW1_SERVICE_MEDAL_CHANCE,
  };
};

// ---------- 历史大事件档案读写 ----------

/** 校验并过滤存档中的历史大事件时间线记录 */
export const parseHistoricalRecords = (raw: unknown): HistoricalEventRecord[] => {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter(
    (item): item is HistoricalEventRecord =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as HistoricalEventRecord).eventId === 'string' &&
      typeof (item as HistoricalEventRecord).year === 'number' &&
      typeof (item as HistoricalEventRecord).month === 'number',
  );
};

/** 从本地存储读取历史大事件时间线记录 */
export const loadHistoricalRecords = (): HistoricalEventRecord[] =>
  parseHistoricalRecords(loadStored<unknown>(HISTORICAL_EVENTS_KEY, []));

/** 将历史大事件时间线记录写入本地存储 */
export const saveHistoricalRecords = (records: HistoricalEventRecord[]): void => {
  saveStored(HISTORICAL_EVENTS_KEY, records);
};

/** 写入或更新某件历史大事件的档案记录（同一 eventId 保持唯一） */
export const upsertHistoricalRecord = (
  records: readonly HistoricalEventRecord[],
  nextRecord: HistoricalEventRecord,
): HistoricalEventRecord[] => {
  const filtered = records.filter((r) => r.eventId !== nextRecord.eventId);
  return [...filtered, nextRecord].sort((a, b) => a.year - b.year || a.month - b.month);
};

/** 返回下一个尚未触发的历史大事件（用于时间线年份预告） */
export const nextUpcomingHistoricalEvent = (
  year: number,
  month: number,
  records: readonly HistoricalEventRecord[],
  pendingDefIds: readonly string[] = [],
): HistoricalEventDef | null => {
  const seen = new Set([...records.map((r) => r.eventId), ...pendingDefIds]);
  const nowIndex = year * 12 + month;
  return (
    HISTORICAL_EVENTS.find((ev) => !seen.has(ev.id) && ev.year * 12 + ev.month > nowIndex) ?? null
  );
};

// ---------- 本地化文本解析 ----------

const OPTION_REQUIRED_AMOUNT: Readonly<Record<string, number>> = {
  'gnatis_1878:boycott': GNATIS_BOYCOTT_COST,
  'gnatis_1878:fund_society': GNATIS_FUND_COST,
  'eagle_uprising_1880:fund_uprising': EAGLE_FUND_COST,
  'ww1_conscription_1914:exempt': WW1_EXEMPT_FEE,
};

/** 返回当前语言下的历史大事件标题、报纸头条、正文与摘要 */
export const historicalEventText = (
  def: HistoricalEventDef,
): { title: string; headline: string; desc: string; summary: string } => {
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const base = `movement:events.${def.id}`;
  return {
    title: translate(`${base}.title`, { defaultValue: def.title }),
    headline: translate(`${base}.headline`, { defaultValue: def.headline }),
    desc: translate(`${base}.desc`, { defaultValue: def.desc }),
    summary: translate(`${base}.summary`, { defaultValue: def.summary }),
  };
};

/** 返回当前语言下的历史大事件选项标签与风险提示 */
export const historicalOptionText = (
  def: HistoricalEventDef,
  option: HistoricalOption,
): { label: string; hint: string } => {
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const variant = option.special === 'noble_free' ? 'exempt_free' : option.id;
  const base = `movement:events.${def.id}.options.${variant}`;
  const params = {
    symbol: CURRENCY.symbol,
    months: WW1_SERVICE_MONTHS,
    amount: (option.requires ?? 0).toLocaleString(),
  };
  return {
    label: translate(`${base}.label`, { ...params, defaultValue: option.label }),
    hint: translate(`${base}.hint`, { ...params, defaultValue: option.hint }),
  };
};

/** 按事件定义、选项 ID 与结算变体解析已记录选项的当前语言标签（供日志与时间线复用） */
export const historicalOptionLabelById = (
  def: HistoricalEventDef,
  optionId: string,
  outcomeVariant?: string,
  symbol = CURRENCY.symbol,
): string => {
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const optKey = outcomeVariant === 'exempt_free' ? 'exempt_free' : optionId;
  const requiredAmount = optKey === 'exempt_free' ? 0 : OPTION_REQUIRED_AMOUNT[`${def.id}:${optionId}`] ?? 0;
  return translate(`movement:events.${def.id}.options.${optKey}.label`, {
    symbol,
    months: WW1_SERVICE_MONTHS,
    amount: requiredAmount.toLocaleString(),
    defaultValue: optionId,
  });
};

/** 返回当前语言下的历史大事件结算结果叙述 */
export const historicalResultText = (
  def: HistoricalEventDef,
  optionId: string,
  outcomeVariant: string,
  fallback: string,
  extraAmount?: number,
): string => {
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const key = `movement:events.${def.id}.results.${optionId}_${outcomeVariant}`;
  return translate(key, {
    symbol: CURRENCY.symbol,
    months: WW1_SERVICE_MONTHS,
    amount: (extraAmount ?? 0).toLocaleString(),
    defaultValue: fallback,
  });
};

/** 返回当前语言下的历史大事件非交互新闻纪事文案 */
export const historicalNewsText = (
  def: HistoricalEventDef,
  reason: 'news' | 'underage' | 'in_prison' | 'not_conscripted' | 'already_serving' | 'regime_change',
): string => {
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const eventSummary = historicalEventText(def).summary;
  if (reason === 'news' || reason === 'regime_change') {
    return eventSummary;
  }
  return translate(`movement:newsNotes.${reason}`, { summary: eventSummary, defaultValue: eventSummary });
};

/** 返回当前语言下的服役中拦截提示 */
export const militaryBlockText = (): string => i18n.t('movement:military.blocked');

/** 返回当前语言下的服役状态职业名 */
export const militaryOccupationLabel = (): string => i18n.t('movement:military.occupation');
