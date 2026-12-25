import { CURRENCY } from '../data/seasons';
import i18n from '../i18n';
import { MIN_WORK_AGE } from './monthly';
import { LicenseId, meetsLicense } from './vehicles';
import { barredByRecord } from './prison';

/** 正式岗位定义 */
export interface JobPosition {
  id: string;
  title: string;
  category: string;
  department: string;
  dailySalary: number;
  reqSkill: string;
  iconName: string;
  badge: string;
  badgeColor: string;
  desc: string;
  responsibilities: string[];
  requiresLicense?: LicenseId;
}

/** 招聘单位档案 */
export interface CompanyInfo {
  name: string;
  type: string;
  established: string;
  scale: string;
  location: string;
  registeredCapital: string;
  desc: string;
  benefits: string[];
}

/** 岗位筛选排序方式 */
export type JobSortBy = 'default' | 'salary_desc' | 'salary_asc';

/** 岗位分类筛选「全部」取值 */
export const JOB_CATEGORY_ALL = 'all';

/** 岗位大厅分类筛选列表 */
export const JOB_CATEGORIES = [
  JOB_CATEGORY_ALL,
  '政法治安',
  '工程采掘',
  '金融文职',
  '教育医疗',
  '交通海事',
  '工业制造',
  '体育文娱',
] as const;

export const CURRENT_JOB_KEY = 'amigo_current_job_id';
export const JOB_HISTORY_KEY = 'amigo_job_history';

