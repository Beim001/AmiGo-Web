import { CURRENCY } from '../data/seasons';
import type { LawsuitOutcome } from './court';
import i18n from '../i18n';
// 推演系统（undefined.md 第 8–13、24 题）
// - 每月 50% 概率出现一张事件卡；没抽到时显示「本月无事发生」
// - 未处理的事件一直保留、不限数量
// - 稳妥选项结果固定；冒险选项按概率出现好坏结果，选项上只提示方向
// - 结算金币与健康，部分结果会入狱（第 67.7 题）；推演积分：稳妥 +1、冒险成功 +3、冒险失败 +0
// 历史大事件将严格按维基编写，本文件暂只收录日常事件。

export const EVENT_CHANCE = 0.5;
export const SIM_EVENTS_KEY = 'amigo_sim_events';
export const SIM_SCORE_KEY = 'amigo_sim_score';
export const SIM_QUIET_KEY = 'amigo_sim_last_quiet';

export const SCORE_SAFE = 1;
export const SCORE_RISK_SUCCESS = 3;
export const SCORE_RISK_FAILURE = 0;

export interface SimContext {
  age: number;
  classId: string;
  employed: boolean;
  coins: number;
  hasChildren: boolean;
  /** 已拥有的传家宝（机遇事件不会重复给同一件） */
  ownedHeirlooms?: string[];
}

/** 入狱：chance 缺省为必定入狱；按概率拘留时 text 接在结果文字后 */
export interface JailOutcome {
  crime: string;
  months: number;
  chance?: number;
  text?: string;
}

export interface Outcome {
  coins?: number;
  health?: number;
  text: string;
  /** 入狱（第 67.7 题） */
  jail?: JailOutcome;
  /** 可到法院起诉（第 67.6 题） */
  lawsuit?: LawsuitOutcome;
  /** 获得的传家宝（见 heirlooms.ts） */
  heirloom?: string;
}

export interface SimOption {
  label: string;
  /** 只提示方向，不写具体数字（冒险选项） */
  hint: string;
  kind: 'safe' | 'risky';
  /** 选择此项至少需要的现金 */
  requires?: number;
  /** 稳妥选项的固定结果 */
  result?: Outcome;
  /** 冒险选项：成功概率与两种结果 */
  chance?: number;
  success?: Outcome;
  failure?: Outcome;
}

export interface SimEventDef {
  id: string;
  title: string;
  headline: string;
  desc: string;
  icon:
    | 'medal'
    | 'ring'
    | 'watch'
    | 'gem'
    | 'vase'
    | 'map'
    | 'scroll'
    | 'book'
    | 'wallet'
    | 'snow'
    | 'herb'
    | 'alert'
    | 'water'
    | 'box'
    | 'bowl'
    | 'hand'
    | 'dice'
    | 'clock'
    | 'factory'
    | 'users'
    | 'bandage'
    | 'store'
    | 'pill'
    | 'baby';
  when: (ctx: SimContext) => boolean;
  options: [SimOption, SimOption];
}

