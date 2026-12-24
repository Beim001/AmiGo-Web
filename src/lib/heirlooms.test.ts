import { describe, expect, it } from 'vitest';
import {
  CONSIGN_COMMISSION,
  CONSIGN_MAX_RATIO,
  CONSIGN_MIN_RATIO,
  CURIOS,
  HEIRLOOMS,
  HEIRLOOM_REPUTATION,
  LOTS_PER_AUCTION,
  VALENTINE_ANCESTRAL_IDS,
  consignHeirloom,
  curiosValue,
  generateAuction,
  heirloomFutureStoryText,
  heirloomReputationOf,
  heirloomSourceForEvent,
  heirloomText,
  isSellableHeirloom,
} from './heirlooms';
import {
  INITIAL_FAMILY_STATE,
  addCurio,
  addHeirloom,
  buildFamilyMembers,
  getConsignedHeirloomIds,
  getCurios,
  getHeirlooms,
  removeHeirloom,
  succeed,
} from './family';
import { SIM_EVENTS, optionBlocked, resolveOption } from './simEvents';

describe('传家宝目录、品质声望与委托拍卖规则', () => {
  it('可拍卖传家宝池包含 15 件，新增机遇传家宝均有对应推演事件与非空由来', () => {
    const auctionable = HEIRLOOMS.filter((h) => h.auctionable);
    expect(auctionable).toHaveLength(15);

    const opportunityHeirloomIds = [
      'kin_locket',
      'cellar_goblet',
      'caravan_astrolabe',
      'zhanguo_shuyi',
      'zhanguo_old_aminoac',
      'dongtu_architecture',
      'yuantian_scripture',
    ];
    for (const id of opportunityHeirloomIds) {
      expect(HEIRLOOMS.some((h) => h.id === id && !h.auctionable)).toBe(true);
    }

    const opportunityEventIds = [
      'kin_legacy',
      'house_cache',
      'caravan_trade',
      'zhanguo_shuyi_find',
      'zhanguo_aminoac_find',
      'dongtu_manual_find',
      'yuantian_scripture_find',
    ];
    for (const eventId of opportunityEventIds) {
      expect(SIM_EVENTS.some((ev) => ev.id === eventId)).toBe(true);
    }

    for (const item of HEIRLOOMS) {
      expect(item.origin.trim().length, `origin missing for ${item.id}`).toBeGreaterThan(0);
      expect(heirloomText(item.id).origin.trim().length, `localized origin missing for ${item.id}`).toBeGreaterThan(0);
    }
  });

  it('两版《战国传》附带阿米联邦共和国献宝剧情预告，且新典籍售出后可回流拍卖池', () => {
    for (const id of ['zhanguo_shuyi', 'zhanguo_old_aminoac']) {
      expect(heirloomFutureStoryText(id)).toContain('献宝');
      expect(isSellableHeirloom(id)).toBe(true);
    }
    expect(heirloomFutureStoryText('dongtu_architecture')).toBeNull();
    expect(heirloomFutureStoryText('yuantian_scripture')).toBeNull();

    const allAuctionableIds = HEIRLOOMS.filter((h) => h.auctionable).map((h) => h.id);
    const reflowAuction = generateAuction(1885, 4, allAuctionableIds, true, () => 0, ['zhanguo_shuyi']);
    expect(reflowAuction.lots[0].heirloomId).toBe('zhanguo_shuyi');
    expect(reflowAuction.lots[0].isCurio).toBeUndefined();
  });

  it('4 个典籍机遇事件满足门槛筛选、防重复获取与成功结算规则', () => {
    const cases = [
      { eventId: 'zhanguo_shuyi_find', heirloomId: 'zhanguo_shuyi', minAge: 20, cost: 30000, source: '古籍秘阁' },
      { eventId: 'zhanguo_aminoac_find', heirloomId: 'zhanguo_old_aminoac', minAge: 18, cost: 15000, source: '修道院藏书' },
      { eventId: 'dongtu_manual_find', heirloomId: 'dongtu_architecture', minAge: 18, cost: 12000, source: '教堂修缮' },
      { eventId: 'yuantian_scripture_find', heirloomId: 'yuantian_scripture', minAge: 20, cost: 25000, source: '深山访古' },
    ];

    for (const c of cases) {
      const def = SIM_EVENTS.find((ev) => ev.id === c.eventId);
      expect(def).toBeDefined();
      const baseCtx = { age: c.minAge, classId: 'commoner', employed: true, coins: c.cost, hasChildren: false, ownedHeirlooms: [] as string[] };
      expect(def!.when(baseCtx)).toBe(true);
      expect(def!.when({ ...baseCtx, age: c.minAge - 1 })).toBe(false);
      expect(def!.when({ ...baseCtx, coins: c.cost - 1 })).toBe(false);
      expect(def!.when({ ...baseCtx, ownedHeirlooms: [c.heirloomId] })).toBe(false);

      const risky = def!.options[1];
      expect(optionBlocked(risky, c.cost - 1)).not.toBeNull();
      expect(optionBlocked(risky, c.cost)).toBeNull();

      const success = resolveOption(risky, () => 0);
      expect(success.succeeded).toBe(true);
      expect(success.coins).toBe(-c.cost);
      expect(success.heirloom).toBe(c.heirloomId);

      const failure = resolveOption(risky, () => 0.99);
      expect(failure.succeeded).toBe(false);
      expect(failure.coins).toBe(-c.cost);
      expect(failure.heirloom).toBeUndefined();

      expect(heirloomSourceForEvent(c.eventId)).toBe(c.source);
    }
  });

  it('按品质提供对应声望加成，瓦伦丁祖传三件不可出售', () => {
    expect(HEIRLOOM_REPUTATION).toEqual({ 普通: 1, 稀有: 2, 史诗: 4, 传说: 8 });
    expect(heirloomReputationOf('amber_necklace')).toBe(1);
    expect(heirloomReputationOf('persian_vase')).toBe(2);
    expect(heirloomReputationOf('khan_sword')).toBe(4);
    expect(heirloomReputationOf('royal_crown_jewel')).toBe(8);

    for (const id of VALENTINE_ANCESTRAL_IDS) {
      expect(isSellableHeirloom(id)).toBe(false);
      expect(consignHeirloom(id)).toEqual({ ok: false, reason: 'ancestral' });
    }
    expect(isSellableHeirloom('persian_vase')).toBe(true);
    expect(isSellableHeirloom('army_medal')).toBe(true);
    expect(consignHeirloom('unknown_id')).toEqual({ ok: false, reason: 'not_found' });
  });

  it('委托拍卖按估价 70%–110% 成交并扣除 10% 佣金', () => {
    const target = HEIRLOOMS.find((h) => h.id === 'persian_vase')!;
    const minRes = consignHeirloom(target.id, () => 0);
    expect(minRes.ok).toBe(true);
    if (minRes.ok) {
      const expectedHammer = Math.round(target.value * CONSIGN_MIN_RATIO);
      const expectedFee = Math.round(expectedHammer * CONSIGN_COMMISSION);
      expect(minRes.hammerPrice).toBe(expectedHammer);
      expect(minRes.commission).toBe(expectedFee);
      expect(minRes.netProceeds).toBe(expectedHammer - expectedFee);
      expect(minRes.reputationLoss).toBe(HEIRLOOM_REPUTATION[target.quality]);
    }

    const maxRes = consignHeirloom(target.id, () => 1);
    expect(maxRes.ok).toBe(true);
    if (maxRes.ok) {
      const expectedHammer = Math.round(target.value * CONSIGN_MAX_RATIO);
      expect(maxRes.hammerPrice).toBe(expectedHammer);
      expect(maxRes.netProceeds).toBe(expectedHammer - Math.round(expectedHammer * CONSIGN_COMMISSION));
    }
  });

  it('拍卖池拍空时以普通古玩补足 3 件，售出的机遇传家宝可回流拍卖池', () => {
    const allAuctionableIds = HEIRLOOMS.filter((h) => h.auctionable).map((h) => h.id);

    const curioAuction = generateAuction(1880, 5, allAuctionableIds, true, () => 0.2);
    expect(curioAuction.lots).toHaveLength(LOTS_PER_AUCTION);
    expect(curioAuction.lots.every((lot) => lot.isCurio)).toBe(true);
    expect(curioAuction.lots.every((lot) => CURIOS.some((c) => c.id === lot.heirloomId))).toBe(true);

    const reflowAuction = generateAuction(1880, 6, allAuctionableIds, true, () => 0, ['army_medal']);
    expect(reflowAuction.lots).toHaveLength(LOTS_PER_AUCTION);
    expect(reflowAuction.lots[0].heirloomId).toBe('army_medal');
    expect(reflowAuction.lots[0].isCurio).toBeUndefined();
    expect(reflowAuction.lots[1].isCurio).toBe(true);
    expect(reflowAuction.lots[2].isCurio).toBe(true);
  });

  it('移出传家宝记入回流池、再次获得移出回流池，且传承时保留传家宝、古玩与回流池', () => {
    let fam = addHeirloom(INITIAL_FAMILY_STATE, {
      id: 'army_medal',
      source: '参军',
      year: 1875,
      month: 3,
    });
    fam = removeHeirloom(fam, 'army_medal');
    expect(getHeirlooms(fam).some((h) => h.id === 'army_medal')).toBe(false);
    expect(getConsignedHeirloomIds(fam)).toContain('army_medal');

    fam = addCurio(fam, {
      uid: 'c1',
      id: 'curio_clock',
      year: 1876,
      month: 4,
      paid: 45000,
      value: 58000,
    });
    expect(getCurios(fam)).toHaveLength(1);
    expect(curiosValue(getCurios(fam))).toBe(58000);

    // 传承时保留传家宝、古玩与回流池
    const famWithChild = {
      ...fam,
      children: [{ id: 'child_1', name: '安东·瓦伦丁', gender: '男' as const, birthYear: 1860, birthMonth: 1 }],
    };
    const members = buildFamilyMembers(famWithChild, {
      playerName: '主角·瓦伦丁',
      playerGender: '男',
      playerAge: 45,
      playerOccupation: '工程师',
      gameYear: 1880,
      gameMonth: 1,
    });
    const next = succeed(
      famWithChild,
      members,
      'child_1',
      { name: '主角·瓦伦丁', gender: '男', age: 45, occupation: '工程师' },
      1880,
      1,
    );
    expect(getHeirlooms(next.state)).toEqual(getHeirlooms(fam));
    expect(getCurios(next.state)).toEqual(getCurios(fam));
    expect(getConsignedHeirloomIds(next.state)).toContain('army_medal');

    // 重新拍回后移出回流池
    const rebought = addHeirloom(next.state, {
      id: 'army_medal',
      source: '拍卖会',
      year: 1882,
      month: 2,
    });
    expect(getHeirlooms(rebought).some((h) => h.id === 'army_medal')).toBe(true);
    expect(getConsignedHeirloomIds(rebought)).not.toContain('army_medal');
  });
});