export const JOB_POSITIONS: JobPosition[] = [
  {
    id: 'j1',
    title: '俄文通译',
    category: '金融文职',
    department: '帝国涉外洋务局',
    dailySalary: 1200,
    reqSkill: '俄语流利 · 学识≥30',
    iconName: 'Compass',
    badge: '外交文职',
    badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/50',
    desc: '负责对俄贸易提单、远东边境照会与商务合同的俄语同声翻译与文书校验。',
    responsibilities: ['同声笔译对外照会', '校验港口边贸提单', '接待涉外领事代表'],
  },
  {
    id: 'j2',
    title: '巡捕',
    category: '政法治安',
    department: '中央巡捕房',
    dailySalary: 1050,
    reqSkill: '格斗基础 · 体魄≥25',
    iconName: 'Shield',
    badge: '治安公职',
    badgeColor: 'bg-red-500/20 text-red-300 border-red-500/50',
    desc: '负责租界与街道巡视、治安维护、查验盘问嫌疑人员及维护市容秩序。',
    responsibilities: ['街区例行治安巡逻', '盘查无证边境人员', '调解市井治安纠纷'],
  },
  {
    id: 'j3',
    title: '关税稽查员',
    category: '政法治安',
    department: '边境帝国关税局',
    dailySalary: 1500,
    reqSkill: '心细如发 · 学识≥35',
    iconName: 'FileText',
    badge: '海关财政',
    badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
    desc: '驻守边境海关与港口货栈，核验出入境货运清单、查验夹带税品与开具关税凭单。',
    responsibilities: ['登船抽查货柜清单', '征收违禁品关税', '核验关票与纳税印花'],
  },
  {
    id: 'j4',
    title: '交易所代理经纪人',
    category: '金融文职',
    department: '帝国证券交易所',
    dailySalary: 2200,
    reqSkill: '敏锐嗅觉 · 资本≥5万',
    iconName: 'TrendingUp',
    badge: '高薪金融',
    badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50',
    desc: '代理客户在证券交易所撮合股票买卖、盯盘跑单与出具每日大盘行情分析报告。',
    responsibilities: ['撮合买卖股票订单', '撰写每日盘面研报', '盯防股市多空爆仓'],
  },
  {
    id: 'j5',
    title: '铁路司炉工',
    category: '工程采掘',
    department: '远东铁路局总工务段',
    dailySalary: 950,
    reqSkill: '吃苦耐劳 · 体魄≥30',
    iconName: 'Flame',
    badge: '重工体力',
    badgeColor: 'bg-orange-500/20 text-orange-300 border-orange-500/50',
    desc: '负责远东蒸汽机车锅炉的高强度铲煤、加水与气压监测，确保列车准点发车。',
    responsibilities: ['连续铲煤维持锅炉气压', '检查蒸汽阀门密封性', '配合司机按时发车'],
  },
  {
    id: 'j6',
    title: '矿井工',
    category: '工程采掘',
    department: '阿穆尔重工采矿场',
    dailySalary: 1100,
    reqSkill: '耐受恶劣环境 · 体魄≥35',
    iconName: 'Cpu',
    badge: '硬核采掘',
    badgeColor: 'bg-stone-500/20 text-stone-300 border-stone-500/50',
    desc: '深入地下数百米矿道开凿矿石、安放支护木桩与运送矿车，体力消耗极大。',
    responsibilities: ['开采高纯度铁矿石', '加固地下支撑巷道', '清运重型运矿拖车'],
  },
  {
    id: 'j7',
    title: '伐木场巡林员',
    category: '工程采掘',
    department: '北方兴安林业局',
    dailySalary: 880,
    reqSkill: '野外生存 · 体魄≥20',
    iconName: 'Compass',
    badge: '林业巡视',
    badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50',
    desc: '巡查原始森林伐木场、防止非法盗伐、测算原木胸径与防范森林火灾。',
    responsibilities: ['巡视百里森林防火带', '标记可砍伐优质原木', '查抄私砍盗伐队'],
  },
  {
    id: 'j8',
    title: '医院/诊所医务助手',
    category: '教育医疗',
    department: '布津综合医院',
    dailySalary: 980,
    reqSkill: '护理常识 · 心细体贴',
    iconName: 'Zap',
    badge: '医疗卫生',
    badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/50',
    desc: '协助医师消毒手术器具、整理诊室病历、配置基础药剂与协助照顾留观病人。',
    responsibilities: ['配置基础调理针剂', '消毒手术室与医疗器械', '照顾留观急救病人'],
  },
  {
    id: 'j9',
    title: '水电厂机械技师',
    category: '工业制造',
    department: '松花江水力发电总厂',
    dailySalary: 1800,
    reqSkill: '机械工程 · 学识≥35',
    iconName: 'Cpu',
    badge: '电力技术',
    badgeColor: 'bg-blue-600/20 text-blue-300 border-blue-600/50',
    desc: '维护发电机组水轮机、油压调节器与管道阀门，保障城市电网与水力稳定。',
    responsibilities: ['检修水轮发电机转子', '调校高压变压器线路', '监控厂区实时发受电'],
  },
  {
    id: 'j10',
    title: '俄语同文馆教员',
    category: '教育医疗',
    department: '皇家同文翻译学堂',
    dailySalary: 1600,
    reqSkill: '俄语精通 · 名望≥20',
    iconName: 'GraduationCap',
    badge: '名门授业',
    badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/50',
    desc: '教授学员俄语语法、公文写作与远东民俗，为各行各业培养涉外语言人才。',
    responsibilities: ['讲解俄语公文写作', '批改涉外学员试卷', '编撰新版涉外教材'],
  },
  {
    id: 'j11',
    title: '排字工',
    category: '工业制造',
    department: '帝国远东日报社印刷厂',
    dailySalary: 850,
    reqSkill: '手速敏捷 · 识字无误',
    iconName: 'FileText',
    badge: '报纸出版',
    badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50',
    desc: '在报社与印书馆按照手稿挑选铅字、反向排版、固定字盘与配合油墨压印。',
    responsibilities: ['挑选铅字反向组版', '调配快速干油墨', '校对头条新闻样张'],
  },
  {
    id: 'j12',
    title: '纺织厂工人',
    category: '工业制造',
    department: '第一纺织大工坊',
    dailySalary: 720,
    reqSkill: '眼疾手快 · 动作熟练',
    iconName: 'Building2',
    badge: '轻工流水',
    badgeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/50',
    desc: '操纵蒸汽织布机与细纱机，巡回接头、清理飞絮与检验布匹质量。',
    responsibilities: ['看管蒸汽飞梭织布机', '快速接断纱线头', '卷装棉布匹打捆'],
  },
  {
    id: 'j13',
    title: '远洋领航员',
    category: '交通海事',
    department: '海峡远洋航运工会',
    dailySalary: 2800,
    reqSkill: '航海观测 · 学识≥40',
    iconName: 'Anchor',
    badge: '高级航海',
    badgeColor: 'bg-sky-500/20 text-sky-300 border-sky-500/50',
    desc: '熟悉港口水深、暗礁与潮汐，手持海图引导万吨远洋轮船安全进出港湾。',
    responsibilities: ['测算港口水深与潮汐', '掌舵引导巨型货轮进港', '避开危险暗礁与沙洲'],
  },
  {
    id: 'j14',
    title: '律政士',
    category: '政法治安',
    department: '远东最高律政师公会',
    dailySalary: 2500,
    reqSkill: '精通法律 · 名望≥30',
    iconName: 'Scale',
    badge: '高端诉讼',
    badgeColor: 'bg-[#a68245]/20 text-[#eab308] border-[#a68245]/50',
    desc: '起草民商事诉状、代理法庭辩护与调解合同纠纷，熟悉大清律例与公约。',
    responsibilities: ['起草商业诉讼抗辩书', '出庭代理法庭辩护', '调解企业巨额合同纠纷'],
  },
  {
    id: 'j15',
    title: '缉私官',
    category: '政法治安',
    department: '帝国缉私总署',
    dailySalary: 1950,
    reqSkill: '武力强悍 · 体魄≥35',
    iconName: 'Shield',
    badge: '缉私特警',
    badgeColor: 'bg-red-600/20 text-red-400 border-red-600/50',
    desc: '带队登上可疑船只与货运火车进行突击搜查，查扣走私鸦片与违禁物资。',
    responsibilities: ['深夜突袭走私货船', '清点违禁军火与鸦片', '逮捕走私团伙头头'],
  },
  {
    id: 'j16',
    title: '抄录员',
    category: '金融文职',
    department: '市政档案文书馆',
    dailySalary: 650,
    reqSkill: '字迹工整 · 耐性极佳',
    iconName: 'FileText',
    badge: '基础文员',
    badgeColor: 'bg-gray-500/20 text-gray-300 border-gray-500/50',
    desc: '用钢笔与毛笔抄写政府案卷、商业账目与教会档案，要求字迹工整无误。',
    responsibilities: ['誊抄户籍与税务案卷', '整理过期商业契约', '抄录官方通告底稿'],
  },
  {
    id: 'j17',
    title: '教习',
    category: '教育医疗',
    department: '白山崇文书院',
    dailySalary: 1400,
    reqSkill: '经史通晓 · 学识≥25',
    iconName: 'GraduationCap',
    badge: '传统教头',
    badgeColor: 'bg-amber-600/20 text-amber-300 border-amber-600/50',
    desc: '在书院或新式学堂主持日常教学、督导学生经史子集与近代科学功课。',
    responsibilities: ['主持学堂晨诵与晚自习', '督导学生修习算术格物', '主持月度学业考评'],
  },
  {
    id: 'j18',
    title: '冠军',
    category: '体育文娱',
    department: '地下打斗黑擂台',
    dailySalary: 3200,
    reqSkill: '擂台战神 · 体魄≥50',
    iconName: 'Award',
    badge: '擂台传奇',
    badgeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/50 font-black',
    desc: '参加打斗竞技场、拳击大擂台与力量表演，用硬实力赢取丰厚出场费与奖金。',
    responsibilities: ['登台对决守擂挑战者', '完成力量举重表演', '横扫竞技场无敌记录'],
  },
  {
    id: 'j19',
    title: '煤炭工人',
    category: '工程采掘',
    department: '远东黑金煤炭堆场',
    dailySalary: 1000,
    reqSkill: '不怕脏累 · 体力充沛',
    iconName: 'Flame',
    badge: '煤炭采矿',
    badgeColor: 'bg-[#42454d]/40 text-gray-200 border-gray-600',
    desc: '负责煤矿堆场分拣、装卸煤车与煤质筛选，工作环境充满煤尘但需求巨大。',
    responsibilities: ['挑选优质无烟煤块', '装载百吨煤炭货运车', '清理煤渣与风选精煤'],
  },
  {
    id: 'j20',
    title: '炼油厂工人',
    category: '工业制造',
    department: '皇家火油分馏炼制厂',
    dailySalary: 1250,
    reqSkill: '化工基础 · 谨慎小心',
    iconName: 'Building2',
    badge: '石油化工',
    badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/50',
    desc: '监控分馏塔温度、取样测试煤油与润滑油纯度，操作高温高压管道设备。',
    responsibilities: ['观测煤油分馏塔温度', '灌装防爆铁桶煤油', '巡检高压蒸汽管线'],
  },
  {
    id: 'j21',
    title: '车夫',
    category: '交通海事',
    department: '北城车马行',
    dailySalary: 700,
    reqSkill: '持马车执照 · 识得街巷',
    iconName: 'Compass',
    badge: '需马车执照',
    badgeColor: 'bg-slate-500/20 text-slate-300 border-slate-500/50',
    desc: '替车马行赶车，接送往来北城各区的客人与货物，照料挽马与车具。',
    responsibilities: ['驾驭挽马接送客人', '照料马匹与车具', '熟记城中街巷捷径'],
    requiresLicense: 'carriage',
  },
  {
    id: 'j22',
    title: '马夫',
    category: '交通海事',
    department: '皇家御马场',
    dailySalary: 650,
    reqSkill: '吃苦耐劳 · 不怕脏累',
    iconName: 'Building2',
    badge: '马厩杂役',
    badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
    desc: '照料御马场的马匹：添草料、刷洗马身、清理马厩，跟着兽医学看马病。',
    responsibilities: ['按时添加草料与清水', '刷洗马匹打理鬃毛', '清扫马厩更换垫草'],
  },
  {
    id: 'j23',
    title: '驯马师',
    category: '体育文娱',
    department: '皇家御马场',
    dailySalary: 1100,
    reqSkill: '懂马性 · 骑术精湛',
    iconName: 'Award',
    badge: '驯养技艺',
    badgeColor: 'bg-orange-500/20 text-orange-300 border-orange-500/50',
    desc: '调教幼马上鞍拉车，为赛马会训练名驹，替权贵挑选良马。',
    responsibilities: ['调教幼马上鞍套车', '训练赛马冲刺耐力', '为买主相马估价'],
  },
];