export const SIM_EVENTS: SimEventDef[] = [
  {
    id: 'wallet', title: '拾金', headline: '街头捡到一只鼓鼓的钱包！', icon: 'wallet',
    desc: '傍晚路过布津市集，你在石板路边捡到一只皮钱包，里面装着不少卢布，四下无人。',
    when: () => true,
    options: [
      { label: '交给巡捕房', hint: '稳妥', kind: 'safe', result: { coins: 100, text: `失主登门道谢，送上 100 ${CURRENCY.symbol} 酬谢。` } },
      { label: '悄悄据为己有', hint: '高风险 · 可能大赚', kind: 'risky', chance: 0.7, success: { coins: 800, text: `没人发现，你多了 800 ${CURRENCY.symbol}。` }, failure: { coins: -300, text: `被巡捕抓个正着，罚款 300 ${CURRENCY.symbol}。`, jail: { crime: '侵占财物', months: 1, chance: 0.5, text: '还被关进巡捕房拘留了一个月。' } } },
    ],
  },
  {
    id: 'cold', title: '寒潮', headline: '西伯利亚寒潮南下，气温骤降！', icon: 'snow',
    desc: '报纸说今冬将是十年来最冷的一个冬天，街上已有人冻伤。你的旧棉衣已经很薄了。',
    when: () => true,
    options: [
      { label: '添置冬衣', hint: '花点钱', kind: 'safe', requires: 300, result: { coins: -300, health: 0, text: '新棉衣暖和又厚实，平安过冬。' } },
      { label: '硬扛过去', hint: '有风险 · 省钱', kind: 'risky', chance: 0.5, success: { text: '咬咬牙挺过去了，什么事也没有。' }, failure: { health: -8, text: '受了风寒，大病一场。' } },
    ],
  },
  {
    id: 'tonic', title: '集市', headline: '集市来了卖补品的商贩', icon: 'herb',
    desc: '摊位上摆满了人参、鹿茸和各色药酒，旁边还有个摊子卖来路不明的便宜偏方。',
    when: () => true,
    options: [
      { label: '买正经补品', hint: '花钱养身', kind: 'safe', requires: 800, result: { coins: -800, health: 5, text: '补品药效扎实，气色好了不少。' } },
      { label: '买便宜偏方', hint: '有风险 · 可能更补', kind: 'risky', chance: 0.5, success: { health: 8, text: '偏方居然很灵，精神百倍。' }, failure: { health: -5, text: '偏方吃坏了肚子，躺了好几天。' } },
    ],
  },
  {
    id: 'cholera_rumor', title: '流言', headline: '城中传言霍乱又要来了', icon: 'alert',
    desc: '有人说码头区已经倒下好几个人，药铺的石灰和醋被抢购一空。',
    when: () => true,
    options: [
      { label: '闭门不出一阵子', hint: '稳妥 · 少赚点', kind: 'safe', result: { coins: -500, text: '躲了半个月，少挣了些钱，但平平安安。' } },
      { label: '照常出门', hint: '有风险', kind: 'risky', chance: 0.7, success: { text: '只是虚惊一场。' }, failure: { health: -12, text: '不幸染上急症，上吐下泻。' } },
    ],
  },
  {
    id: 'swim', title: '童年', headline: '小伙伴约你去河边游泳', icon: 'water',
    desc: '夏日炎炎，几个孩子吆喝着要去北城外的河湾里扎猛子。',
    when: (c) => c.age >= 8 && c.age <= 15,
    options: [
      { label: '不去', hint: '稳妥', kind: 'safe', result: { text: '你留在家里，什么也没发生。' } },
      { label: '跟着去', hint: '有风险 · 可能强身', kind: 'risky', chance: 0.7, success: { health: 3, text: '玩得痛快，身体也结实了。' }, failure: { health: -10, text: '呛水溺水，被救上来时吓坏了。' } },
    ],
  },
  {
    id: 'delivery', title: '童年', headline: '邻居请你帮忙送一趟货', icon: 'box',
    desc: '杂货铺的老板腿脚不便，想请你把一筐货送到城东，说好给些跑腿钱。',
    when: (c) => c.age >= 8 && c.age <= 15,
    options: [
      { label: '推辞', hint: '稳妥', kind: 'safe', result: { text: '你婉言推辞了。' } },
      { label: '帮忙送货', hint: '有风险 · 能挣钱', kind: 'risky', chance: 0.6, success: { coins: 200, text: `货送到了，老板给了 200 ${CURRENCY.symbol}。` }, failure: { health: -5, text: '路上摔了一跤，膝盖磕破了。' } },
    ],
  },
  {
    id: 'soup', title: '生计', headline: '教会在码头边设了施粥棚', icon: 'bowl',
    desc: '队伍排得很长；另一边，码头的工头正在吆喝招人扛包。',
    when: (c) => c.classId === 'beggar',
    options: [
      { label: '排队领粥', hint: '稳妥 · 填饱肚子', kind: 'safe', result: { health: 3, text: '一碗热粥下肚，身上暖和多了。' } },
      { label: '去码头抢活', hint: '有风险 · 能挣钱', kind: 'risky', chance: 0.6, success: { coins: 300, text: `扛了一天包，挣到 300 ${CURRENCY.symbol}。` }, failure: { health: -5, text: '被货箱砸伤了肩膀。' } },
    ],
  },
  {
    id: 'lend', title: '人情', headline: '老朋友上门借钱', icon: 'hand',
    desc: `多年的朋友说生意周转不开，想借 5,000 ${CURRENCY.symbol}，承诺三个月后连本带利归还。`,
    when: (c) => c.age >= 16,
    options: [
      { label: '婉言拒绝', hint: '稳妥', kind: 'safe', result: { text: '朋友有些失望地走了。' } },
      { label: '借给他', hint: '有风险 · 可能有利息', kind: 'risky', requires: 5000, chance: 0.6, success: { coins: 500, text: `朋友如约归还，还多给了 500 ${CURRENCY.symbol} 利息。` }, failure: { coins: -5000, text: `朋友杳无音讯，5,000 ${CURRENCY.symbol} 打了水漂。` } },
    ],
  },
  {
    id: 'gamble', title: '诱惑', headline: '有人邀你去地下赌局', icon: 'dice',
    desc: '酒馆后巷的赌坊灯火通明，听说昨天有人一夜翻了好几倍。',
    when: (c) => c.age >= 16,
    options: [
      { label: '不去', hint: '稳妥', kind: 'safe', result: { text: '你绕道回家了。' } },
      { label: `下注 2,000 ${CURRENCY.symbol}`, hint: '高风险 · 可能翻倍', kind: 'risky', requires: 2000, chance: 0.45, success: { coins: 4000, text: `手气正旺，赢了 4,000 ${CURRENCY.symbol}！` }, failure: { coins: -2000, text: `输得精光，2,000 ${CURRENCY.symbol} 没了。`, jail: { crime: '聚众赌博', months: 1, chance: 0.2, text: '散场时撞上巡捕查抄，被拘留了一个月。' } } },
    ],
  },
  {
    id: 'overtime', title: '职场', headline: '工头要大家连夜加班赶工', icon: 'clock',
    desc: '一批急单必须在月底交货，加班有额外的工钱，但已经有人累倒了。',
    when: (c) => c.age >= 16 && c.employed,
    options: [
      { label: '准时下班', hint: '稳妥', kind: 'safe', result: { text: '你按时回家休息。' } },
      { label: '留下加班', hint: '有风险 · 多挣钱', kind: 'risky', chance: 0.7, success: { coins: 1500, text: `熬了几个通宵，多挣了 1,500 ${CURRENCY.symbol}。` }, failure: { coins: 1500, health: -6, text: `多挣了 1,500 ${CURRENCY.symbol}，但累倒在工位上。` } },
    ],
  },
  {
    id: 'mine_invest', title: '投资', headline: '蒸汽工矿实业公开募资！', icon: 'factory',
    desc: '商界伙伴引荐了一处新兴的蒸汽采矿项目，前期勘探充满未知，但若成功将带来丰厚分红。',
    when: (c) => c.age >= 18 && c.coins >= 20000,
    options: [
      { label: '不投', hint: '稳妥', kind: 'safe', result: { text: '你决定把钱留在手里。' } },
      { label: `投资 20,000 ${CURRENCY.symbol}`, hint: '高风险 · 高回报', kind: 'risky', requires: 20000, chance: 0.55, success: { coins: 45000, text: `矿脉丰富，分红 45,000 ${CURRENCY.symbol}！` }, failure: { coins: -20000, text: `勘探失败，20,000 ${CURRENCY.symbol} 血本无归。` } },
    ],
  },
  {
    id: 'relatives', title: '人情', headline: '远房亲戚登门拜访', icon: 'users',
    desc: '一位多年不见的远房表亲带着一家老小上门，说是路过来看看。',
    when: (c) => c.age >= 18,
    options: [
      { label: '设宴款待', hint: '花点钱', kind: 'safe', requires: 1000, result: { coins: -1000, text: '宾主尽欢，亲戚满意而归。' } },
      { label: '推说没空', hint: '有风险', kind: 'risky', chance: 0.6, success: { text: '亲戚识趣地走了。' }, failure: { coins: -2000, text: `亲戚赖着不走，临走还借走了 2,000 ${CURRENCY.symbol}。` } },
    ],
  },
  {
    id: 'old_injury', title: '健康', headline: '旧伤又隐隐作痛', icon: 'bandage',
    desc: '年轻时落下的旧伤，一到阴雨天就疼得厉害。',
    when: (c) => c.age >= 40,
    options: [
      { label: '找大夫看看', hint: '花钱养身', kind: 'safe', requires: 3000, result: { coins: -3000, health: 5, text: '大夫开了几副药，疼痛缓解了。' } },
      { label: '忍着', hint: '有风险 · 省钱', kind: 'risky', chance: 0.5, success: { text: '过几天自己就好了。' }, failure: { health: -10, text: '越拖越重，卧床半月。' } },
    ],
  },
  {
    id: 'partner_shop', title: '投资', headline: '老相识邀你合伙开铺子', icon: 'store',
    desc: `他看中了北城主街的一间铺面，想做皮货生意，还差 50,000 ${CURRENCY.symbol} 本钱。`,
    when: (c) => c.age >= 35 && c.coins >= 50000,
    options: [
      { label: '不参与', hint: '稳妥', kind: 'safe', result: { text: '你婉拒了合伙的邀请。' } },
      { label: `出资 50,000 ${CURRENCY.symbol}`, hint: '高风险 · 高回报', kind: 'risky', requires: 50000, chance: 0.6, success: { coins: 90000, text: `生意兴隆，你分得 90,000 ${CURRENCY.symbol}。` }, failure: { coins: -50000, text: `铺子倒闭，50,000 ${CURRENCY.symbol} 亏光。` } },
    ],
  },
  {
    id: 'elixir', title: '江湖', headline: '江湖郎中兜售「长寿丹」', icon: 'pill',
    desc: `一位白须郎中声称他的丹药能延年益寿，一颗要价 5,000 ${CURRENCY.symbol}。`,
    when: (c) => c.age >= 60,
    options: [
      { label: '不买', hint: '稳妥', kind: 'safe', result: { text: '你摇摇头走开了。' } },
      { label: '买一颗', hint: '有风险 · 可能延寿', kind: 'risky', requires: 5000, chance: 0.3, success: { coins: -5000, health: 10, text: '居然真的精神矍铄起来。' }, failure: { coins: -5000, health: -5, text: '丹药里掺了铅粉，身体更差了。' } },
    ],
  },
  // ---------- 机遇：可能获得传家宝（第 34 题） ----------
  {
    id: 'army', title: '机遇', headline: '帝国军征兵告示贴满街头', icon: 'medal',
    desc: '南方边境局势紧张，帝国军正在招募志愿兵，服役期满者可获犒赏，作战英勇者更有勋章。',
    when: (c) => c.age >= 18 && c.age <= 35 && !c.ownedHeirlooms?.includes('army_medal'),
    options: [
      { label: '不报名', hint: '稳妥', kind: 'safe', result: { text: '你继续过着平静的日子。' } },
      { label: '应征入伍', hint: '高风险 · 可能获得勋章', kind: 'risky', chance: 0.6, success: { coins: 3000, heirloom: 'army_medal', text: `你在边境立下战功，荣获帝国军功勋章，退役时领到 3,000 ${CURRENCY.symbol} 犒赏。` }, failure: { health: -20, text: '你在一次冲突中负伤，提前退役。' } },
    ],
  },
  {
    id: 'rescue', title: '机遇', headline: '有人在河边落水了！', icon: 'ring',
    desc: '一位衣着华贵的小姐失足落入湍急的河水，岸边围观的人群一阵惊呼。',
    when: (c) => c.age >= 16 && !c.ownedHeirlooms?.includes('rescue_ring'),
    options: [
      { label: '大声呼救', hint: '稳妥', kind: 'safe', result: { text: '巡捕赶来把人救了上来。' } },
      { label: '跳下去救人', hint: '有风险 · 可能结下贵人', kind: 'risky', chance: 0.5, success: { coins: 2000, heirloom: 'rescue_ring', text: `你把人救上了岸。她的家族登门道谢，赠予家徽戒指与 2,000 ${CURRENCY.symbol}。` }, failure: { health: -10, text: '水流太急，你被冲出好远才爬上岸，大病一场。' } },
    ],
  },
  {
    id: 'antique', title: '机遇', headline: '旧货摊上有一只蒙尘的怀表', icon: 'watch',
    desc: `摊主说这是从一位破落贵族家里收来的，要价 3,000 ${CURRENCY.symbol}，真假难辨。`,
    when: (c) => c.age >= 16 && c.coins >= 3000 && !c.ownedHeirlooms?.includes('antique_watch'),
    options: [
      { label: '不买', hint: '稳妥', kind: 'safe', result: { text: '你摇摇头走开了。' } },
      { label: `花 3,000 ${CURRENCY.symbol} 买下`, hint: '有风险 · 可能是真古董', kind: 'risky', requires: 3000, chance: 0.4, success: { coins: -3000, heirloom: 'antique_watch', text: '经鉴定是真正的古董航海怀表！' }, failure: { coins: -3000, text: '拿去一验，原来是仿品。' } },
    ],
  },
  {
    id: 'kin_legacy', title: '机遇', headline: '远方老亲来信托付遗物', icon: 'gem',
    desc: '一位早年迁往南方的远房老亲辞世，遗嘱中提及留有家族旧物待你亲自前往奔丧清点。',
    when: (c) => c.age >= 18 && !c.ownedHeirlooms?.includes('kin_locket'),
    options: [
      { label: '寄信代为致意', hint: '稳妥', kind: 'safe', result: { text: '你寄去一份慰问信与香烛，此事就此作罢。' } },
      { label: '亲自奔丧清点遗物', hint: '有风险 · 可能继承旧物', kind: 'risky', chance: 0.65, success: { heirloom: 'kin_locket', text: '老亲的管家把遗嘱中留给你的银质家族怀坠郑重交到你手中。' }, failure: { coins: -1200, text: `长途奔波花去 1,200 ${CURRENCY.symbol} 路费，遗物早已被旁支瓜分一空。` } },
    ],
  },
  {
    id: 'house_cache', title: '机遇', headline: '修缮老宅时发现中空夹墙', icon: 'vase',
    desc: `泥瓦匠修补老宅地窖时敲出空响，怀疑墙后藏有旧朝窖藏，拆墙复原需工费 4,000 ${CURRENCY.symbol}。`,
    when: (c) => c.age >= 20 && c.coins >= 4000 && !c.ownedHeirlooms?.includes('cellar_goblet'),
    options: [
      { label: '只做简单修补', hint: '稳妥', kind: 'safe', result: { text: '你让泥瓦匠糊好裂缝，省去一笔开销。' } },
      { label: `花 4,000 ${CURRENCY.symbol} 拆墙深挖`, hint: '有风险 · 可能发现窖藏', kind: 'risky', requires: 4000, chance: 0.45, success: { coins: -4000, heirloom: 'cellar_goblet', text: '夹墙后藏着一只封存百年的古铜鎏金圣杯！' }, failure: { coins: -4000, text: '拆开后只有几块腐朽的旧木板，白花了一笔工钱。' } },
    ],
  },
  {
    id: 'caravan_trade', title: '机遇', headline: '过境商队暗中出售古星盘', icon: 'map',
    desc: `一支来自里海南岸的商队在城郊歇脚，领队愿以 6,000 ${CURRENCY.symbol} 换出随行的一件波斯古星盘，真伪难辨。`,
    when: (c) => c.age >= 18 && c.coins >= 6000 && !c.ownedHeirlooms?.includes('caravan_astrolabe'),
    options: [
      { label: '只看热闹不买', hint: '稳妥', kind: 'safe', result: { text: '你在商队营地逛了一圈便回去了。' } },
      { label: `出价 6,000 ${CURRENCY.symbol} 换下星盘`, hint: '有风险 · 可能是稀世珍品', kind: 'risky', requires: 6000, chance: 0.5, success: { coins: -6000, heirloom: 'caravan_astrolabe', text: '行家验明这是真品丝路黄铜星盘，堪称稀世珍品！' }, failure: { coins: -6000, text: '仔细擦洗后发现只是近代仿铸的摆件，亏了一笔。' } },
    ],
  },
  {
    id: 'zhanguo_shuyi_find', title: '机遇', headline: '旧书肆密阁惊现古术伊语孤卷', icon: 'scroll',
    desc: `一位没落古籍藏家私下拿出一匣以古术伊语书写的百国史卷，称系失传多年的《战国传》原初传本，索价 30,000 ${CURRENCY.symbol}。`,
    when: (c) => c.age >= 20 && c.coins >= 30000 && !c.ownedHeirlooms?.includes('zhanguo_shuyi'),
    options: [
      { label: '婉拒离开', hint: '稳妥', kind: 'safe', result: { text: '你担心遇上赝品，谢绝了这笔交易。' } },
      { label: `出资 30,000 ${CURRENCY.symbol} 收购古卷`, hint: '高风险 · 可能是传世孤本', kind: 'risky', requires: 30000, chance: 0.35, success: { coins: -30000, heirloom: 'zhanguo_shuyi', text: '经古文字学者考订，此匣确为稀世的《战国传》（古术伊语本）！' }, failure: { coins: -30000, text: '展开后发现只是近代仿写的残页拼凑本，白花了一大笔钱。' } },
    ],
  },
  {
    id: 'zhanguo_aminoac_find', title: '机遇', headline: '修道院藏书楼清理阿龙时期旧抄', icon: 'book',
    desc: `城郊古修道院整理地下书库，发掘出一批阿龙帝国时期的古阿米诺斯语典籍，院长愿以 15,000 ${CURRENCY.symbol} 捐资换取整理与受赠资格。`,
    when: (c) => c.age >= 18 && c.coins >= 15000 && !c.ownedHeirlooms?.includes('zhanguo_old_aminoac'),
    options: [
      { label: '只捐少量香火钱', hint: '稳妥', kind: 'safe', result: { text: '你礼貌致意后离开，没有参与旧籍整理。' } },
      { label: `捐资 15,000 ${CURRENCY.symbol} 资助整理`, hint: '有风险 · 可能获赠古译本', kind: 'risky', requires: 15000, chance: 0.45, success: { coins: -15000, heirloom: 'zhanguo_old_aminoac', text: '书库深处竟藏有一册完整的《战国传》（古阿米诺斯语本），院长郑重赠予你的家族！' }, failure: { coins: -15000, text: '清理出的多为寻常账簿与残破赞美诗，没有寻得珍本。' } },
    ],
  },
  {
    id: 'dongtu_manual_find', title: '机遇', headline: '古教堂翻修时寻得羊皮营造残卷', icon: 'scroll',
    desc: `老城教堂拆修钟楼梁柱时从砖匣里翻出一卷泛黄羊皮古籍，传闻记载着东土圣僧当年亲授的营造绝学，教区希望有人出资 12,000 ${CURRENCY.symbol} 协助修缮换取典藏权。`,
    when: (c) => c.age >= 18 && c.coins >= 12000 && !c.ownedHeirlooms?.includes('dongtu_architecture'),
    options: [
      { label: '留给教区自行处置', hint: '稳妥', kind: 'safe', result: { text: '你没有插手此事，照常回家。' } },
      { label: `捐资 12,000 ${CURRENCY.symbol} 协修换藏`, hint: '有风险 · 可能是东土营造法录', kind: 'risky', requires: 12000, chance: 0.45, success: { coins: -12000, heirloom: 'dongtu_architecture', text: '经工匠与学者共同查验，这正是失传已久的《东土圣僧亲传营造法录》！' }, failure: { coins: -12000, text: '羊皮卷受潮严重，字迹大多漫漶难辨，只得作罢。' } },
    ],
  },
  {
    id: 'yuantian_scripture_find', title: '机遇', headline: '卡拉库姆行脚学者暗中展示古经', icon: 'book',
    desc: `一位自卡拉库姆山麓远道而来的行脚学者找上门，称手中有“神使”传下的天原教典籍原本，愿以 25,000 ${CURRENCY.symbol} 托付给重信守诺的家族珍藏。`,
    when: (c) => c.age >= 20 && c.coins >= 25000 && !c.ownedHeirlooms?.includes('yuantian_scripture'),
    options: [
      { label: '谢绝来意', hint: '稳妥', kind: 'safe', result: { text: '你婉拒了行脚学者的请求，他背起行囊悄然离去。' } },
      { label: `出资 25,000 ${CURRENCY.symbol} 迎请珍藏`, hint: '高风险 · 可能是天原教圣典', kind: 'risky', requires: 25000, chance: 0.35, success: { coins: -25000, heirloom: 'yuantian_scripture', text: '打开丝囊细读，字句古奥宏阔，确系天原教根本典籍《原天神经》！' }, failure: { coins: -25000, text: '学者收钱后连夜失踪，留下的只是一册民间杂抄故事。' } },
    ],
  },
  {
    id: 'grandkids', title: '天伦', headline: '孙辈们来看望你了', icon: 'baby',
    desc: '孩子们带着小孙子小孙女回家，一屋子热热闹闹。',
    when: (c) => c.age >= 60 && c.hasChildren,
    options: [
      { label: '发红包', hint: '花点钱 · 开心', kind: 'safe', requires: 1000, result: { coins: -1000, health: 3, text: '看着孩子们欢天喜地，你心情大好。' } },
      { label: '不发', hint: '无事', kind: 'risky', chance: 1, success: { text: '一家人吃了顿团圆饭。' }, failure: { text: '一家人吃了顿团圆饭。' } },
    ],
  },
];

