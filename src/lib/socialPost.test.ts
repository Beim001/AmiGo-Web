import { describe, expect, it } from 'vitest';
import {
  EVENT_SUMMARY_MAX_LENGTH,
  POST_MAX_LENGTH,
  REPLY_MAX_LENGTH,
  buildSharedEventDraft,
  clampPostLimit,
  decodePostCursor,
  encodePostCursor,
  normalizeFriendPair,
  sanitizePostText,
  validatePostInput,
  validateReplyInput,
} from './socialPost';

describe('动态正文与事件校验', () => {
  it('拒绝空文本、纯空白与仅含零宽字符的内容', () => {
    expect(validatePostInput({ text: '' })).toEqual({ ok: false, code: 'EMPTY_TEXT' });
    expect(validatePostInput({ text: '   \n\t  ' })).toEqual({ ok: false, code: 'EMPTY_TEXT' });
    expect(validatePostInput({ text: '\u200B\uFEFF' })).toEqual({ ok: false, code: 'EMPTY_TEXT' });
  });

  it('按清洗后长度限制正文上限并折叠多余空行', () => {
    expect(sanitizePostText('第一行\r\n\r\n\r\n\r\n第二行')).toBe('第一行\n\n第二行');
    const exact = 'a'.repeat(POST_MAX_LENGTH);
    expect(validatePostInput({ text: exact }).ok).toBe(true);
    expect(validatePostInput({ text: 'a'.repeat(POST_MAX_LENGTH + 1) })).toEqual({
      ok: false,
      code: 'TEXT_TOO_LONG',
    });
  });

  it('拦截低俗、外挂、下划线绕过与合规敏感词，但放行游戏背景与非伪冒词汇', () => {
    expect(validatePostInput({ text: '私聊加微信买金打折' })).toEqual({
      ok: false,
      code: 'SENSITIVE_CONTENT',
    });
    expect(validatePostInput({ text: '私聊加_微_信买金' })).toEqual({
      ok: false,
      code: 'SENSITIVE_CONTENT',
    });
    expect(validatePostInput({ text: '提供稳定V_P_N服务' })).toEqual({
      ok: false,
      code: 'SENSITIVE_CONTENT',
    });

    const gameEvents = [
      '与艾琳结婚：在帝国民政署登记结婚。',
      '获得大英帝国签证：伦敦金融城深造签。',
      '出访大日本帝国：在横滨开埠口岸达成生丝贸易契约。',
      '帝国军征兵：荣获帝国军功勋章。',
      '获得佩德罗二世皇帝赐予的帝国开拓者勋章。',
      'AMIGO 系统提示真有趣，遇到巡捕和官府盘查。',
    ];
    for (const sample of gameEvents) {
      expect(validatePostInput({ text: sample }).ok, sample).toBe(true);
    }
  });

  it('校验可选的游戏年月必须成对、为数字且处于合法区间', () => {
    expect(validatePostInput({ text: '正常动态', gameYear: 1888 })).toEqual({
      ok: false,
      code: 'INVALID_GAME_DATE',
    });
    expect(validatePostInput({ text: '正常动态', gameMonth: 6 })).toEqual({
      ok: false,
      code: 'INVALID_GAME_DATE',
    });
    expect(validatePostInput({ text: '正常动态', gameYear: 1888, gameMonth: true as never })).toEqual({
      ok: false,
      code: 'INVALID_GAME_DATE',
    });
    expect(validatePostInput({ text: '正常动态', gameYear: 1888, gameMonth: [6] as never })).toEqual({
      ok: false,
      code: 'INVALID_GAME_DATE',
    });
    expect(validatePostInput({ text: '正常动态', gameYear: 1888, gameMonth: 13 })).toEqual({
      ok: false,
      code: 'INVALID_GAME_DATE',
    });
    expect(validatePostInput({ text: '正常动态', gameYear: 1700, gameMonth: 1 })).toEqual({
      ok: false,
      code: 'INVALID_GAME_DATE',
    });
    expect(validatePostInput({ text: '正常动态', gameYear: 1892, gameMonth: 7 })).toEqual({
      ok: true,
      value: {
        text: '正常动态',
        gameYear: 1892,
        gameMonth: 7,
        eventCategory: null,
        eventSummary: null,
        visibility: 'public',
      },
    });
  });

  it('校验动态可见性、回复正文与好友无序对规范化', () => {
    expect(validatePostInput({ text: '仅好友看', visibility: 'friends' })).toEqual({
      ok: true,
      value: {
        text: '仅好友看',
        gameYear: null,
        gameMonth: null,
        eventCategory: null,
        eventSummary: null,
        visibility: 'friends',
      },
    });
    expect(validatePostInput({ text: '非法范围', visibility: 'private' as never })).toEqual({
      ok: false,
      code: 'INVALID_VISIBILITY',
    });

    expect(validateReplyInput({ text: '   ' })).toEqual({ ok: false, code: 'EMPTY_TEXT' });
    expect(validateReplyInput({ text: 'r'.repeat(REPLY_MAX_LENGTH + 1) })).toEqual({
      ok: false,
      code: 'TEXT_TOO_LONG',
    });
    expect(validateReplyInput({ text: '加_微_信买金' })).toEqual({
      ok: false,
      code: 'SENSITIVE_CONTENT',
    });
    expect(validateReplyInput({ text: '恭喜在帝国民政署完婚！' })).toEqual({
      ok: true,
      value: { text: '恭喜在帝国民政署完婚！' },
    });

    expect(normalizeFriendPair('user-b', 'user-a')).toEqual(['user-a', 'user-b']);
    expect(normalizeFriendPair('user-a', 'user-b')).toEqual(['user-a', 'user-b']);
  });

  it('校验附带事件分类与摘要长度、空白及敏感词', () => {
    expect(
      validatePostInput({ text: '分享一件事', eventCategory: 'unknown' as never }),
    ).toEqual({ ok: false, code: 'INVALID_EVENT' });

    expect(
      validatePostInput({
        text: '分享一件事',
        eventCategory: 'milestone',
        eventSummary: '   ',
      }),
    ).toEqual({ ok: false, code: 'INVALID_EVENT' });

    expect(
      validatePostInput({
        text: '分享一件事',
        eventCategory: 'milestone',
        eventSummary: 'x'.repeat(EVENT_SUMMARY_MAX_LENGTH + 1),
      }),
    ).toEqual({ ok: false, code: 'INVALID_EVENT' });

    expect(
      validatePostInput({
        text: '正常正文',
        eventCategory: 'career',
        eventSummary: '加微信领福利',
      }),
    ).toEqual({ ok: false, code: 'SENSITIVE_CONTENT' });
  });
});