export const COMPANY_DATA: Record<string, CompanyInfo> = {
  '帝国涉外洋务局': {
    name: '帝国涉外洋务局',
    type: '国有特许行政机关',
    established: '1862年',
    scale: '800 - 1500人',
    location: '首都布津外务大街18号领事馆区',
    registeredCapital: `1,800万 ${CURRENCY.symbol}`,
    desc: '阿米诺斯帝国专理涉外通商、外交领事事务及对俄边境贸易提单核验的核心行政机关。下设领事司、通商司与涉外同文翻译处，掌控远东多国边境贸易准入权。',
    benefits: ['享帝国公职津贴', '包午餐膳食', '年度出境考察', '配发官定制服'],
  },
  '中央巡捕房': {
    name: '中央巡捕房',
    type: '执法治安司法机构',
    established: '1875年',
    scale: '2000 - 5000人',
    location: '首都布津中央大街1号法政大楼',
    registeredCapital: `2,500万 ${CURRENCY.symbol}`,
    desc: '负责首都布津及各商埠租界治安秩序维持、突发治安事件处置与市容盘查的核心警察执法部门，配备骑警队、突击巡捕队与治安侦缉科。',
    benefits: ['高额执勤风险补贴', '医疗全额报销', '住房官邸分配', '勋章绩效奖励'],
  },
  '边境帝国关税局': {
    name: '边境帝国关税局',
    type: '海关财政征稽机关',
    established: '1880年',
    scale: '1000 - 3000人',
    location: '阿穆尔口岸海关大楼',
    registeredCapital: `3,000万 ${CURRENCY.symbol}`,
    desc: '掌控帝国远东边境口岸与海港货物进出口关税征收、验放凭单签发与缉私抽检，是帝国财政收入的重要支柱部门。',
    benefits: ['关口绩效高额奖金', '包吃住宿营', '退伍优先提拔', '专业关务培训'],
  },
  '帝国证券交易所': {
    name: '帝国证券交易所',
    type: '特许股份制金融机构',
    established: '1892年',
    scale: '300 - 800人',
    location: '金融街金融大厦交易大厅',
    registeredCapital: `8,000万 ${CURRENCY.symbol}`,
    desc: '帝国规模最大、交易最活跃的证券集中交易场所，涵盖铁路、矿业、航运与银行等数百家上市公司的股票与债券搓合交易。',
    benefits: ['行业顶尖薪资分红', '午间高档自助', '内幕研报优先获取', '年终巨额奖金'],
  },
  '远东铁路局总工务段': {
    name: '远东铁路局总工务段',
    type: '皇家重工国有企业',
    established: '1888年',
    scale: '10000+人',
    location: '远东铁路枢纽总站工务大楼',
    registeredCapital: `1.2亿 ${CURRENCY.symbol}`,
    desc: '横跨远东大平原的蒸汽机车与铁路线路运营维护总枢纽，下辖机务段、车辆段、电务段与调度中心，保障交通动脉畅通。',
    benefits: ['铁路职工免费乘车', '高温寒暑专项补贴', '家属医疗保障', '退休养老金待遇'],
  },
  '阿穆尔重工采矿场': {
    name: '阿穆尔重工采矿场',
    type: '特许重工业采掘企业',
    established: '1885年',
    scale: '3000 - 8000人',
    location: '阿穆尔黑山矿区1号采场',
    registeredCapital: `5,000万 ${CURRENCY.symbol}`,
    desc: '阿米诺斯帝国远东最大的铁矿石与稀有金属采掘基业，拥有深井开采设备与重型拖车运输队，为帝国军工与铁路提供原材料。',
    benefits: ['硬核采矿高日薪', '井下特别津贴', '免费高热量膳食', '工伤全额保险'],
  },
  '布津综合医院': {
    name: '布津综合医院',
    type: '公立高等医疗卫生机构',
    established: '1890年',
    scale: '500 - 1200人',
    location: '公卫路99号医疗园区',
    registeredCapital: `1,500万 ${CURRENCY.symbol}`,
    desc: '拥有现代西医外科、急诊科与药剂研究室的综合性三级医院，承担首都布津医疗救治、公卫防疫与医药教学重任。',
    benefits: ['医疗专家指导', '家属就医折扣', '舒适工作环境', '定期体检津贴'],
  },
  '松花江水力发电总厂': {
    name: '松花江水力发电总厂',
    type: '国家电力基础设施企业',
    established: '1898年',
    scale: '600 - 1500人',
    location: '松花江水利枢纽大坝区',
    registeredCapital: `4,500万 ${CURRENCY.symbol}`,
    desc: '利用松花江丰沛水力资源建立的巨型水电枢纽，拥有大口径水轮发电机组，为周边工业区与居民区提供稳定电力。',
    benefits: ['电力员工优惠用电', '高技术岗位津贴', '包宿包餐', '职业技能提升补助'],
  },
  '皇家同文翻译学堂': {
    name: '皇家同文翻译学堂',
    type: '高等名门语言教育学堂',
    established: '1870年',
    scale: '200 - 500人',
    location: '文化区同文路88号',
    registeredCapital: `1,000万 ${CURRENCY.symbol}`,
    desc: '帝国专门培养外交、通商、边政与公文翻译人才的皇家名校，拥有数十名俄语、德语与法文教习大师。',
    benefits: ['学术名望加成', '寒暑假带薪休假', '藏书馆免费借阅', '名门社会地位'],
  },
  '北城车马行': {
    name: '北城车马行',
    type: '民营客货运输车行',
    established: '1858年',
    scale: '100 - 300人',
    location: '北城驿道口车马驿站',
    registeredCapital: `120万 ${CURRENCY.symbol}`,
    desc: '城中最大的出租马车行，经营客运马车与货运大车，承接婚丧嫁娶、商号送货与驿站接驳。车夫须持交通署核发的马车执照。',
    benefits: ['供应午间干粮', '马厩值夜津贴', '车资分成', '冬季配发皮袄'],
  },
  '皇家御马场': {
    name: '皇家御马场',
    type: '皇室直属养马场',
    established: '1830年',
    scale: '300 - 800人',
    location: '北城西郊草场',
    registeredCapital: `600万 ${CURRENCY.symbol}`,
    desc: '为宫廷与骑兵繁育挽马、战马与名驹的皇家马场，每年春季举办赛马会，也向民间出售退役马匹。',
    benefits: ['包食宿', '赛马会观礼席位', '马匹折价认购', '年节赏银'],
  },
};