/** 犯罪推演事件（第 67.7 题）：冒险失败入狱 3–12 个月 */
export const CRIME_EVENTS: SimEventDef[] = [
  {
    id: 'smuggle', title: '诱惑', headline: '码头有人找你夹带俄货', icon: 'box',
    desc: '俄国人垄断了厅和港的贸易，私下夹带一箱货就能赚上一大笔，前提是别被关税局查到。',
    when: (c) => c.age >= 16,
    options: [
      { label: '拒绝', hint: '稳妥', kind: 'safe', result: { text: '你摇摇头走开了。' } },
      { label: '夹带一箱', hint: '高风险 · 可能坐牢', kind: 'risky', chance: 0.5, success: { coins: 6000, text: `货物顺利出手，赚了 6,000 ${CURRENCY.symbol}。` }, failure: { text: '被关税局当场查获。', jail: { crime: '走私', months: 6 } } },
    ],
  },
  {
    id: 'theft', title: '诱惑', headline: '富商的钱袋没系紧', icon: 'wallet',
    desc: '集市人挤人，前面那位富商腰间的钱袋口敞着，周围没人注意。',
    when: (c) => c.age >= 16,
    options: [
      { label: '走开', hint: '稳妥', kind: 'safe', result: { text: '你挤出人群，没再回头。' } },
      { label: '顺手摸走', hint: '高风险 · 可能坐牢', kind: 'risky', chance: 0.6, success: { coins: 1500, text: `得手了，钱袋里有 1,500 ${CURRENCY.symbol}。` }, failure: { text: '被富商的随从当场按住。', jail: { crime: '偷窃', months: 3 } } },
    ],
  },
  {
    id: 'brawl', title: '冲突', headline: '酒馆里有人辱骂你的家族', icon: 'alert',
    desc: '邻桌的醉汉指名道姓地嘲笑你家，酒馆里的人都看着你。',
    when: (c) => c.age >= 16,
    options: [
      { label: '忍气吞声', hint: '稳妥', kind: 'safe', result: { text: '你放下酒杯离开了酒馆。' } },
      { label: '动手教训他', hint: '有风险 · 可能坐牢', kind: 'risky', chance: 0.5, success: { health: -3, text: '三拳两脚把人打趴下，出了口恶气。' }, failure: { health: -8, text: '打得头破血流，巡捕赶到把你带走。', jail: { crime: '斗殴', months: 3 } } },
    ],
  },
  {
    id: 'forgery', title: '诱惑', headline: '同僚邀你伪造货运票据', icon: 'clock',
    desc: '只要在提单上多添一笔，就能和他平分多出来的货款。',
    when: (c) => c.age >= 18 && c.employed,
    options: [
      { label: '回绝', hint: '稳妥', kind: 'safe', result: { text: '你装作没听懂。' } },
      { label: '合伙干一票', hint: '高风险 · 可能坐牢', kind: 'risky', chance: 0.55, success: { coins: 10000, text: `账目没被查出，分到 10,000 ${CURRENCY.symbol}。` }, failure: { text: '稽查员对账时发现了破绽。', jail: { crime: '伪造票据', months: 12 } } },
    ],
  },
  {
    id: 'noble_clash', title: '冲突', headline: '街上冲撞了贵族的马车', icon: 'alert',
    desc: '你躲闪不及撞上了贵族的马车，车夫扬起马鞭，车里的老爷探出头来破口大骂。',
    when: (c) => c.age >= 16 && (c.classId === 'beggar' || c.classId === 'commoner'),
    options: [
      { label: '跪地赔罪', hint: '稳妥 · 吃点苦头', kind: 'safe', result: { health: -3, text: '挨了几鞭子，老爷骂骂咧咧地走了。可以到法院起诉他伤人。', lawsuit: { title: '起诉贵族伤人', defendant: '鞭打你的贵族', claim: 3000, noble: true } } },
      { label: '据理力争', hint: '高风险 · 可能坐牢', kind: 'risky', chance: 0.2, success: { text: '围观的百姓纷纷帮腔，老爷悻悻离去。' }, failure: { text: '巡捕以冲撞贵族的罪名把你押进大牢。', jail: { crime: '冲撞贵族', months: 3 } } },
    ],
  },
];
SIM_EVENTS.push(...CRIME_EVENTS);

