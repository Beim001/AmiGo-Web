import { describe, expect, it } from 'vitest';
import {
  MAX_SAVE_CHARS,
  MAX_SAVE_KEYS,
  buildSaveExportPayload,
  isSyncableSaveKey,
  parseSaveExportFile,
  summarizeSaveSnapshot,
  validateSaveSnapshot,
} from './saveSchema';

describe('存档键分类与内容校验', () => {
  it('区分可同步游戏存档键与私有本机键', () => {
    expect(isSyncableSaveKey('amigo_coins')).toBe(true);
    expect(isSyncableSaveKey('aminoac_custom_flag')).toBe(true);
    expect(isSyncableSaveKey('amigo_active_user')).toBe(false);
    expect(isSyncableSaveKey('amigo_local_uid')).toBe(false);
    expect(isSyncableSaveKey('amigo_settings')).toBe(false);
    expect(isSyncableSaveKey('amigo_cloud_version')).toBe(false);
    expect(isSyncableSaveKey('ui_language')).toBe(false);
    expect(isSyncableSaveKey('dev_social_feed_v2')).toBe(false);
    expect(isSyncableSaveKey('__proto__')).toBe(false);
    expect(isSyncableSaveKey('constructor')).toBe(false);
  });

  it('拒绝非法 JSON、非对象、非字符串值、禁止键以及超限存档', () => {
    expect(validateSaveSnapshot('not-json')).toEqual({ ok: false, code: 'INVALID_SAVE_DATA' });
    expect(validateSaveSnapshot('[]')).toEqual({ ok: false, code: 'INVALID_SAVE_DATA' });
    expect(validateSaveSnapshot('{"amigo_coins":100}')).toEqual({ ok: false, code: 'INVALID_SAVE_DATA' });
    expect(validateSaveSnapshot('{"amigo_settings":"{}"}')).toEqual({ ok: false, code: 'INVALID_SAVE_DATA' });
    expect(validateSaveSnapshot('{"amigo_cloud_owner":"u1"}')).toEqual({ ok: false, code: 'INVALID_SAVE_DATA' });
    expect(validateSaveSnapshot('{"other_key":"1"}')).toEqual({ ok: false, code: 'INVALID_SAVE_DATA' });
    expect(validateSaveSnapshot(`{"amigo_x":"${'a'.repeat(MAX_SAVE_CHARS)}"}`)).toEqual({
      ok: false,
      code: 'SAVE_TOO_LARGE',
    });

    const tooMany: Record<string, string> = {};
    for (let i = 0; i <= MAX_SAVE_KEYS; i++) {
      tooMany[`amigo_k_${i}`] = '1';
    }
    expect(validateSaveSnapshot(JSON.stringify(tooMany))).toEqual({ ok: false, code: 'INVALID_SAVE_DATA' });
  });

  it('提取存档摘要并支持标准导出包导入校验', () => {
    const raw = JSON.stringify({
      amigo_is_registered: 'true',
      amigo_player_name: '亚历山大',
      amigo_game_year: '1892',
      amigo_game_month: '7',
      amigo_coins: '12500',
      amigo_life_log: JSON.stringify([{ id: '1' }, { id: '2' }]),
    });

    const summary = summarizeSaveSnapshot(raw);
    expect(summary).toEqual({
      isRegistered: true,
      playerName: '亚历山大',
      gameYear: 1892,
      gameMonth: 7,
      coins: 12500,
      logCount: 2,
      keyCount: 6,
    });

    const exported = buildSaveExportPayload({
      source: 'local',
      snapshot: raw,
      version: 3,
      updatedAt: 1700000000000,
    });
    const parsed = parseSaveExportFile(JSON.stringify(exported));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.summary).toEqual(summary);
    }

    const poisoned = JSON.stringify({
      ...exported,
      save: { ...exported.save, amigo_active_user: '{"uid":"x"}' },
    });
    expect(parseSaveExportFile(poisoned)).toEqual({ ok: false, code: 'INVALID_SAVE_DATA' });
  });
});