/** 按部门名读取单位详情，未单独收录的单位返回统一模板 */
export const getCompanyInfo = (deptName: string): CompanyInfo => {
  if (COMPANY_DATA[deptName]) {
    return COMPANY_DATA[deptName];
  }
  return {
    name: deptName,
    type: '帝国特许行业重点企事业单位',
    established: '1885年',
    scale: '500 - 2000人',
    location: '阿米诺斯首都布津 · 行业产业园区',
    registeredCapital: `2,000万 ${CURRENCY.symbol}`,
    desc: `${deptName}是阿米诺斯帝国在该行业领头设立的核心企事业单位，承担着帝国经济建设、社会保障与产业运营的重要职责。`,
    benefits: ['行业标准薪酬待遇', '包午餐与工作服', '定期工效奖金', '职业晋升通道'],
  };
};

const JOB_CATEGORY_KEY_MAP: Record<string, string> = {
  '政法治安': 'politics',
  '工程采掘': 'engineering',
  '金融文职': 'finance',
  '教育医疗': 'education',
  '交通海事': 'transport',
  '工业制造': 'industry',
  '体育文娱': 'sports',
};

const DEPARTMENT_KEY_MAP: Record<string, string> = {
  '帝国涉外洋务局': 'foreign_affairs',
  '中央巡捕房': 'police',
  '边境帝国关税局': 'customs',
  '帝国证券交易所': 'stock_exchange',
  '远东铁路局总工务段': 'far_east_railway',
  '阿穆尔重工采矿场': 'amur_mine',
  '北方兴安林业局': 'northern_forestry',
  '布津综合医院': 'bujin_hospital',
  '松花江水力发电总厂': 'songhua_hydro',
  '皇家同文翻译学堂': 'royal_academy',
  '帝国远东日报社印刷厂': 'imperial_daily',
  '第一纺织大工坊': 'first_textile',
  '海峡远洋航运工会': 'strait_shipping',
  '远东最高律政师公会': 'bar_association',
  '帝国缉私总署': 'anti_smuggling',
  '市政档案文书馆': 'municipal_archives',
  '白山崇文书院': 'baishan_academy',
  '地下打斗黑擂台': 'underground_arena',
  '远东黑金煤炭堆场': 'far_east_coal',
  '皇家火油分馏炼制厂': 'royal_refinery',
  '北城车马行': 'north_carriage',
  '皇家御马场': 'royal_stud',
};