describe('游标与分享草稿', () => {
  it('复合游标能正确编解码并拒绝畸形游标', () => {
    const encoded = encodePostCursor(1700000000000, 'abc-123_XYZ');
    expect(decodePostCursor(encoded)).toEqual({ createdAt: 1700000000000, id: 'abc-123_XYZ' });
    expect(decodePostCursor('')).toBeNull();
    expect(decodePostCursor('invalid')).toBeNull();
    expect(decodePostCursor('-1_abc')).toBeNull();
    expect(decodePostCursor('12345_has space')).toBeNull();
    expect(decodePostCursor(`12345_${'a'.repeat(65)}`)).toBeNull();
    expect(decodePostCursor('999999999999999999999_abc')).toBeNull();
  });

  it('分页条数限制在合法范围内', () => {
    expect(clampPostLimit(undefined)).toBe(20);
    expect(clampPostLimit('0')).toBe(1);
    expect(clampPostLimit('999')).toBe(50);
    expect(clampPostLimit('abc')).toBe(20);
    expect(clampPostLimit('15')).toBe(15);
  });

  it('从人生日志构造分享草稿时映射分类并按上限截断文本', () => {
    const draft = buildSharedEventDraft({
      year: 1895,
      month: 10,
      category: '财富',
      title: '拍得传家宝',
      desc: '在北城拍卖会以 10,000 卢布落槌拍得。',
    });
    expect(draft).toEqual({
      gameYear: 1895,
      gameMonth: 10,
      eventCategory: 'wealth',
      eventSummary: '拍得传家宝',
      text: '拍得传家宝：在北城拍卖会以 10,000 卢布落槌拍得。',
    });

    const longDraft = buildSharedEventDraft({
      year: 1900,
      month: 1,
      category: '大事',
      title: '标题'.repeat(80),
      desc: '正文'.repeat(200),
    });
    expect(longDraft.eventSummary.length).toBeLessThanOrEqual(EVENT_SUMMARY_MAX_LENGTH);
    expect(longDraft.text.length).toBeLessThanOrEqual(POST_MAX_LENGTH);
  });
});
