import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_LANGUAGE, changeLanguage } from '../i18n';
import {
  HISTORICAL_VISAS,
  TravelLog,
  calculateVisaExpiry,
  checkVisaApplication,
  consumeVisaEntry,
  createIssuedVisa,
  filterAndSortCountryVisas,
  filterCountryVisaGroups,
  groupVisasByCountry,
  migrateTravelLogs,
  resolveTravelOutcome,
  travelLogDisplay,
} from './visa';

describe('签证目录筛选、申办校验、签发有效期与出境消耗', () => {
  const ukVisa = HISTORICAL_VISAS.find((v) => v.id === 'gbr_london')!;
  const usVisa = HISTORICAL_VISAS.find((v) => v.id === 'usa_ny')!;

  it('按国家代码分组并支持按国家或签证类型关键字搜索和排序', () => {
    const groups = groupVisasByCountry(HISTORICAL_VISAS);
    expect(groups.length).toBeGreaterThan(10);

    const matched = filterCountryVisaGroups(groups, 'USA');
    expect(matched.map((g) => g.countryCode)).toEqual(['USA']);

    const sorted = filterAndSortCountryVisas([usVisa, ukVisa], 'all', 'cost_asc');
    expect(sorted.map((v) => v.id)).toEqual(['gbr_london', 'usa_ny']);

    const studyOnly = filterAndSortCountryVisas([usVisa, ukVisa], 'study', 'default');
    expect(studyOnly.map((v) => v.id)).toEqual(['gbr_london']);
  });

  it('准确计算签证跨年与年末边界的有效期', () => {
    expect(calculateVisaExpiry(1870, 12, 12)).toEqual({ expireYear: 1871, expireMonth: 12 });
    expect(calculateVisaExpiry(1870, 6, 6)).toEqual({ expireYear: 1870, expireMonth: 12 });
    expect(calculateVisaExpiry(1870, 10, 24)).toEqual({ expireYear: 1872, expireMonth: 10 });
  });

  it('校验申办前置条件：无护照、重复持有、规费不足与验资不足均被拦截', () => {
    expect(
      checkVisaApplication(ukVisa, { passportIssued: false, issuedVisas: [], coins: 50000, isExpedited: false }),
    ).toEqual({ ok: false, reason: 'no_passport' });

    const held = createIssuedVisa(ukVisa, 1875, 4, 'v1');
    expect(
      checkVisaApplication(ukVisa, { passportIssued: true, issuedVisas: [held], coins: 50000, isExpedited: false }),
    ).toEqual({ ok: false, reason: 'already_held', existing: held });

    expect(
      checkVisaApplication(ukVisa, { passportIssued: true, issuedVisas: [], coins: 1500, isExpedited: true }),
    ).toEqual({ ok: false, reason: 'insufficient_cost', totalCost: 1700, expediteFee: 500 });

    expect(
      checkVisaApplication(ukVisa, { passportIssued: true, issuedVisas: [], coins: 2000, isExpedited: false }),
    ).toEqual({ ok: false, reason: 'insufficient_assets', minAssets: 4000 });

    expect(
      checkVisaApplication(ukVisa, { passportIssued: true, issuedVisas: [], coins: 5000, isExpedited: true }),
    ).toEqual({ ok: true, totalCost: 1700 });
  });

  it('投资签赋予 99 次入境、普通签赋予 5 次，消耗至 0 次自动转为失效并生成游历日志', () => {
    const inv = createIssuedVisa(usVisa, 1875, 1, 'v_inv');
    expect(inv.entriesRemaining).toBe(99);

    let list = [createIssuedVisa(ukVisa, 1875, 1, 'v_uk')];
    expect(list[0].entriesRemaining).toBe(5);
    for (let i = 0; i < 4; i++) {
      list = consumeVisaEntry(list, 'v_uk');
      expect(list[0].status).toBe('valid');
    }
    list = consumeVisaEntry(list, 'v_uk');
    expect(list[0].entriesRemaining).toBe(0);
    expect(list[0].status).toBe('expired');

    const outcome = resolveTravelOutcome(inv, 1876, 8, 'log_1', () => 0);
    expect(outcome.gainCoins).toBeGreaterThan(0);
    expect(outcome.gainHealth).toBeGreaterThan(0);
    expect(outcome.log.countryCode).toBe('USA');
    expect(outcome.log.visaId).toBe('usa_ny');
    expect(outcome.log.stampColor).toBe('#eab308');
  });
});

describe('出境游历记录旧存档迁移与多语言回译', () => {
  afterEach(async () => {
    await changeLanguage(DEFAULT_LANGUAGE);
  });

  it('缺少 storyIdx、gainCoins、gainHealth 与 visaId 的旧游历记录自动迁移并实时回译', async () => {
    const legacyLog: TravelLog = {
      id: 'legacy_travel_1',
      country: '大英帝国',
      countryCode: 'GBR',
      destination: '大英帝国 · 出境游历考察',
      year: 1874,
      month: 5,
      eventType: '伦敦金融城与皇家学会深造签',
      story: '在伦敦证券交易所与巴林银行代表共进下午茶，签下大宗高精蒸汽精密机件出口大单。',
      rewardText: '贸易与学术酬金 +3200 ₽，见闻广博，体魄 +10',
      stampColor: '#8b5cf6',
    };

    const migrated = migrateTravelLogs([legacyLog]);
    expect(migrated.changed).toBe(true);
    expect(migrated.logs[0]).toMatchObject({
      visaId: 'gbr_london',
      storyIdx: 0,
      gainCoins: 3200,
      gainHealth: 10,
    });

    await changeLanguage('en');
    const enDisplay = travelLogDisplay(migrated.logs[0]);
    expect(enDisplay.destination).not.toMatch(/[\u4e00-\u9fff]/);
    expect(enDisplay.story).not.toMatch(/[\u4e00-\u9fff]/);
    expect(enDisplay.rewardText).toContain('3200');
    expect(enDisplay.rewardText).not.toMatch(/[\u4e00-\u9fff]/);
    expect(enDisplay.eventType).not.toMatch(/[\u4e00-\u9fff]/);

    await changeLanguage('zh-TW');
    const twDisplay = travelLogDisplay(migrated.logs[0]);
    expect(twDisplay.destination).toContain('大英帝國');
    expect(twDisplay.story).toContain('倫敦證券交易所');
  });

  it('兼容英文日本游历奖励文本解析，避免将健康值误识别为金币', () => {
    const jpnLegacy: TravelLog = {
      id: 'legacy_jpn_en',
      country: 'Empire of Japan',
      countryCode: 'JPN',
      destination: 'Empire of Japan · Overseas Journey',
      year: 1875,
      month: 9,
      eventType: 'Meiji Commerce & Heritage Visa',
      story: 'Custom unindexed story text',
      rewardText: 'Health surged +35, Eastern curios profit +2200 ₽',
      stampColor: '#3b82f6',
    };
    const migrated = migrateTravelLogs([jpnLegacy]);
    expect(migrated.logs[0].gainHealth).toBe(35);
    expect(migrated.logs[0].gainCoins).toBe(2200);
  });
});