const DETAILED_COMPANY_KEYS = new Set([
  'foreign_affairs',
  'police',
  'customs',
  'stock_exchange',
  'far_east_railway',
  'amur_mine',
  'bujin_hospital',
  'songhua_hydro',
  'royal_academy',
  'north_carriage',
  'royal_stud',
]);

/** 将岗位内部行业分类映射为当前语言显示文案 */
export const jobCategoryLabel = (category: string): string => {
  const key = JOB_CATEGORY_KEY_MAP[category];
  if (!key) {
    return category;
  }
  return i18n.t(`job:categories.${key}` as never, { defaultValue: category }) as string;
};

/** 将招聘单位内部名称映射为当前语言显示文案 */
export const departmentLabel = (department: string): string => {
  const key = DEPARTMENT_KEY_MAP[department];
  if (!key) {
    return department;
  }
  return i18n.t(`job:departments.${key}` as never, { defaultValue: department }) as string;
};

/** 读取岗位在当前语言下的展示文案 */
export const jobText = (job: JobPosition) => {
  const resp = i18n.t(`job:jobs.${job.id}.responsibilities` as never, { returnObjects: true }) as unknown;
  return {
    title: i18n.t(`job:jobs.${job.id}.title` as never, { defaultValue: job.title }) as string,
    department: departmentLabel(job.department),
    category: jobCategoryLabel(job.category),
    reqSkill: i18n.t(`job:jobs.${job.id}.reqSkill` as never, { defaultValue: job.reqSkill }) as string,
    badge: i18n.t(`job:jobs.${job.id}.badge` as never, { defaultValue: job.badge }) as string,
    desc: i18n.t(`job:jobs.${job.id}.desc` as never, { defaultValue: job.desc }) as string,
    responsibilities: Array.isArray(resp) ? (resp as string[]) : job.responsibilities,
  };
};

