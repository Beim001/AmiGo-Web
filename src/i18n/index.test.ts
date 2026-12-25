import { afterEach, describe, expect, it } from 'vitest';
import i18n, { DEFAULT_LANGUAGE, LANGUAGES, changeLanguage, currencyName, genderLabel, seasonText } from './index';
import { ACHIEVEMENTS, achievementText } from '../lib/achievements';
import { DISEASES, antibodyNames, diseaseLabel } from '../lib/disease';
import { BANK_LIST, RATE_EVENTS, bankText, bankTxText, rateEventText } from '../lib/bank';
import { CURRENCIES } from '../data/currencies';
import { SEASONS } from '../data/seasons';
import { CLOTHING, clothingText } from '../data/clothing';
import { rarityLabel } from '../lib/gacha';
import { CHILD_JOBS, SOCIAL_CLASSES, childJobText, classLabel, idleOccupationLabel } from '../lib/lineage';
import { reputationLevelLabel } from '../lib/reputation';
import { TRAITS, traitText } from '../lib/traits';
import { APPEARANCE_PARTS, appearanceOptionLabel, appearancePartLabel } from '../lib/appearance';
import { GIFTS, TASTES, giftQualityLabel, giftTasteLabel, giftText } from '../lib/gifts';
import { CURIOS, HEIRLOOMS, SIM_EVENT_HEIRLOOM_SOURCES, curioText, heirloomFutureStoryText, heirloomQualityLabel, heirloomSourceLabel, heirloomText } from '../lib/heirlooms';
import { SIM_EVENTS, resolveOption, simEventText, simOptionText, simResultText } from '../lib/simEvents';
import { FUTURE_WELFARE, RELIEFS, futureWelfareText, reliefBlocked, reliefText } from '../lib/welfare';
import { barredJobCategoryLabel, crimeLabel, prisonBlockText } from '../lib/prison';
import { appealCase, courtCaseText, suitCase } from '../lib/court';
import { LICENSES, VEHICLES, licenseName, vehicleKindLabel, vehicleText } from '../lib/vehicles';
import { LEISURES, betBlocked, compete, competeBlocked, contendersFor, leisureText } from '../lib/leisure';
import { INITIAL_NEWS, INITIAL_STOCKS, NEWS_TEMPLATES, findFinanceBackground, sectorLabel, stockNewsText, stockText, tradeLogText } from '../lib/stockMarket';
import { JOB_POSITIONS, companyText, getCompanyInfo, jobCategoryLabel, jobText } from '../components/JobModal';
import { HOUSING_MARKET_PROPERTIES, propertyCategoryLabel, propertyText } from '../components/HousingModal';
import { CREDIT_SECTIONS, creditSectionTitle, creditsHeadline, creditsIntro } from '../data/credits';
import { generationLabelLocalized, relationLabel } from '../lib/kinship';
import { chronicleLocalized, guardianNameLabel, kinOccupationLabel, memberDescLocalized, memberParentsLocalized, memberStatusLabel, memberTagLabel } from '../lib/familyDisplay';
import { ANCESTRAL_CHRONICLES, INITIAL_FAMILY_STATE, VALENTINE_MEMBERS, adoptionBlocked } from '../lib/family';
import { ORPHANAGE_NAME, monthlyGuardianship } from '../lib/guardianship';
import { validatePlayerName, validationCategoryLabel } from '../utils/sensitiveWords';
import { zhCN } from './locales/zh-CN';
import { zhTW } from './locales/zh-TW';
import { en } from './locales/en';

type NestedRecord = Record<string, unknown>;

const flattenEntries = (obj: NestedRecord, prefix = ''): Record<string, string> => {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      result[fullKey] = value;
    } else if (value && typeof value === 'object') {
      Object.assign(result, flattenEntries(value as NestedRecord, fullKey));
    }
  }
  return result;
};

const extractMatches = (text: string, pattern: RegExp): string[] => {
  return [...text.matchAll(pattern)].map((m) => m[0]).sort();
};

