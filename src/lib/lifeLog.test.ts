import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n, { DEFAULT_LANGUAGE, changeLanguage } from '../i18n';
import { addLifeLog, clearLifeLog, readLifeLog, resolveLifeLogText } from './lifeLog';
import { SIM_EVENTS } from './simEvents';

const tLog = () => i18n.getFixedT(i18n.resolvedLanguage ?? DEFAULT_LANGUAGE, 'log');

describe('人生日志多语言解析', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('amigo_is_registered', 'true');
  });

  afterEach(async () => {
    clearLifeLog();
    localStorage.clear();
    await changeLanguage(DEFAULT_LANGUAGE);
  });

  it('带翻译键的新日志随语言切换实时更新（含性别与自身指代参数）', async () => {
    addLifeLog('成长', '变更法定性别', '法定性别由「男」更正为「女」。', { year: 1880, month: 3, age: 18 }, {
      key: 'genderChanged',
      params: { fromGender: '男', toGender: '女' },
    });
    addLifeLog('健康', '保养调理', '为你做了一次保养，这次没有明显效果。', { year: 1880, month: 4, age: 18 }, {
      key: 'maintenanceNoEffect',
      params: { who: '__self__' },
    });
    addLifeLog('健康', '患上伤寒', '约 3 个月可自愈。', { year: 1880, month: 5, age: 18 }, {
      key: 'diseaseContractedSelfHeal',
      params: { disease: '伤寒', diseaseId: 'typhoid', months: 3 },
    });

    const entries = readLifeLog();
    expect(entries).toHaveLength(3);

    await changeLanguage('en');
    expect(resolveLifeLogText(entries[0], tLog())).toEqual({
      title: 'Updated Legal Gender',
      desc: 'Legal gender changed from Male to Female.',
    });
    expect(resolveLifeLogText(entries[1], tLog())).toEqual({
      title: 'Wellness Care',
      desc: 'Wellness session for You — no noticeable effect this time.',
    });
    expect(resolveLifeLogText(entries[2], tLog())).toEqual({
      title: 'Contracted Typhoid Fever',
      desc: 'Expected to heal naturally in about 3 months.',
    });

    await changeLanguage('zh-TW');
    expect(resolveLifeLogText(entries[0], tLog())).toEqual({
      title: '變更法定性別',
      desc: '法定性別由「男」更正為「女」。',
    });
    expect(resolveLifeLogText(entries[1], tLog())).toEqual({
      title: '保養調理',
      desc: '為你做了一次保養，這次沒有明顯效果。',
    });
    expect(resolveLifeLogText(entries[2], tLog())).toEqual({
      title: '患上傷寒',
      desc: '約 3 個月可自癒。',
    });
  });

  it('推演事件日志在各语言下正确渲染选项、成败与附加拘留说明', async () => {
    addLifeLog('大事', '街头捡到一只鼓鼓的钱包！', '悄悄据为己有：被巡捕抓个正着，罚款 300 ₽。还被关进巡捕房拘留了一个月。', { year: 1872, month: 2, age: 10 }, {
      simEvent: { id: 'wallet', optionIndex: 1, succeeded: false, jailed: true, symbol: '₽' },
    });
    addLifeLog('大事', '邻居请你帮忙送一趟货', '推辞：你婉言推辞了。', { year: 1872, month: 2, age: 10 }, {
      simEvent: { id: 'delivery', optionIndex: 0, succeeded: null, jailed: false, symbol: '₽' },
    });

    const entries = readLifeLog();

    await changeLanguage('en');
    expect(resolveLifeLogText(entries[0], tLog())).toEqual({
      title: 'Found a Fat Wallet on the Street!',
      desc: 'Keep it quietly: Caught red-handed by constables and fined 300 ₽. You were also detained at the station for a month.',
    });
    expect(resolveLifeLogText(entries[1], tLog())).toEqual({
      title: 'Neighbor Asks for Help Delivering Goods',
      desc: 'Politely decline: You politely turned down the errand.',
    });

    await changeLanguage('zh-TW');
    expect(resolveLifeLogText(entries[0], tLog())).toEqual({
      title: '街頭撿到一只鼓鼓的錢包！',
      desc: '悄悄據為己有：被巡捕抓個正著，罰款 300 ₽。還被關進巡捕房拘留了一個月。',
    });
  });

  it('缺少结构化键的旧存档日志安全回退显示原始文案', async () => {
    await changeLanguage('en');
    expect(resolveLifeLogText({ title: '旧日志标题', desc: '旧日志正文' }, tLog())).toEqual({
      title: '旧日志标题',
      desc: '旧日志正文',
    });
  });

  it('全部推演事件在英文与繁体语言包中都有对应日志翻译', async () => {
    for (const lng of ['zh-CN', 'zh-TW', 'en'] as const) {
      await changeLanguage(lng);
      for (const def of SIM_EVENTS) {
        const safe = resolveLifeLogText({ title: '', desc: '', i18n: { simEvent: { id: def.id, optionIndex: 0, succeeded: null, symbol: '₽' } } }, tLog());
        const riskWin = resolveLifeLogText({ title: '', desc: '', i18n: { simEvent: { id: def.id, optionIndex: 1, succeeded: true, symbol: '₽' } } }, tLog());
        const riskLose = resolveLifeLogText({ title: '', desc: '', i18n: { simEvent: { id: def.id, optionIndex: 1, succeeded: false, symbol: '₽' } } }, tLog());
        expect(safe.title, `${lng}:${def.id}`).not.toBe('');
        expect(safe.desc, `${lng}:${def.id}:safe`).not.toBe('');
        expect(riskWin.desc, `${lng}:${def.id}:win`).not.toBe('');
        expect(riskLose.desc, `${lng}:${def.id}:lose`).not.toBe('');
      }
    }
  });
});