/** 读取招聘单位在当前语言下的展示文案 */
export const companyText = (info: CompanyInfo): CompanyInfo => {
  const deptKey = DEPARTMENT_KEY_MAP[info.name];
  const localizedName = departmentLabel(info.name);
  const compKey = deptKey && DETAILED_COMPANY_KEYS.has(deptKey) ? deptKey : 'fallback';
  const benefits = i18n.t(`job:companies.${compKey}.benefits` as never, { returnObjects: true }) as unknown;
  return {
    name: localizedName,
    type: i18n.t(`job:companies.${compKey}.type` as never, { defaultValue: info.type }) as string,
    established: i18n.t(`job:companies.${compKey}.established` as never, { defaultValue: info.established }) as string,
    scale: i18n.t(`job:companies.${compKey}.scale` as never, { defaultValue: info.scale }) as string,
    location: i18n.t(`job:companies.${compKey}.location` as never, { defaultValue: info.location }) as string,
    registeredCapital: i18n.t(`job:companies.${compKey}.capital` as never, {
      symbol: CURRENCY.symbol,
      defaultValue: info.registeredCapital,
    }) as string,
    desc: i18n.t(`job:companies.${compKey}.desc` as never, { name: localizedName, defaultValue: info.desc }) as string,
    benefits: Array.isArray(benefits) ? (benefits as string[]) : info.benefits,
  };
};

