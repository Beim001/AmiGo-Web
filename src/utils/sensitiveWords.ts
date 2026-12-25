// 敏感词库与不合规名称分类配置
import i18n from '../i18n';
import { SENSITIVE_WORDS_CONFIG, findSensitiveWord } from '../lib/sensitiveWordList';

export { SENSITIVE_WORDS_CONFIG };

const CATEGORY_KEY_MAP: Record<string, string> = {
  '官方与系统伪冒': 'official',
  '低俗/辱骂与不文明': 'abusive',
  '违规外挂/私交易': 'cheating',
  '违规翻墙与网络代理': 'proxy',
  '政治与合规敏感': 'political',
};

export const validationCategoryLabel = (category: string): string => {
  const catKey = CATEGORY_KEY_MAP[category];
  if (!catKey) {
    return category;
  }
  return i18n.t(`common:nameValidation.categories.${catKey}` as never, { defaultValue: category }) as unknown as string;
};

// 角色昵称敏感词与规则校验函数
export const validatePlayerName = (name: string): { valid: boolean; reason?: string; category?: string; word?: string } => {
  const trimmed = name.trim();

  // 1. 长度校验
  if (trimmed.length < 2) {
    return { valid: false, reason: i18n.t('common:nameValidation.tooShort') };
  }
  if (trimmed.length > 10) {
    return { valid: false, reason: i18n.t('common:nameValidation.tooLong') };
  }

  // 2. 空格与不可见字符校验
  if (/\s/.test(name) || /[\u200B-\u200D\uFEFF]/.test(name)) {
    return { valid: false, reason: i18n.t('common:nameValidation.whitespace') };
  }

  // 3. 纯特殊符号校验
  if (/^[^\w\u4e00-\u9fa5]+$/.test(trimmed)) {
    return { valid: false, reason: i18n.t('common:nameValidation.symbolsOnly') };
  }

  // 4. 敏感词匹配（同时进行原串匹配与去除符号后的二次防绕过匹配）
  const hit = findSensitiveWord(trimmed);
  if (hit) {
    return {
      valid: false,
      reason: i18n.t('common:nameValidation.restricted', { word: hit.word, category: validationCategoryLabel(hit.category) }),
      category: hit.category,
      word: hit.word,
    };
  }

  return { valid: true };
};
