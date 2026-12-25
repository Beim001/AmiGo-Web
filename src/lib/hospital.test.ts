import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_LANGUAGE, changeLanguage } from '../i18n';
import { HOSPITAL_LOGS_KEY, loadMedicalLogs, medicalLogDisplay, migrateMedicalLog, type MedicalLog } from './hospital';

describe('医院就诊记录旧存档迁移与多语言回译', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(async () => {
    localStorage.clear();
    await changeLanguage(DEFAULT_LANGUAGE);
  });

  it('自动迁移旧纯文本记录（含中文与英文）并在切换语言时实时回译', async () => {
    const legacyLogs: MedicalLog[] = [
      { id: '1', hospitalName: '布津市立综合医院', title: '常规健康门诊检查', cost: 0, healthAdded: 0, time: '今日 09:00' },
      { id: '2', hospitalName: '布津第一传染病专科医院', title: '广谱抗体免疫血清针', cost: 1620, healthAdded: 45, time: '刚才' },
      { id: '3', hospitalName: 'Bujin Caronia Hospital', title: 'Prescription: Deep-Sea Fish Oil Capsules', cost: 1560, healthAdded: 33, time: 'Just now' },
    ];
    localStorage.setItem(HOSPITAL_LOGS_KEY, JSON.stringify(legacyLogs));

    const loaded = loadMedicalLogs();
    expect(loaded[0]).toMatchObject({ hospitalId: 'h1', kind: 'initial', timeKey: 'initial' });
    expect(loaded[1]).toMatchObject({ hospitalId: 'h2', kind: 'treatment', treatmentId: 't1', timeKey: 'justNow' });
    expect(loaded[2]).toMatchObject({ hospitalId: 'h4', kind: 'pharmacy', pharmacyId: 'p2', timeKey: 'justNow' });

    // 验证已写回迁移结果
    const persisted = JSON.parse(localStorage.getItem(HOSPITAL_LOGS_KEY) || '[]') as MedicalLog[];
    expect(persisted[2].pharmacyId).toBe('p2');

    await changeLanguage('en');
    expect(medicalLogDisplay(loaded[0])).toEqual({
      hospitalName: 'Bujin Municipal General Hospital',
      title: 'Routine Outpatient Checkup',
      time: 'Today 09:00',
    });
    expect(medicalLogDisplay(loaded[1]).title).not.toMatch(/[\u4e00-\u9fff]/);
    expect(medicalLogDisplay(loaded[1]).time).toBe('Just now');

    await changeLanguage('zh-TW');
    expect(medicalLogDisplay(loaded[0]).title).toBe('常規健康門診檢查');
    expect(medicalLogDisplay(loaded[2]).hospitalName).toBe('布津卡羅尼亞醫院');
    expect(medicalLogDisplay(loaded[2]).title).toBe('處方藥品: 深海魚油凝膠');
  });

  it('无法识别的自定义文本记录安全保留原样', () => {
    const custom: MedicalLog = {
      id: 'x',
      hospitalName: '民间医馆',
      title: '偏方调理',
      cost: 100,
      healthAdded: 5,
      time: '1875.04',
    };
    expect(migrateMedicalLog(custom)).toEqual(custom);
    expect(medicalLogDisplay(custom)).toEqual({
      hospitalName: '民间医馆',
      title: '偏方调理',
      time: '1875.04',
    });
  });

  it('缺失 hospitalId 时按诊疗标题匹配对应医院项目，不会误回退至首家医院', async () => {
    const partialLog: MedicalLog = {
      id: 'partial_h2',
      hospitalName: '未知医院别名',
      kind: 'treatment',
      treatmentId: 't1',
      title: '广谱抗体免疫血清针',
      cost: 1800,
      healthAdded: 45,
      time: '1876.02',
    };
    await changeLanguage('en');
    expect(medicalLogDisplay(partialLog).title).toBe('Broad-Spectrum Antibody Serum');
  });
});