/** 读取当前在职岗位 id；空字符串或未存档时返回 null（待业） */
export const readCurrentJobId = (): string | null => {
  try {
    return localStorage.getItem(CURRENT_JOB_KEY) || null;
  } catch (err) {
    console.warn('[就业] 读取当前岗位失败', err);
    return null;
  }
};

/** 读取玩家曾任职的全部岗位 id（合并当前在职岗位并去重） */
export const readJobHistoryIds = (): string[] => {
  try {
    const history = JSON.parse(localStorage.getItem(JOB_HISTORY_KEY) || '[]');
    const current = readCurrentJobId();
    const ids: string[] = Array.isArray(history) ? history : [];
    return current && !ids.includes(current) ? [current, ...ids] : ids;
  } catch (err) {
    console.warn('[就业] 读取任职历史失败', err);
    return [];
  }
};

/** 按分类、关键字与薪资排序筛选岗位列表 */
export const filterAndSortJobs = (
  jobs: JobPosition[],
  options: { category: string; search: string; sortBy: JobSortBy },
): JobPosition[] => {
  const q = options.search.trim().toLowerCase();
  return jobs
    .filter((job) => {
      const jt = jobText(job);
      const matchCat = options.category === JOB_CATEGORY_ALL || job.category === options.category;
      const matchSearch =
        q === '' ||
        job.title.toLowerCase().includes(q) ||
        jt.title.toLowerCase().includes(q) ||
        job.department.toLowerCase().includes(q) ||
        jt.department.toLowerCase().includes(q) ||
        job.desc.toLowerCase().includes(q) ||
        jt.desc.toLowerCase().includes(q);
      return matchCat && matchSearch;
    })
    .sort((a, b) => {
      if (options.sortBy === 'salary_desc') {
        return b.dailySalary - a.dailySalary;
      }
      if (options.sortBy === 'salary_asc') {
        return a.dailySalary - b.dailySalary;
      }
      return 0;
    });
};

/** 应聘资格校验上下文 */
export interface JobApplicationContext {
  age: number;
  currentJobId: string | null;
  inPrison: boolean;
  inMilitaryService?: boolean;
  hasCriminalRecord: boolean;
  ownedLicenses: LicenseId[];
}

/** 应聘资格校验结果 */
export type JobApplicationCheck =
  | { ok: true }
  | { ok: false; reason: 'too_young' | 'already_in' | 'in_prison' | 'in_military' | 'barred' }
  | { ok: false; reason: 'need_license'; licenseId: LicenseId };

/** 校验玩家当前是否满足应聘指定岗位的全部条件 */
export const checkJobApplication = (job: JobPosition, ctx: JobApplicationContext): JobApplicationCheck => {
  if (ctx.age < MIN_WORK_AGE) {
    return { ok: false, reason: 'too_young' };
  }
  if (ctx.currentJobId === job.id) {
    return { ok: false, reason: 'already_in' };
  }
  if (ctx.inPrison) {
    return { ok: false, reason: 'in_prison' };
  }
  if (ctx.inMilitaryService) {
    return { ok: false, reason: 'in_military' };
  }
  if (barredByRecord(job, ctx.hasCriminalRecord)) {
    return { ok: false, reason: 'barred' };
  }
  if (!meetsLicense(job, ctx.ownedLicenses)) {
    return { ok: false, reason: 'need_license', licenseId: job.requiresLicense! };
  }
  return { ok: true };
};

/** 将新入职岗位加入履历列表顶部（保持去重） */
export const recordJobHistoryId = (prev: string[], jobId: string): string[] =>
  prev.includes(jobId) ? prev : [jobId, ...prev];
