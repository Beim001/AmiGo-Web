// 敏感词库与不合规名称分类配置
import i18n from '../i18n';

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

export const SENSITIVE_WORDS_CONFIG = [
  {
    category: '官方与系统伪冒',
    words: [
      '官方', '管理员', '系统', '客服', 'GM', 'ADMIN', 'SYSTEM', 'BILIBILI', 'B站',
      '运营', 'AMIGO', '阿米诺斯官方', 'AMIGO官方', '策划', '版主', '巡查员', '开发者',
      'DEVELOPER', 'MODERATOR', 'SECURITY', 'ROOT', '警察', '公安', '国安', '政府',
      '城管', '官府', '解放军'
    ]
  },
  {
    category: '低俗/辱骂与不文明',
    words: [
      '傻逼', 'SB', '操你', '草泥马', '干你', '垃圾', '贱人', '婊子', '死全家', '狗屎',
      '脑残', '智障', '煞笔', '尼玛', '妈逼', 'NMSL', 'NC', '逼', '屌', '强奸', '杀人',
      '毒品', '赌博', '色情', '黄片', '王八蛋', '混蛋', '死鬼', '去死'
    ]
  },
  {
    category: '违规外挂/私交易',
    words: [
      '外挂', '辅助', '透视', '刷金', '代练', '私服', '挂机脚本', '充值折扣', '私聊领金币',
      '买金', '卖金', '加微信', '加QQ', '微信号'
    ]
  },
  {
    category: '违规翻墙与网络代理',
    words: [
      'VPN', '翻墙', '梯子', '科学上网', '自由门', '无界', '动态网', 'SS', 'SSR', 'V2RAY'
    ]
  },
  {
    category: '政治与合规敏感',
    words: [
      '中国', '美国', '日本', '台湾', 'TW', 'HK', 'CN', 'US', 'JP', '中华民国',
      '🇹🇼', '🇯🇵', '🇺🇸', '🇨🇳', '🇭🇰', '支那', '鬼子', '美帝', '倭寇', '小粉红',
      '国民党', '民进党', '绿营', '蓝营', '靖国神社',
      '共产党', '中共', '党国', '台独', '港独', '藏独', '疆独', '法轮功', '反共', '领袖', '国家主席',
      '习近平', '习包子', '习大大', '习总书记', '毛泽东', '腊肉', '邓小平', '江泽民', '蛤蟆',
      '胡锦涛', '周恩来', '温家宝', '朱镕基', '赵紫阳', '胡耀邦', '李克强', '蔡奇', '王沪宁',
      '李强', '包子', '维尼', '维尼熊', '庆丰', '咸丰帝', '咸丰', '8964', '六四', '天安门',
      '彭载舟', '白纸运动', '民运', '异见', '中南海', '常委', '独裁', '专制', '皇帝', '帝国', '皇上',
      '人民', '连任', '九评', '三退', '大纪元', '新唐人', '习特勒', '政治局', '军委主席',
      '户晨风', '山泥若', '赛雷', '李佳琦坦克', '坦克蛋糕', '陈一发', '陈一发儿',
      '卢本伟', '五五开', '王局', '王志安', '柴静', '崔永元', '徐晓冬', '袁腾飞',
      '马保国', '药水哥',
      '王丹', '柴玲', '吾尔开希', '魏京生', '刘晓波', '艾未未', '陈光诚',
      '郭文贵', '七哥', '郝海东', '闫丽梦', '李老师不是你老师', '李老师', '方舟子',
      '基本盘', '神友', '神族', '兔友', '润人', '走线', '献忠', '张献忠', '献忠学',
      '浪人', '鼠人', '韭菜', '人矿', '回形针', '觉醒', '公知', '网评员', '五毛', '美分',
      '梁家河', '刁大犬', '通商宽衣', '萨格尔王', '修宪', '倒退', '维稳', '河蟹', '赵家人',
      '赵家', '赵国', '红二代', '官二代', '动态清零', '沦陷区', '西朝鲜', '总加速师',
      '加速师', '一尊', '亲自指挥', '亲自部署', '大白',
      '南京大屠杀', '慰安妇', '大屠杀', '731部队', '百人斩',
      // 繁体字变体
      '毛澤東', '鄧小平', '胡錦濤', '溫家寶', '朱鎔基', '趙紫陽', '李克強', '共產黨', '中華民國', '臺灣', '獨裁', '專制',
      // 隐藏/谐音/避讳梗词与特定敏感事件/地点
      '细颈瓶', '祈翠', '徐俊平', '吸精瓶', '刁近犬', '彭丽媛', '齐心', '习明泽', '丁薛祥', '李希', '张又侠',
      '四通桥', '四通桥勇士', '光复香港', '时代革命', '大翻译运动',
      '华为', '三鹿奶粉', '三鹿', '江油', '乌鲁木齐东路', '乌鲁木齐中路', '乌鲁木齐路', '皇后大道东', '皇后大道',
      // 历史事件与特殊历史时期
      '文化大革命', '文革', '大跃进', '三年饥荒', '三年困难时期', '红卫兵', '反右', '镇反', '四清', '夹边沟',
      '再教育营', '集中营', '东突', '东突厥斯坦', '东伊运',
      // 政治人物与变体
      '华国锋', '林彪', '彭德怀', '刘少奇', '习仲勋', '汪洋', '胡春华', '孙政才', '薄熙来', '周永康',
      '令计划', '徐才厚', '郭伯雄', '傅政华', '孙力军', '王立军',
      // 政治体制/官媒/意识形态/境外媒体与情报机构
      '终身制', '修宪连任', '学习强国', '网信办', '新闻联播', '人民日报', '新华社', '央视', '维尼大帝',
      '独裁', '暴政', '极权', '专制', '威权', '全能主义', '审查', '封锁', '境外势力', '颜色革命', '演变',
      'BBC', 'CNN', 'NYT', 'VOA', '自由亚洲', '自由亚洲电台', 'RFA', '纽约时报', '华尔街日报', 'WSJ', '路透社', 'REUTERS',
      '中情局', 'CIA', 'FBI', '克格勃', 'KGB', '军统', '中统', '摩萨德', 'MOSSAD', 'MI6',
      // 社会群体事件/抗议/维权与历史运动词
      '罢工', '罢课', '罢市', '游行', '示威', '造反', '大字报', '小字报', '抗议', '维权',
      '集会', '上访', '静坐', '绝食', '暴动', '起义', '起事', '绝食抗议', '集体上访',
      '群体性事件', '暴乱', '骚乱', '罢免', '打倒',
      // 社会敏感事件/维稳与社会关注词
      '铁链女', '丰县', '唐山打人', '红黄蓝', '豫章书院', '杨永信', '雷洋', '孙志刚', '白纸革命', 'A4纸',
      '防火墙', 'GFW', 'GREAT FIREWALL', '墙国', '洗脑', '强拆', '狗官', '贪官', '国保', '国安局', '维稳办',
      '达赖', '达赖喇嘛', '班禅', '热比娅', '占中', '雨伞运动', '占领中环', '满洲国', '戒严', '戒严令',
      'DALAI LAMA', 'UMBRELLA MOVEMENT', 'OCCUPY CENTRAL', 'MANCHUKUO',
      // 区域/宗教/器官/邪教与非法暴恐
      '维吾尔', '新疆', '西藏', '香港', '澳门', 'TIBET', 'XINJIANG', 'HONGKONG', 'MACAU',
      '一国两制', '九二共识', '邪教', '全能神', '门徒会', '法轮', '活摘', '器官移植',
      '武警', '特警', '纪委', '监察委', '发改委', '外交部', '国防部', '中央军委',
      '枪支', '弹药', '炸药', '黑社会', '黑帮', '军火', '冰毒', '海洛因', 'K粉', '大麻',
      // 国际政要与敏感外交词
      '特朗普', '拜登', '普京', '泽连斯基', '金正恩', 'TRUMP', 'BIDEN', 'PUTIN', 'ZELENSKY', 'KIM JONG UN',
      // 国家机关/机构/反颠覆词汇
      '国家领导人', '中央领导', '国务院', '全国人大', '全国政协', '最高检', '最高法', '信访局', '公检法', '扫黄打非', '扫黑除恶',
      '颠覆', '颠覆国家政权', '煽动', '煽动颠覆', '分裂国家', '危害国家安全', '国家秘密', '泄密',
      // 拼音首字母缩写与黑话变体
      'XJP', 'MZD', 'DXP', 'JZM', 'HJT', 'LKQ', 'GCD', 'TG', 'KMT', 'DPP',
      // 多语言与拼音变体 (英文/拼音/日文/韩文)
      'XI JINPING', 'XIJINPING', 'MAO ZEDONG', 'MAOZEDONG', 'DENG XIAOPING', 'DENGXIAOPING',
      'JIANG ZEMIN', 'JIANGZEMIN', 'HU JINTAO', 'HUJINTAO', 'LI KEQIANG', 'LIKEQIANG',
      'CCP', 'CPC', 'ZHONGGONG', 'GONGCHANDANG', 'TAIDU', 'GANGDU', 'CANGDU', 'JIANGDU',
      'FALUNGONG', 'FALUN GONG', 'TIANANMEN', 'JUNE4', 'JUNE 4TH', '8964', 'FREE TIBET',
      'TAIWAN INDEPENDENCE', 'HONG KONG INDEPENDENCE', 'NANJING MASSACRE', 'COMFORT WOMEN',
      'WINNIE THE POOH', 'XITLER', 'ZHONGNANHAI', 'XIANZHONG',
      '習近平', '毛沢東', '鄧小平', '江沢民', '胡錦濤', '共産党', '中国共産党',
      '台湾独立', '香港独立', '天安門', '南京大虐殺', '慰安婦',
      '시진핑', '마오쩌둥', '덩샤오핑', '장쩌민', '후진타오', '공산당', '중国공산당',
      '대만독립', '홍콩독립', '천안문', '난징대학살', '위안부'
    ]
  }
];

// 含拉丁字母的词（如 US、SS、CN）只按整词匹配：前后不能紧挨其他英文字母，
// 避免 Augustus、Russell 等正常名字被误判；中日韩词与纯数字词仍按子串匹配。
const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const containsWord = (text: string, word: string): boolean => {
  if (!/[A-Z]/.test(word)) return text.includes(word);
  return new RegExp(`(?<![A-Z])${escapeRegExp(word)}(?![A-Z])`).test(text);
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
  const normalized = trimmed.toUpperCase();
  const strippedNormalized = normalized.replace(/[^\w\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]/g, '');

  for (const group of SENSITIVE_WORDS_CONFIG) {
    for (const word of group.words) {
      const targetWord = word.toUpperCase();
      const strippedTarget = targetWord.replace(/[^\w\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]/g, '');

      if (
        containsWord(normalized, targetWord) ||
        (strippedTarget.length > 0 && containsWord(strippedNormalized, strippedTarget))
      ) {
        return {
          valid: false,
          reason: i18n.t('common:nameValidation.restricted', { word, category: validationCategoryLabel(group.category) }),
          category: group.category,
          word: word
        };
      }
    }
  }

  return { valid: true };
};