/** 受害事件（第 67.6 题）：受损后可到法院起诉追回 */
export const VICTIM_EVENTS: SimEventDef[] = [
  {
    id: 'swindled', title: '诱惑', headline: '有人兜售铁路股份认购证', icon: 'store',
    desc: '一位体面的先生说北城铁路就要开工，认购证转手就能翻倍，只剩最后几张。',
    when: (c) => c.age >= 18 && c.coins >= 5000,
    options: [
      { label: '不买', hint: '稳妥', kind: 'safe', result: { text: '你没有理会他。' } },
      { label: `买下 5,000 ${CURRENCY.symbol}`, hint: '高风险 · 可能翻倍', kind: 'risky', requires: 5000, chance: 0.3, success: { coins: 5000, text: `认购证真的涨了，净赚 5,000 ${CURRENCY.symbol}。` }, failure: { coins: -5000, text: '认购证是伪造的，那位先生早已不见踪影。可以到法院起诉追讨。', lawsuit: { title: '起诉诈骗', defendant: '兜售假认购证的骗子', claim: 5000 } } },
    ],
  },
  {
    id: 'wage_theft', title: '纠纷', headline: '东家拖欠你两个月工钱', icon: 'factory',
    desc: '东家说生意周转不开，工钱下个月再说，可下个月又是下个月。',
    when: (c) => c.age >= 16 && c.employed,
    options: [
      { label: '去法院告他', hint: '稳妥 · 打官司', kind: 'safe', result: { text: '你到法院递了状子，等着开庭。', lawsuit: { title: '起诉欠薪', defendant: '拖欠工钱的东家', claim: 4000 } } },
      { label: '带人上门讨', hint: '有风险', kind: 'risky', chance: 0.5, success: { coins: 4000, text: `东家怕事闹大，当场结清 4,000 ${CURRENCY.symbol}。` }, failure: { health: -5, text: '被东家的打手轰了出来。还可以到法院起诉。', lawsuit: { title: '起诉欠薪', defendant: '拖欠工钱的东家', claim: 4000 } } },
    ],
  },
  {
    id: 'robbery', title: '意外', headline: '夜路上遇到劫匪', icon: 'alert',
    desc: '巷口窜出两个蒙面人，刀尖抵着你的腰。',
    when: (c) => c.age >= 16 && c.coins >= 1000,
    options: [
      { label: '交出钱包', hint: '稳妥 · 破财', kind: 'safe', requires: 1000, result: { coins: -1000, text: '劫匪拿了钱扬长而去。巡捕事后抓到了人，可以起诉追赃。', lawsuit: { title: '起诉抢劫', defendant: '落网的劫匪', claim: 1000 } } },
      { label: '奋力反抗', hint: '有风险', kind: 'risky', chance: 0.4, success: { text: '你大喊着扑上去，劫匪被吓跑了。' }, failure: { coins: -1000, health: -10, text: '被刺伤了胳膊，钱也被抢走。巡捕事后抓到了人，可以起诉追赃。', lawsuit: { title: '起诉抢劫', defendant: '落网的劫匪', claim: 1000 } } },
    ],
  },
];
SIM_EVENTS.push(...VICTIM_EVENTS);