const baseFlat = flattenEntries(zhCN as unknown as NestedRecord);
const baseKeys = Object.keys(baseFlat).sort();
// 英文中部分中文量词（如「3 人」里的「人」）无需对应单位词
const ALLOW_EMPTY_IN_EN = new Set(['role.stats.childrenUnit']);

describe('多语言资源完整性', () => {
  const bundles = [
    { code: 'zh-TW', bundle: zhTW },
    { code: 'en', bundle: en },
  ] as const;

  for (const { code, bundle } of bundles) {
    it(`${code} 与 zh-CN 的命名空间、键名、插值占位符和标签完全一致`, () => {
      const flat = flattenEntries(bundle as unknown as NestedRecord);
      expect(Object.keys(flat).sort()).toEqual(baseKeys);

      for (const key of baseKeys) {
        const expected = baseFlat[key];
        const actual = flat[key];
        expect(actual, `${code} -> ${key}`).toBeTypeOf('string');
        if (expected.length > 0 && !(code === 'en' && ALLOW_EMPTY_IN_EN.has(key))) {
          expect(actual.length, `${code} -> ${key} 不应为空`).toBeGreaterThan(0);
        }
        expect(extractMatches(actual, /\{\{[^}]+\}\}/g), `${code} -> ${key} 插值变量不匹配`).toEqual(
          extractMatches(expected, /\{\{[^}]+\}\}/g),
        );
        expect(extractMatches(actual, /\$t\([^)]+\)/g), `${code} -> ${key} 嵌套翻译引用不匹配`).toEqual(
          extractMatches(expected, /\$t\([^)]+\)/g),
        );
        expect(extractMatches(actual, /<\/?[a-zA-Z]+\s*\/?>/g), `${code} -> ${key} Trans 标签不匹配`).toEqual(
          extractMatches(expected, /<\/?[a-zA-Z]+\s*\/?>/g),
        );
      }
    });
  }

  it('en 语言包不包含残留中文字符', () => {
    const enFlat = flattenEntries(en as unknown as NestedRecord);
    const leaked = Object.entries(enFlat).filter(([, value]) => /[\u4e00-\u9fff]/.test(value));
    expect(leaked).toEqual([]);
  });

  it('LANGUAGES 注册了简体中文、繁体中文与英文', () => {
    expect(LANGUAGES.map((l) => l.code)).toEqual(['zh-CN', 'zh-TW', 'en']);
  });
});

