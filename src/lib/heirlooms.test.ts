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
  heirloomReputationOf,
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
import { SIM_EVENTS } from './simEvents';

describe('传家宝目录、品质声望与委托拍卖规则', () => {
  it('可拍卖传家宝池包含 15 件，并新增 3 件机遇事件传家宝', () => {
    const auctionable = HEIRLOOMS.filter((h) => h.auctionable);
    expect(auctionable).toHaveLength(15);

    for (const id of ['kin_locket', 'cellar_goblet', 'caravan_astrolabe']) {
      expect(HEIRLOOMS.some((h) => h.id === id && !h.auctionable)).toBe(true);
    }
    for (const eventId of ['kin_legacy', 'house_cache', 'caravan_trade']) {
      expect(SIM_EVENTS.some((ev) => ev.id === eventId)).toBe(true);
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