export interface SimEventInstance {
  uid: string;
  defId: string;
  year: number;
  month: number;
}

export const eventDef = (inst: SimEventInstance): SimEventDef | undefined => SIM_EVENTS.find((e) => e.id === inst.defId);

/** 每月抽取：50% 概率从符合条件的事件中随机抽一张，否则返回 null（本月无事发生） */
// 同一事件的冷却：12 个月内不再出现，正在等待处理的事件也不会再抽到（避免一年内多条一模一样的日志）
export const EVENT_COOLDOWN_MONTHS = 12;
export const SIM_RECENT_KEY = 'amigo_sim_recent';

/** 事件 id → 最近一次出现的月份（年 × 12 + 月） */
export const readSimRecent = (): Record<string, number> => {
  try {
    const v = JSON.parse(localStorage.getItem(SIM_RECENT_KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch (err) {
    console.warn('[推演] 读取事件冷却记录失败', err);
    return {};
  }
};

export const recordSimRecent = (defId: string, year: number, month: number) => {
  try {
    localStorage.setItem(SIM_RECENT_KEY, JSON.stringify({ ...readSimRecent(), [defId]: year * 12 + month }));
  } catch (err) {
    console.warn('[推演] 保存事件冷却记录失败', err);
  }
};

export const rollMonthlyEvent = (
  ctx: SimContext,
  year: number,
  month: number,
  rng: () => number = Math.random,
  recent: Record<string, number> = {},
  pendingDefIds: string[] = [],
): SimEventInstance | null => {
  if (rng() >= EVENT_CHANCE) return null;
  const now = year * 12 + month;
  const pool = SIM_EVENTS.filter(
    (e) => e.when(ctx) && !pendingDefIds.includes(e.id) && !(recent[e.id] !== undefined && now - recent[e.id] < EVENT_COOLDOWN_MONTHS),
  );
  if (pool.length === 0) return null;
  const def = pool[Math.floor(rng() * pool.length)];
  return { uid: `${def.id}_${year}_${month}_${Math.floor(rng() * 1e6)}`, defId: def.id, year, month };
};

export interface Resolution {
  coins: number;
  health: number;
  score: number;
  text: string;
  /** 冒险选项是否成功（稳妥选项为 null） */
  succeeded: boolean | null;
  /** 声望变动（历史大事件使用） */
  reputation?: number;
  heirloom?: string;
  /** 入狱（已按概率判定） */
  jail?: { crime: string; months: number };
  /** 仅记录前科不入狱（如逃避兵役） */
  criminalRecord?: { crime: string };
  /** 可到法院起诉 */
  lawsuit?: LawsuitOutcome;
  /** 1878 资助结社获得的秘密结社引荐资格 */
  grantSecretSociety?: boolean;
  /** 1914 一战征兵开始服役的月数 */
  startMilitaryService?: number;
  /** 历史大事件结构化结算信息 */
  optionId?: string;
  outcomeVariant?: string;
  extraAmount?: number;
}

/** 按概率判定结果是否入狱，入狱时把说明接在结果文字后 */
const applyJail = (r: Outcome, rng: () => number): { text: string; jail?: { crime: string; months: number } } => {
  if (!r.jail) return { text: r.text };
  if (r.jail.chance !== undefined && rng() >= r.jail.chance) return { text: r.text };
  return { text: r.jail.text ? `${r.text}${r.jail.text}` : r.text, jail: { crime: r.jail.crime, months: r.jail.months } };
};

export const resolveOption = (option: SimOption, rng: () => number = Math.random): Resolution => {
  if (option.kind === 'safe') {
    const r = option.result ?? { text: '' };
    return { coins: r.coins ?? 0, health: r.health ?? 0, score: SCORE_SAFE, text: r.text, succeeded: null, heirloom: r.heirloom, lawsuit: r.lawsuit };
  }
  const ok = rng() < (option.chance ?? 0.5);
  const r = (ok ? option.success : option.failure) ?? { text: '' };
  const j = applyJail(r, rng);
  return { coins: r.coins ?? 0, health: r.health ?? 0, score: ok ? SCORE_RISK_SUCCESS : SCORE_RISK_FAILURE, text: j.text, succeeded: ok, heirloom: r.heirloom, jail: j.jail, lawsuit: r.lawsuit };
};

/** 选项是否因现金不足而不可选 */
export const optionBlocked = (option: SimOption, coins: number): string | null =>
  option.requires && coins < option.requires ? i18n.t('sim:blocked', { amount: option.requires.toLocaleString(), symbol: CURRENCY.symbol }) : null;

/** 返回当前语言下的推演事件卡片文本 */
export const simEventText = (def: SimEventDef): { title: string; headline: string; desc: string } => {
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const params = { symbol: CURRENCY.symbol };
  return {
    title: translate(`sim:events.${def.id}.title`, { ...params, defaultValue: def.title }),
    headline: translate(`log:simEvents.${def.id}.headline`, { ...params, defaultValue: def.headline }),
    desc: translate(`sim:events.${def.id}.desc`, { ...params, defaultValue: def.desc }),
  };
};

/** 返回当前语言下的推演事件选项文案 */
export const simOptionText = (def: SimEventDef, idx: number): { label: string; hint: string } => {
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const opt = def.options[idx];
  const params = { symbol: CURRENCY.symbol };
  return {
    label: translate(`log:simEvents.${def.id}.opt${idx}`, { ...params, defaultValue: opt?.label ?? '' }),
    hint: translate(`sim:events.${def.id}.hint${idx}`, { ...params, defaultValue: opt?.hint ?? '' }),
  };
};

/** 返回当前语言下的推演事件结算叙述 */
export const simResultText = (def: SimEventDef, idx: number, result: Resolution): string => {
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const params = { symbol: CURRENCY.symbol };
  const key = idx === 0 ? `log:simEvents.${def.id}.r0` : result.succeeded ? `log:simEvents.${def.id}.r1s` : `log:simEvents.${def.id}.r1f`;
  let text = translate(key, { ...params, defaultValue: result.text });
  if (result.jail && idx === 1 && !result.succeeded) {
    const extra = translate(`log:simEvents.${def.id}.r1j`, { ...params, defaultValue: '' });
    if (extra) {
      text = `${text}${extra}`;
    }
  }
  return text;
};