describe('语言切换与页面元数据同步', () => {
  afterEach(async () => {
    await changeLanguage(DEFAULT_LANGUAGE);
    localStorage.clear();
  });

  it('切换语言后同步更新 i18n、localStorage、html lang 与页面标题', async () => {
    await changeLanguage('en');
    expect(i18n.resolvedLanguage).toBe('en');
    expect(localStorage.getItem('ui_language')).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe(en.common.pageTitle);
    expect(i18n.t('nav:mine')).toBe('Profile');
    expect(i18n.t('profile:settings.language')).toBe('Interface Language');

    await changeLanguage('zh-TW');
    expect(i18n.resolvedLanguage).toBe('zh-TW');
    expect(localStorage.getItem('ui_language')).toBe('zh-TW');
    expect(document.documentElement.lang).toBe('zh-TW');
    expect(document.title).toBe(zhTW.common.pageTitle);
    expect(i18n.t('profile:settings.language')).toBe('介面語言');

    await changeLanguage('zh-CN');
    expect(i18n.resolvedLanguage).toBe('zh-CN');
    expect(document.documentElement.lang).toBe('zh-CN');
    expect(document.title).toBe(zhCN.common.pageTitle);
  });

  it('全部成就与疾病名称随语言切换正确本地化', async () => {
    await changeLanguage('en');
    for (const ach of ACHIEVEMENTS) {
      const text = achievementText(ach);
      expect(text.title, `en achievement ${ach.id}`).not.toMatch(/[\u4e00-\u9fff]/);
      expect(text.desc, `en achievement ${ach.id}`).not.toMatch(/[\u4e00-\u9fff]/);
    }
    for (const d of DISEASES) {
      expect(diseaseLabel(d.id), `en disease ${d.id}`).not.toMatch(/[\u4e00-\u9fff]/);
    }
    expect(antibodyNames(['smallpox', 'typhoid'])).toEqual(['Smallpox', 'Typhoid Fever']);

    await changeLanguage('zh-TW');
    expect(achievementText(ACHIEVEMENTS[0]).title).toBe('呱呱墜地');
    expect(diseaseLabel('typhoid')).toBe('傷寒');
    expect(antibodyNames(['cholera', 'tuberculosis'])).toEqual(['霍亂', '肺結核']);
  });

  it('第一阶段全部核心数据与银行、性别、推演事件随语言切换无中文泄漏', async () => {
    await changeLanguage('en');
    const cjk = /[\u4e00-\u9fff]/;

    expect(genderLabel('男')).toBe('Male');
    expect(genderLabel('女')).toBe('Female');
    for (const cur of Object.values(CURRENCIES)) {
      expect(currencyName(cur), `en currency ${cur.id}`).not.toMatch(cjk);
    }
    for (const s of SEASONS) {
      expect(seasonText(s).name).not.toMatch(cjk);
      expect(seasonText(s).desc).not.toMatch(cjk);
    }
    for (const b of BANK_LIST) {
      const bt = bankText(b);
      expect(bt.name, `en bank ${b.id}`).not.toMatch(cjk);
      expect(bt.shortName).not.toMatch(cjk);
      expect(bt.rate).not.toMatch(cjk);
      expect(bt.badge).not.toMatch(cjk);
      expect(bt.desc).not.toMatch(cjk);
      const tx = bankTxText({ id: 't1', type: 'deposit', title: `存入 [${b.shortName}]`, amount: 100, time: '刚才' }, b);
      expect(tx.title).not.toMatch(cjk);
      expect(tx.time).toBe('Just now');
    }
    for (const ev of RATE_EVENTS) {
      expect(rateEventText(ev).title).not.toMatch(cjk);
      expect(rateEventText(ev).desc).not.toMatch(cjk);
    }
    for (const cls of SOCIAL_CLASSES) {
      expect(classLabel(cls.id)).not.toMatch(cjk);
      expect(classLabel(cls.label)).not.toMatch(cjk);
    }
    for (const cj of CHILD_JOBS) {
      expect(childJobText(cj).title).not.toMatch(cjk);
      expect(childJobText(cj).desc).not.toMatch(cjk);
    }
    expect(idleOccupationLabel('beggar', 10)).not.toMatch(cjk);
    expect(idleOccupationLabel('commoner', 12)).not.toMatch(cjk);
    expect(idleOccupationLabel('commoner', 20)).not.toMatch(cjk);
    for (const rep of [0, 25, 45, 65, 85]) {
      expect(reputationLevelLabel(rep)).not.toMatch(cjk);
    }
    for (const tr of TRAITS) {
      expect(traitText(tr.id).name).not.toMatch(cjk);
      expect(traitText(tr.id).desc).not.toMatch(cjk);
    }
    for (const c of CLOTHING) {
      expect(clothingText(c).name).not.toMatch(cjk);
      expect(clothingText(c).effect).not.toMatch(cjk);
    }
    for (const r of ['advanced', 'rare', 'limited'] as const) {
      expect(rarityLabel(r)).not.toMatch(cjk);
    }
    for (const p of APPEARANCE_PARTS) {
      expect(appearancePartLabel(p.key)).not.toMatch(cjk);
      for (let i = 0; i < p.options.length; i++) {
        expect(appearanceOptionLabel(p.key, i)).not.toMatch(cjk);
      }
    }
    for (const g of GIFTS) {
      expect(giftText(g.id).name).not.toMatch(cjk);
      expect(giftText(g.id).desc).not.toMatch(cjk);
      expect(giftQualityLabel(g.quality)).not.toMatch(cjk);
    }
    for (const taste of TASTES) {
      expect(giftTasteLabel(taste)).not.toMatch(cjk);
    }
    for (const h of HEIRLOOMS) {
      const ht = heirloomText(h.id);
      expect(ht.name).not.toMatch(cjk);
      expect(ht.desc).not.toMatch(cjk);
      expect(ht.origin).not.toMatch(cjk);
      expect(ht.meaning).not.toMatch(cjk);
      expect(heirloomQualityLabel(h.quality)).not.toMatch(cjk);
      const story = heirloomFutureStoryText(h.id);
      if (story) {
        expect(story).not.toMatch(cjk);
      }
    }
    for (const curio of CURIOS) {
      expect(curioText(curio.id).name).not.toMatch(cjk);
      expect(curioText(curio.id).desc).not.toMatch(cjk);
    }
    for (const src of ['祖传', '拍卖会', '机遇', ...Object.values(SIM_EVENT_HEIRLOOM_SOURCES)]) {
      expect(heirloomSourceLabel(src)).not.toMatch(cjk);
    }
    expect(heirloomSourceLabel('拍卖会')).toBe('Auction');
    for (const ev of SIM_EVENTS) {
      const et = simEventText(ev);
      expect(et.title, `en sim ${ev.id}`).not.toMatch(cjk);
      expect(et.headline, `en sim ${ev.id}`).not.toMatch(cjk);
      expect(et.desc, `en sim ${ev.id}`).not.toMatch(cjk);
      ev.options.forEach((opt, idx) => {
        const ot = simOptionText(ev, idx);
        expect(ot.label, `en sim ${ev.id} opt${idx}`).not.toMatch(cjk);
        expect(ot.hint, `en sim ${ev.id} hint${idx}`).not.toMatch(cjk);
        const res = resolveOption(opt, () => 0.01);
        expect(simResultText(ev, idx, res), `en sim ${ev.id} res${idx}`).not.toMatch(cjk);
      });
    }

    await changeLanguage('zh-TW');
    expect(genderLabel('男')).toBe('男');
    expect(bankText(BANK_LIST[1]).name).toBe('阿米諾斯儲蓄銀行');
    expect(classLabel('noble')).toBe('貴族');
  });

  it('第二阶段福利、法院、监狱、车马、文娱及国家医院日历文案无中文泄漏', async () => {
    await changeLanguage('en');
    const cjk = /[\u4e00-\u9fff]/;

    for (const r of RELIEFS) {
      expect(reliefText(r).name).not.toMatch(cjk);
      expect(reliefText(r).desc).not.toMatch(cjk);
    }
    for (const fw of FUTURE_WELFARE) {
      expect(futureWelfareText(fw).name).not.toMatch(cjk);
      expect(futureWelfareText(fw).note).not.toMatch(cjk);
    }
    expect(reliefBlocked({ isRegistered: false, wealth: 0, health: 10, year: 1875, month: 1, record: null })).not.toMatch(cjk);

    expect(prisonBlockText()).not.toMatch(cjk);
    expect(barredJobCategoryLabel()).not.toMatch(cjk);
    for (const c of ['走私', '偷窃', '斗殴', '伪造票据', '冲撞贵族', '侵占财物', '聚众赌博']) {
      expect(crimeLabel(c), `en crime ${c}`).not.toMatch(cjk);
    }
    const appeal = courtCaseText(appealCase('冲撞贵族', 1880, 5));
    expect(appeal.title).not.toMatch(cjk);
    expect(appeal.defendant).not.toMatch(cjk);
    const suit = courtCaseText(suitCase({ title: '起诉欠薪', defendant: '拖欠工钱的东家', claim: 4000 }, 1880, 5));
    expect(suit.title).not.toMatch(cjk);
    expect(suit.defendant).not.toMatch(cjk);

    for (const lic of LICENSES) {
      expect(licenseName(lic)).not.toMatch(cjk);
    }
    for (const k of ['horse', 'vehicle', 'special', 'estate'] as const) {
      expect(vehicleKindLabel(k)).not.toMatch(cjk);
    }
    for (const v of VEHICLES) {
      expect(vehicleText(v).name).not.toMatch(cjk);
      expect(vehicleText(v).desc).not.toMatch(cjk);
    }

    for (const l of LEISURES) {
      expect(leisureText(l).name).not.toMatch(cjk);
      expect(leisureText(l).venue).not.toMatch(cjk);
      expect(leisureText(l).desc).not.toMatch(cjk);
      if (l.id !== 'theater' && l.id !== 'wrestling' && l.id !== 'bullfight') {
        for (const c of contendersFor(l.id, 1880, 5)) {
          expect(c.name, `en contender ${l.id}`).not.toMatch(cjk);
        }
      }
    }
    expect(betBlocked({ isRegistered: false, age: 20, coins: 1000, amount: 100 })).not.toMatch(cjk);
    expect(competeBlocked('horse_race', { isRegistered: true, age: 20, health: 80, coins: 10000, vehicles: [], hasCock: false })).not.toMatch(cjk);
    expect(compete('horse_race', { isRegistered: true, age: 20, health: 80, coins: 10000, vehicles: ['thoroughbred'], hasCock: false }, () => 0.1).text).not.toMatch(cjk);

    await changeLanguage('zh-TW');
    expect(crimeLabel('伪造票据')).toBe('偽造票據');
    expect(i18n.t('visa:countries.GBR')).toBe('大英帝國');
    expect(i18n.t('immigration:countries.PRU')).toBe('德意志帝國');
  });

  it('第三阶段股市、职位、房产、亲属、致谢与校验文案无中文泄漏', async () => {
    await changeLanguage('en');
    const cjk = /[\u4e00-\u9fff]/;

    for (const s of INITIAL_STOCKS) {
      const st = stockText(s);
      expect(st.name, `en stock ${s.id}`).not.toMatch(cjk);
      expect(st.desc, `en stock ${s.id} desc`).not.toMatch(cjk);
      expect(st.sector, `en stock ${s.id} sector`).not.toMatch(cjk);
      expect(sectorLabel(s.sector)).not.toMatch(cjk);
    }
    expect(stockNewsText(INITIAL_NEWS[0]).title).not.toMatch(cjk);
    expect(stockNewsText(INITIAL_NEWS[0]).desc).not.toMatch(cjk);
    for (const tpl of NEWS_TEMPLATES) {
      const nt = stockNewsText({ id: 'news_2', title: tpl.text, desc: '交易日 #2 快报：盘面波动率 2.5%，大盘量能充沛，多空博弈激烈。', type: tpl.type, time: '交易日 #2' });
      expect(nt.title).not.toMatch(cjk);
      expect(nt.desc).not.toMatch(cjk);
      expect(nt.time).not.toMatch(cjk);
    }
    const tl = tradeLogText({ id: 'l1', type: 'buy', stockName: '卡罗尼亚重工', shares: 10, price: 88, total: 880, time: '交易日 #3' });
    expect(tl.stockName).not.toMatch(cjk);
    expect(tl.time).not.toMatch(cjk);
    expect(findFinanceBackground({ jobIds: ['j4'], playerName: 'Alex', familyMembers: [] }, (id) => jobText(JOB_POSITIONS.find((j) => j.id === id)!).title)).not.toMatch(cjk);

    for (const j of JOB_POSITIONS) {
      const jt = jobText(j);
      expect(jt.title, `en job ${j.id}`).not.toMatch(cjk);
      expect(jt.department, `en job ${j.id} dept`).not.toMatch(cjk);
      expect(jt.category, `en job ${j.id} cat`).not.toMatch(cjk);
      expect(jt.reqSkill, `en job ${j.id} req`).not.toMatch(cjk);
      expect(jt.badge, `en job ${j.id} badge`).not.toMatch(cjk);
      expect(jt.desc, `en job ${j.id} desc`).not.toMatch(cjk);
      expect(jobCategoryLabel(j.category)).not.toMatch(cjk);
      jt.responsibilities.forEach((r) => expect(r).not.toMatch(cjk));
      const comp = companyText(getCompanyInfo(j.department));
      expect(comp.name).not.toMatch(cjk);
      expect(comp.type).not.toMatch(cjk);
      expect(comp.established).not.toMatch(cjk);
      expect(comp.scale).not.toMatch(cjk);
      expect(comp.location).not.toMatch(cjk);
      expect(comp.registeredCapital).not.toMatch(cjk);
      expect(comp.desc).not.toMatch(cjk);
      comp.benefits.forEach((b) => expect(b).not.toMatch(cjk));
    }

    for (const p of HOUSING_MARKET_PROPERTIES) {
      const pt = propertyText(p);
      expect(pt.title, `en prop ${p.id}`).not.toMatch(cjk);
      expect(pt.district).not.toMatch(cjk);
      expect(pt.category).not.toMatch(cjk);
      expect(pt.layout).not.toMatch(cjk);
      expect(pt.floor).not.toMatch(cjk);
      expect(pt.orientation).not.toMatch(cjk);
      expect(pt.unitType).not.toMatch(cjk);
      expect(pt.description).not.toMatch(cjk);
      expect(propertyCategoryLabel(p.category)).not.toMatch(cjk);
      pt.tags.forEach((tag) => expect(tag).not.toMatch(cjk));
      pt.features.forEach((feat) => expect(feat).not.toMatch(cjk));
    }

    expect(creditsHeadline(1)).not.toMatch(cjk);
    expect(creditsHeadline(null)).not.toMatch(cjk);
    creditsIntro().forEach((line) => expect(line).not.toMatch(cjk));
    CREDIT_SECTIONS.forEach((sec) => expect(creditSectionTitle(sec)).not.toMatch(cjk));

    for (const lv of [5, 4, 3, 2, 1, 0, -1, -2, -3, -4, -5]) {
      expect(generationLabelLocalized(lv)).not.toMatch(cjk);
    }
    for (const rel of ['你自己', '父亲', '母亲', '爷爷', '奶奶', '哥哥', '妹妹', '儿子', '女儿', '孙子', '外孙', '曾孙女', '叔叔', '姑姑', '堂弟', '姑表弟', '侄子', '继母', '儿媳', '亲属']) {
      expect(relationLabel(rel), `en relation ${rel}`).not.toMatch(cjk);
    }
    expect(memberStatusLabel('在世')).not.toMatch(cjk);
    expect(memberStatusLabel('已故')).not.toMatch(cjk);
    expect(memberStatusLabel('远游')).not.toMatch(cjk);
    expect(kinOccupationLabel('失业（原医生）')).not.toMatch(cjk);
    expect(kinOccupationLabel('已退休（原商行账房）')).not.toMatch(cjk);
    expect(kinOccupationLabel('已成家 · 配偶 Anna')).not.toMatch(cjk);
    for (const m of VALENTINE_MEMBERS) {
      expect(memberDescLocalized(m.desc)).not.toMatch(cjk);
      m.traits.forEach((tag) => expect(memberTagLabel(tag)).not.toMatch(cjk));
    }
    expect(memberParentsLocalized('Alex（父）、Anna（母）')).not.toMatch(cjk);
    for (const c of ANCESTRAL_CHRONICLES) {
      expect(chronicleLocalized(c).title).not.toMatch(cjk);
      expect(chronicleLocalized(c).desc).not.toMatch(cjk);
    }
    expect(adoptionBlocked(INITIAL_FAMILY_STATE, 1880, 1)).not.toMatch(cjk);
    expect(guardianNameLabel(ORPHANAGE_NAME)).not.toMatch(cjk);
    expect(monthlyGuardianship({ guardianName: ORPHANAGE_NAME, held: 10000, phase: 'holding', supportPerMonth: 0, supportMonthsLeft: 0 }, 18, true, 0).note).not.toMatch(cjk);
    expect(validatePlayerName('a').reason).not.toMatch(cjk);
    expect(validationCategoryLabel('政治与合规敏感')).not.toMatch(cjk);

    await changeLanguage('zh-TW');
    expect(stockText(INITIAL_STOCKS[0]).name).toBe('卡羅尼亞重工');
    expect(jobText(JOB_POSITIONS[0]).title).toBe('俄文通譯');
    expect(propertyText(HOUSING_MARKET_PROPERTIES[0]).title).toBe('工人新村紅磚公寓');
    expect(generationLabelLocalized(-2)).toBe('孫輩');
    expect(relationLabel('妹妹')).toBe('妹妹');
  });
});
