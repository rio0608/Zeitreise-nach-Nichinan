import {
  SUPPORTED_LANGUAGES,
  EXTRA_UI_TRANSLATIONS,
  LanguageOption,
} from './extraLanguages';
import { FullSpotTranslation, SpotId, SpotTranslationMap } from './spotTypes';
import { SPOTS_EN_ZH_KO_TW } from './spotsLangEnZhKoTw';
import { SPOTS_SE_ASIA } from './spotsLangSeAsia';
import { SPOTS_FR_ES_DE } from './spotsLangFrEsDe';
import { SPOTS_IT_PT } from './spotsLangItPt';
import { SPOTS_RU_NL_AR } from './spotsLangRuNlAr';
import { SPOTS_HI_TR } from './spotsLangHiTr';

export type Language = 'ja' | 'en' | 'zh' | (string & {});
export { SUPPORTED_LANGUAGES };
export type { LanguageOption, FullSpotTranslation, SpotId, SpotTranslationMap };

export function isSupportedLanguage(code: string | null | undefined): code is Language {
  if (!code) return false;
  return SUPPORTED_LANGUAGES.some((l) => l.code === code);
}

export const ALL_SPOT_TRANSLATIONS: Record<string, SpotTranslationMap> = {
  ...SPOTS_EN_ZH_KO_TW,
  ...SPOTS_SE_ASIA,
  ...SPOTS_FR_ES_DE,
  ...SPOTS_IT_PT,
  ...SPOTS_RU_NL_AR,
  ...SPOTS_HI_TR,
};

export interface SpotTranslation {
  name: string;
  categoryLabel: string;
  area: string;
  description: string;
  daytimeHighlight: string;
  nighttimeHighlight: string;
  hours: string;
  nightHours?: string;
  tags: string[];
  reservationOptions?: string[];
  slideSubTitle?: string;
  slideTag?: string;
}

export const SPOT_TRANSLATIONS: Record<string, Record<'en' | 'zh', SpotTranslation>> = {
  'spot-sunmesse': {
    en: {
      name: 'Sunmesse Nichinan',
      categoryLabel: 'Scenic View & Moai',
      area: 'Nichinan Coast Area',
      description:
        'The only place in the world with 7 officially recognized full replicas of Easter Island Moai statues, set on a panoramic green hill overlooking the azure Pacific Ocean.',
      daytimeHighlight:
        'Marvel at the 7 giant Moai statues standing against the deep blue Pacific ocean with rolling hills and panoramic sea vistas!',
      nighttimeHighlight:
        'At dusk, capture dramatic silhouettes of the Moai statues against the crimson horizon during magic hour.',
      hours: '09:30 - 17:00 (Last entry 16:30 / Closed Wed)',
      tags: ['Moai Statues', 'Ocean View', 'Power Spot', 'Group Booking (15+)'],
    },
    zh: {
      name: '日南太阳花园（Sunmesse Nichinan）',
      categoryLabel: '绝景・复活节摩艾石像',
      area: '日南海岸地区',
      description:
        '全球唯一获得复活节岛官方正式授权完整复刻的7尊巨石摩艾像，矗立在俯瞰浩瀚太平洋的葱翠丘陵上，是日南最具代表性的象征景点。',
      daytimeHighlight:
        '以深蓝太平洋为背景排开的7尊复刻摩艾石像，以及辽阔无际的南国全景大草原！',
      nighttimeHighlight:
        '黄昏时分，摩艾石像的剪影映照在绯红水平线上，是令人赞叹的绝美摄影时段。',
      hours: '09:30 - 17:00（最后入园 16:30 / 周三休息）',
      tags: ['摩艾石像', '海景全景', '能量景点', '15人以上团体预约'],
    },
  },
  'spot-udo-shrine': {
    en: {
      name: 'Udo Shrine',
      categoryLabel: 'Historic Cave Shrine',
      area: 'Nichinan Coast Area',
      description:
        'An extraordinary Shinto shrine enshrined inside a natural sea cave on a rugged Pacific cliff. Famous for "Undama" (lucky stone) tossing into the turtle rock basin.',
      daytimeHighlight:
        'Vibrant vermilion main hall nestled inside a sea cave with crashing Pacific waves and the traditional Undama lucky stone toss!',
      nighttimeHighlight:
        'At twilight, lanterns illuminate the sacred coastal grounds as golden sunset reflects on the ocean waves.',
      hours: '06:00 - 18:00 (Apr-Sep) / 07:00 - 17:00 (Oct-Mar)',
      tags: ['Cave Shrine', 'Undama Toss', 'Good Luck & Safe Birth', 'National Scenic Spot'],
    },
    zh: {
      name: '鹈户神宫（Udo Shrine）',
      categoryLabel: '名胜洞穴神社',
      area: '日南海岸地区',
      description:
        '全国极为罕见的座落于日向滩断崖海蚀洞穴之中的神社。向海中龟石的凹槽投掷“运玉”祈愿以求结缘、安产与开运而闻名。',
      daytimeHighlight:
        '太平洋狂澜拍击的悬崖海蚀洞穴内朱红色的壮丽本殿，以及趣味十足的“投运玉”开运体验！',
      nighttimeHighlight:
        '傍晚夕阳将大海染成金色，参道石灯笼亮起，展现神圣庄严的黄昏风貌。',
      hours: '06:00 - 18:00（4月〜9月）/ 07:00 - 17:00（10月〜3月）',
      tags: ['海蚀洞本殿', '投运玉祈愿', '结缘・安产', '国家指定名胜'],
    },
  },
  'spot-obi-castle': {
    en: {
      name: 'Obi Castle Town & Bamboo Lantern Walk',
      categoryLabel: 'Historical Town Walk',
      area: 'Obi Area',
      description:
        'Known as the "Little Kyoto of Kyushu," Obi preserves Edo-period stone walls, samurai residences, century-old Obi cedar trees, and carp swimming in crystal-clear water channels.',
      daytimeHighlight:
        'Stroll through ancient samurai residences and koi fish canals while sampling local Obi-ten and thick rolled omelet!',
      nighttimeHighlight:
        'Magical illumination of the historic castle gates and mossy stone walls by traditional Japanese bamboo lanterns.',
      hours: 'Facility visits: 09:30 - 17:00 / Night Lanterns: 18:00 - 21:30',
      nightHours: 'Bamboo Lantern Illumination 18:00 - 21:30 (Year-round)',
      tags: ['Little Kyoto of Kyushu', 'Samurai Residences', 'Bamboo Lantern Illumination', 'Obi-ten Gourmet'],
    },
    zh: {
      name: '饫肥城下町与竹灯笼漫步（九州小京都）',
      categoryLabel: '历史・古镇漫步',
      area: '饫肥地区',
      description:
        '拥有“九州小京都”美称的饫肥藩5万1千石古城町。保留着百年古杉、雄浑石垣与武士宅邸，清澈水渠中锦鲤畅游，入选日本重要传统建造物群保存地区。',
      daytimeHighlight:
        '漫步于江户初期的石垣、武士宅邸与锦鲤畅游的清溪旁，品尝当地特色饫肥天妇罗与厚烧玉子！',
      nighttimeHighlight:
        '入夜后，城门大手门与古朴石垣被梦幻般的和风竹灯笼点亮，尽享宁静悠闲的古城之夜。',
      hours: '设施参观 09:30 - 17:00 / 夜间竹灯笼点灯 18:00 - 21:30',
      nightHours: '竹灯笼点灯 18:00 - 21:30（全年常设）',
      tags: ['九州小京都', '武士宅邸', '竹灯笼夜景', '饫肥天美食'],
    },
  },
  'spot-ocean-kayak': {
    en: {
      name: 'Sakaimatsu Beach Sea Kayak Experience',
      categoryLabel: 'Marine Activity',
      area: 'Nichinan Coast / Nango Area',
      description:
        'Guided sea kayaking across the calm, crystal-clear emerald waters of Sakaimatsu Beach along the Nichinan Coast Quasi-National Park (Seasonal Jul-Sep, ¥5,000).',
      daytimeHighlight:
        'Paddle through crystal-clear emerald coastal waters and explore calm coves with an experienced instructor!',
      nighttimeHighlight: '(Daytime seasonal marine program; Jul-Sep)',
      hours: 'Jul–Sep Morning 09:30 / Afternoon 13:30 (Reservation required)',
      tags: ['Sea Kayaking', 'Crystal Waters', 'Instructor Included', 'Summer Marine'],
    },
    zh: {
      name: '日南海岸 荣松海滩海景皮划艇体验',
      categoryLabel: '海上户外体验',
      area: '日南海岸・南乡地区',
      description:
        '在日南海岸国定公园风平浪静、清澈见底的荣松海滩海域，由专业教练带领体验双人海景皮划艇（夏季7月〜9月限定・¥5,000）。',
      daytimeHighlight:
        '划行于透明度极高的翡翠绿海面上，探索岩礁与海湾的夏日数小时水上冒险！',
      nighttimeHighlight: '（7月〜9月白天场体验活动）',
      hours: '7月〜9月 上午 09:30 / 下午 13:30（需预约）',
      tags: ['海景皮划艇', '极高透明度', '含专业教练', '夏季限定'],
    },
  },
  'spot-aburatsu-bar': {
    en: {
      name: 'Aburatsu Red Brick Hall & Aburatsu Yotten',
      categoryLabel: 'Historic & Gourmet',
      area: 'Aburatsu Port Area',
      description:
        'Built in 1922, this registered cultural property red brick warehouse features a cafe and local produce space, alongside the adjacent Yotten dining and event plaza.',
      daytimeHighlight:
        'Taisho-era retro red brick heritage building and pleasant shopping arcade walk.',
      nighttimeHighlight:
        'Warm outdoor lights around the red brick hall and lively local restaurants at Aburatsu Yotten!',
      hours: 'Red Brick Hall 09:00 - 17:00 / Yotten ~22:00',
      nightHours: 'Aburatsu Yotten Evening Dining -22:00',
      tags: ['Red Brick Heritage', 'Local Dining', 'Aburatsu Port', 'Cafe'],
    },
    zh: {
      name: '油津红砖馆 ＆ 油津Yotten',
      categoryLabel: '历史建筑・美食',
      area: '油津港地区',
      description:
        '建于大正11年（1922年）的国家登录有形文化财红砖仓库“油津红砖馆”，旁邻集结当地美食与物产交流空间的油津Yotten。',
      daytimeHighlight:
        '感受大正浪漫怀旧风情的国家级红砖历史建筑与咖啡休闲时光。',
      nighttimeHighlight:
        '入夜后亮起温暖灯光，可在油津Yotten及周边品味日南乡土料理与精酿饮品！',
      hours: '油津红砖馆 09:00 - 17:00 / 油津Yotten 〜22:00',
      nightHours: '油津Yotten 晚间营业 〜22:00',
      tags: ['红砖仓库', '当地美食', '油津港', '历史建筑'],
    },
  },
  'spot-nango-onsen': {
    en: {
      name: 'Nango Coastal Scenic View & Prince Hotel Front',
      categoryLabel: 'Scenic Coast & Resort',
      area: 'Nango Area',
      description:
        'A scenic Pacific resort bay along the Nango coast. Note: Nango Prince Hotel hot spring bath is primarily for staying hotel guests (day-trip bathers should visit Hinata no Yado or Hotel Kitago).',
      daytimeHighlight:
        'Panoramic Pacific ocean view and cobalt-blue bay from the scenic Nango shoreline.',
      nighttimeHighlight:
        'Listen to rhythmic waves along the moonlit Nango coast under clear southern skies.',
      hours: 'Coastal view: Open 24 hours (Hotel bath: Stay guests only)',
      nightHours: 'Evening coastal promenade open',
      tags: ['Ocean View', 'Nango Coast', 'Resort Bay'],
    },
    zh: {
      name: '南乡海岸・南乡王子大酒店前海滨',
      categoryLabel: '海滨绝景・度假海岸',
      area: '南乡地区',
      description:
        '可近距离眺望太平洋翡翠绿海湾的南乡海岸绝景度假区（注：南乡王子大酒店浴场原则上仅限住客使用，一日游泡汤推荐前往日南天然温泉ひなたの宿或北乡度假酒店）。',
      daytimeHighlight:
        '将太平洋碧波与南乡群岛尽收眼底的南国海滨绝景散步。',
      nighttimeHighlight:
        '夜晚静谧的海湾漫步，伴随浪涛声与星空度过悠闲时光。',
      hours: '海岸观景 全天自由参观（酒店浴场原则上仅限住客）',
      nightHours: '海岸夜间散步自由开放',
      tags: ['太平洋海景', '南乡海岸', '海滨绝景'],
    },
  },
  'spot-katsuo-aburi': {
    en: {
      name: 'Nichinan Bonito Aburi-Ju (Uoryori Bibinya)',
      categoryLabel: 'Local Specialty Gourmet',
      area: 'Aburatsu / Nichinan Coast Area',
      description:
        'Savor Nichinan’s signature pole-and-line skipjack bonito seared over desktop charcoal at Uoryori Bibinya in Aburatsu (¥1,700 tax incl.). Enjoy 3 styles including soy glaze, sesame sauce, and dashi tea broth.',
      daytimeHighlight:
        'Enjoy Japan’s #1 pole-and-line bonito grilled at your table on miniature charcoal braziers for lunch (¥1,700)!',
      nighttimeHighlight: '(Lunch service 11:00 - 15:00 L.O. 14:30 / Closed Mondays)',
      hours: '11:00 - 15:00 (L.O. 14:30 / Closed Mondays)',
      tags: ['Single-Hook Bonito', 'Desktop Charcoal Grill', 'Nichinan Specialty', 'Lunch Spot'],
      reservationOptions: [
        'Nichinan Bonito Aburi-Ju (Standard)',
        'Bonito Aburi-Ju + Extra Marinated Bonito Plate ~60g (+¥350)',
      ],
    },
    zh: {
      name: '日南一本钓鲣鱼炙烤重（鱼料理 Bibinya）',
      categoryLabel: '当地招牌名物料理',
      area: '油津・日南海岸地区',
      description:
        '渔获量日本第一的日南名物“一本钓鲣鱼炙烤重”老牌名店（¥1,700含税）。在桌面七轮小炭炉现烤鲜美鲣鱼，一重三吃品味无限鲜香。',
      daytimeHighlight:
        '在桌面小炭炉微炙鲜美鲣鱼，搭配特制酱汁与高汤茶泡饭享用正宗午餐（¥1,700）！',
      nighttimeHighlight: '（午餐专营时段：11:00 - 15:00 L.O. 14:30 / 每周一公休）',
      hours: '11:00 - 15:00（L.O. 14:30 / 每周一公休）',
      tags: ['一本钓鲣鱼', '七轮炭火微烤', '日南必吃名物', '午餐名店'],
      reservationOptions: [
        '日南一本钓鲣鱼炙烤重（标准套餐）',
        '鲣鱼炙烤重＋追加腌渍鲣鱼替盘 约60g (+¥350)',
      ],
    },
  },
  'spot-stargazing-tour': {
    en: {
      name: 'Nichinan Coast Sakaimatsu Beach Stargazing Spot',
      categoryLabel: 'Night Scenic View',
      area: 'Nichinan Coast / Nango Area',
      description:
        'A quiet, dark oceanfront beach far from city lights where visitors can freely admire constellations and the Milky Way over the Pacific.',
      daytimeHighlight: '(Best visited after dusk for free stargazing)',
      nighttimeHighlight:
        'Admire the Milky Way with the naked eye from the dark sandy beach to the sound of gentle Pacific waves.',
      hours: 'Open 24 hours (Best stargazing after sunset, weather permitting)',
      nightHours: 'Best after sunset',
      tags: ['Milky Way', 'Free Stargazing', 'Dark Night Sky'],
    },
    zh: {
      name: '日南海岸・荣松海滩 星空观赏圣地',
      categoryLabel: '夜间星空绝景',
      area: '日南海岸・南乡地区',
      description:
        '远离市区灯火的静谧海岸，可伴随浪涛声免费仰望浩瀚银河与满天繁星的绝佳海滨观星点。',
      daytimeHighlight: '（推荐夜间晴朗时自由前往观星）',
      nighttimeHighlight:
        '在无光害的海滩边聆听浪声，用肉眼尽情欣赏璀璨银河与星座！',
      hours: '全天自由参观（日落后晴天最佳）',
      nightHours: '日落后晴朗夜间最佳',
      tags: ['璀璨银河', '免费观星', '静谧海滨'],
    },
  },
  'spot-michi-nango': {
    en: {
      name: 'Michi-no-Eki Nango & Tropical Jacaranda Hill',
      categoryLabel: 'Scenic Rest Stop & Produce',
      area: 'Nango Area',
      description:
        'A scenic coastal roadside station located at the southern tip of Nichinan Coast Quasi-National Park, famous for purple jacaranda blossoms, sweet ripe mango treats, and local citrus fruit.',
      daytimeHighlight:
        'Sweeping views of emerald ocean and lush tropical islands from the lookout deck with sweet Miyazaki mango soft ice cream!',
      nighttimeHighlight:
        'Sunset turns the Pacific horizon glowing crimson as ocean breezes cool the scenic hilltop.',
      hours: '08:30 - 17:00 (Restaurant 10:00 - 16:00)',
      tags: ['Ripe Mango', 'Jacaranda Blossoms', 'Coastal Drive', 'Souvenir Shopping'],
    },
    zh: {
      name: '道之驿南乡与热带蓝花楹之丘（Michi-no-Eki Nango）',
      categoryLabel: '绝景公路驿站・特产',
      area: '南乡地区',
      description:
        '位于日南海岸国定公园南端、依山傍海的绝景公路驿站。春末夏初盛开大片紫色蓝花楹，全年汇聚完熟芒果与日南特产柑橘等美味特产。',
      daytimeHighlight:
        '从山顶观景平台俯瞰碧蓝海湾与群岛，品尝甜美醇厚的完熟芒果冰淇淋与热带水果！',
      nighttimeHighlight:
        '黄昏时分远眺太平洋海面上岛屿剪影沐浴在晚霞中，感受清凉的海风吹拂。',
      hours: '08:30 - 17:00（餐厅 10:00 - 16:00）',
      tags: ['完熟芒果', '蓝花楹盛开', '日南海岸兜风', '丰富特产伴手礼'],
    },
  },
  'spot-inohae-valley': {
    en: {
      name: 'Inohae Valley Forest Therapy & Moss Trail',
      categoryLabel: 'Nature & Forest Bathing',
      area: 'Kitago Area',
      description:
        'A primeval lush valley designated as an official Forest Therapy Base by Japan’s Ministry of the Environment. Home to over 300 rare moss varieties, crystal cascades, and pure negative ions.',
      daytimeHighlight:
        'Trek through a mystical moss-carpeted ancient forest with over 300 moss varieties, sparkling waterfalls, and refreshing negative ions!',
      nighttimeHighlight: '(For safety, entry is restricted at night)',
      hours: 'Recommended walking 08:30 - 16:30 (Daylight hours)',
      tags: ['Forest Therapy', 'Moss Valley', 'Negative Ions', 'Waterfall Trail'],
    },
    zh: {
      name: '猪八重溪谷 森林疗法与苔藓回廊（Inohae Valley）',
      categoryLabel: '自然・森林浴',
      area: '北乡地区',
      description:
        '日本环境省官方认证的“森林疗法基地”原生溪谷。生长着世界罕见的300多种珍贵苔藓，清澈瀑布溪流与负氧离子环绕的自然疗愈徒步胜地。',
      daytimeHighlight:
        '漫步于300多种野生苔藓地毯与穿透林间的阳光下，在瀑布与清泉的负离子中唤醒身心活力！',
      nighttimeHighlight: '（出于安全考虑，夜间禁止入山）',
      hours: '建议徒步时间 08:30 - 16:30（日间光线充足时段）',
      tags: ['森林疗愈', '珍稀苔藓溪谷', '丰富负氧离子', '瀑布徒步'],
    },
  },
  'spot-horikawa-canal': {
    en: {
      name: 'Horikawa Canal & Otohime Bridge (Aburatsu)',
      categoryLabel: 'Historic Canal & Heritage',
      area: 'Aburatsu Port Area',
      description:
        'A historical stone canal dug during the Edo period to transport Obi cedar logs, featuring the stone-arched Otohime Bridge and nostalgic wooden townscapes used in classic films.',
      daytimeHighlight:
        'Stroll along the historic Edo-period stone canal and Otohime Bridge lined with preserved timber townhouses!',
      nighttimeHighlight:
        'Vintage gas-style streetlights cast romantic reflections on the canal water at twilight.',
      hours: 'Open 24 hours (Street lamps light up from dusk to 22:00)',
      tags: ['Stone Canal', 'Otohime Bridge', 'Film Location', 'Gaslight Ambience'],
    },
    zh: {
      name: '堀川运河与乙姬桥（油津）',
      categoryLabel: '历史・石造运河',
      area: '油津港地区',
      description:
        '江户时代为运送饫肥杉而开凿的石造运河与堀川桥（乙姬桥）。运河沿岸保留着木造老屋，曾是知名电影取景地。',
      daytimeHighlight:
        '漫步在江户初期的石砌运河与乙姬桥畔，感受充满大正・昭和怀旧情调的水岸风景！',
      nighttimeHighlight:
        '夕阳落入海港，复古煤气风街灯在静谧运河水面上投下温暖倒影，古意盎然。',
      hours: '全天自由漫步（街灯点亮时间：日落〜22:00）',
      tags: ['石造古运河', '乙姬桥', '电影取景地', '复古煤气街灯'],
    },
  },
  'spot-carp-road': {
    en: {
      name: 'Carp Red Road (Aburatsu Shopping Street)',
      categoryLabel: 'Baseball Heritage & Town Walk',
      area: 'Aburatsu Station & Shopping Street',
      description:
        'A vibrant crimson-paved walkway leading from JR Aburatsu Station (Carp Aburatsu Station) to Tenpuku Stadium, celebrating the Hiroshima Toyo Carp spring training camp with flags and local shops.',
      daytimeHighlight:
        'Walk the famous bright red Carp Road lined with baseball team flags, commemorative spots, and welcoming local eateries!',
      nighttimeHighlight:
        'At dusk, warm storefront lanterns harmonize with the crimson street for a charming downtown atmosphere.',
      hours: 'Open 24 hours (Shops generally 10:00 - 18:00)',
      tags: ['Carp Red Road', 'Carp Aburatsu Station', 'Tenpuku Stadium', 'Town Walk'],
    },
    zh: {
      name: 'Carp一条街（油津商业街）',
      categoryLabel: '棒球朝圣・老街漫步',
      area: '油津站・商业街地区',
      description:
        '作为广岛东洋鲤鱼队日南春季集训地而闻名的人气景点。从JR油津站（Carp油津站）通往天福球场的街道铺成醒目的鲜红色，两侧飘扬着加油旗帜与特色店铺。',
      daytimeHighlight:
        '漫步在鲜红色的Carp一条街上打卡棒球纪念景观，顺道品尝油津商业街的当地小吃！',
      nighttimeHighlight:
        '黄昏时分，商业街温暖的店铺灯光与红色路面相映成趣，展现油津浓厚的人情风貌。',
      hours: '全天自由漫步（商业街店铺约 10:00〜18:00）',
      tags: ['Carp一条街', 'Carp油津站', '天福球场', '老街美食'],
    },
  },
  'spot-carp-station': {
    en: {
      name: 'Aburatsu Station (Carp Aburatsu Station)',
      categoryLabel: 'Station & Baseball Spot',
      area: 'Aburatsu Station & Shopping Street Area',
      description:
        'A famous JR Nichinan Line station painted entirely in vibrant Hiroshima Toyo Carp crimson red to celebrate their spring training camp in Nichinan. Gateway to the Carp Red Road and Aburatsu Shopping Street.',
      daytimeHighlight:
        'Snap photos in front of the striking red "Carp Aburatsu Station" facade, Carp Boya mascot art, and tropical palm trees!',
      nighttimeHighlight:
        'After sunset, the crimson station building and bold "Carp" signage are brightly illuminated.',
      hours: 'Open 24 hours (Ticket counter approx. 07:30 - 18:00)',
      tags: ['Carp Aburatsu Station', 'Red Station', 'Carp Boya', 'Photo Spot'],
    },
    zh: {
      name: '油津站（Carp油津站）',
      categoryLabel: '红色车站・打卡名所',
      area: '油津站・商业街地区',
      description:
        '为呼应广岛东洋鲤鱼队日南春季集训，整座车站涂装为鲜艳鲤鱼红的JR日南线人气车站。同时也是Carp一条街与油津商业街的起点。',
      daytimeHighlight:
        '蓝天与南国椰树映衬下的鲜红色“Carp 油津站”站舍，以及可爱的鲤鱼小子彩绘与红色邮筒等必拍打卡点！',
      nighttimeHighlight:
        '入夜后车站亮起灯光，红色建筑与“Carp 油津站”招牌显得格外醒目迷人。',
      hours: '全天自由参观（窗口营业约 07:30 - 18:00）',
      tags: ['Carp油津站', '红色车站', '鲤鱼小子', '拍照圣地'],
    },
  },
  'spot-marine-viewer-nango': {
    en: {
      name: 'Marine Viewer Nichinan (Semi-Submersible Glass Boat)',
      categoryLabel: 'Glass-Bottom Boat & Marine Tour',
      area: 'Nango / Tonoura Port Area',
      description:
        'Board a whale-shaped semi-submersible sightseeing boat from Tonoura Port (Marine Viewer Nichinan, Adult ¥2,400 / Child ¥1,200) to view vibrant coral reefs and tropical fish from an underwater glass deck, plus thrilling black kite bird feeding.',
      daytimeHighlight:
        'Explore colorful coral reefs and tropical fish dry inside the underwater observation cabin, and watch wild black kites dive!',
      nighttimeHighlight: '(Daytime cruises only; final departure at 15:00)',
      hours: '09:00 / 10:00 / 11:00 / 13:00 / 14:00 / 15:00 (Approx. 45 min, Closed Wed)',
      tags: ['Marine Viewer Nichinan', 'Glass Boat', 'Coral Reefs & Tropical Fish', 'Black Kite Feeding'],
    },
    zh: {
      name: '海洋观光号日南（半潜式水下观光船）',
      categoryLabel: '水下观光船・海上体验',
      area: '南乡・外浦港地区',
      description:
        '从外浦港出发的鲸鱼造型半潜式水下观光船（成人 ¥2,400・小学生 ¥1,200）。无需下水即可在船底玻璃观景舱欣赏日南海中公园绚丽的珊瑚礁与热带鱼，船上黑鸢喂食体验同样大受欢迎。',
      daytimeHighlight:
        '在船底玻璃观景室近距离观赏色彩斑斓的珊瑚礁与热带鱼！海上还能欣赏壮观的“黑鸢喂食”与奇岩岛屿巡游！',
      nighttimeHighlight: '（仅限白天航次体验：末班船 15:00出发）',
      hours: '09:00 / 10:00 / 11:00 / 13:00 / 14:00 / 15:00（约45分钟・每周三休息）',
      tags: ['海洋观光号日南', '水下观光船', '珊瑚礁与热带鱼', '黑鸢喂食'],
    },
  },
};

// UI Translations dictionary
export const UI_TRANSLATIONS: Record<string, Record<string, string>> = {
  ja: {
    // Brand
    brandTitle: 'ときめぐり日南',
    brandSub: 'DAY&NIGHT',
    brandTagline: '〜時間帯で姿を変える観光＆スマートパスポート〜',
    // Nav
    navCourse: 'モデルコース',
    navBooking: '事前予約',
    navMyTickets: 'マイチケット',
    navAdmin: '受付管理',
    // Theme
    themeLabel: '表示モード:',
    themeAuto: '自動（現在時刻）',
    themeDay: '昼',
    themeSunset: '夕方',
    themeNight: '夜',
    themeDayDesc: '☀️ 昼モード（06:00〜15:59）',
    themeSunsetDesc: '🌇 夕方モード（16:00〜17:59）',
    themeNightDesc: '🌙 夜モード（18:00〜05:59）',
    // Home Info
    infoBadge: '日南 観光インフォメーション',
    infoUpdate: '更新',
    infoHelpBtn: '使い方・操作説明',
    sunsetLabel: '本日サンセット時刻',
    sunsetSuffix: '前後',
    stargazingLabel: '夜の星空観測指数',
    ticketSavedNotice: '予約済みのデジタルチケット（QRコード）が保存されています',
    ticketViewBtn: 'チケットを表示',
    // Course Banner
    courseBadge: '新機能・現在地＆好みから最短ルート自動作成',
    courseTitle: '日南モデルコース自動提案 〜あなただけの最適ルート〜',
    courseDesc: '現在地や滞在時間（半日・1日・夕景夜ステイ）、旅のテーマに合わせて効率的な観光プランを即座に自動生成。Googleマップ一括ナビやタイムスケジュールもすぐ確認できます！',
    courseCreateBtn: 'モデルコースを自動作成',
    // Pre-booking
    prebookingTitle: '【要事前予約】日南の人気体験・特別入場チケット',
    prebookingBadge: 'QR即時発行',
    prebookingDesc: '満席や混雑を避けてスムーズに楽しめる、事前予約対象スポットです。スマホで完結しQRコードで当日そのまま入場・利用できます。',
    bookNowBtn: '予約へ',
    adultUnit: '/ 大人',
    // Spots Section
    spotsTitle: '日南 観光スポット一覧',
    spotsSubtitle: '日中の雄大な絶景から、夕暮れのサンセット、夜の竹灯籠やライトアップまで日南の魅力を網羅',
    matchingCount: '該当:',
    itemsCount: '件',
    tabAll: '✨ すべて',
    tabDay: '☀️ 昼のスポット（Day）',
    tabSunset: '🌇 夕方・夕景（Sunset）',
    tabNight: '🌙 夜のスポット・夜景（Night）',
    categoryLabel: 'ジャンル:',
    catAll: 'すべて',
    catSightseeing: '名勝・絶景',
    catExperience: '体験・ツアー',
    catHistoric: '歴史・文化',
    catGourmet: 'ご当地グルメ',
    catOnsen: '夜温泉',
    reservationOnly: '🎫 要事前予約のみ表示',
    searchPlaceholder: 'スポット名や地名で検索...',
    // Live Console
    consoleTitle: 'リアルタイム混雑ステータス ＆ 現在地ナビ',
    consoleDesc: '日南各スポットの現在混雑度をリアルタイム算出。現在地からの距離・車での移動時間も即座に分かります。',
    refreshBtn: '混雑状況を更新',
    refreshing: '更新中...',
    filterLabel: '混雑フィルター:',
    filterAll: 'すべて',
    filterSmooth: '🟢 空いています',
    filterModerate: '🟡 やや混雑',
    filterBusy: '🔴 混雑気味',
    locationActive: '現在地設定中:',
    locationCalculating: '（全スポットへの距離と車移動時間を表示中）',
    locationReacquire: 'GPS再取得',
    locationGetBtn: '📍 現在地を取得して距離・所要時間を計算',
    locationLocating: '現在地を取得中...',
    presetLabel: 'または出発地を選択:',
    sortLabel: '並び替え:',
    sortDefault: 'おすすめ順',
    sortNearest: '📍 近い順',
    sortNearestNeedsGps: '(要位置情報)',
    sortLeastCrowded: '🟢 混雑が少ない順',
    displayCount: '表示:',
    noSpotsFound: '該当する観光スポットが見つかりませんでした。',
    noSpotsHint: 'フィルター条件（時間帯・混雑度・ジャンル・キーワード）を変更してお試しください。',
    resetFilters: 'すべてのフィルターをリセット',
    // SpotCard
    statusSmooth: '空いています',
    statusModerate: 'やや混雑',
    statusBusy: '混雑気味',
    distFromLocation: '現在地から 約',
    distCar: '（車で約',
    distMin: '分）',
    measureDistBtn: '現在地からの距離を測る',
    requiresBooking: '要事前予約',
    freeAdmission: '自由見学',
    liveStatusLabel: 'リアルタイム状況:',
    waitEstimated: '待ち目安: 約',
    waitNone: '待ち時間なし',
    updateTime: '更新:',
    dayHighlightLabel: '☀️ 昼の見どころ（Day）',
    nightHighlightLabel: '🌙 夜の見どころ＆ライトアップ（Night）',
    nightHoursLabel: '夜間:',
    viewMap: '地図を見る',
    routeGuidance: 'ルート案内',
    routeFromCurrentLocation: '現在地から経路検索',
    routeFromCurrentLocationTitle: 'Googleマップで現在地からの経路を検索',
    bookTicket: '事前予約する',
    bookGroupTicket: '団体・事前予約する',
    bookGroupShort: '団体予約へ',
    groupBookingTag: '個人不要・団体のみ要予約',
    groupBookingHint: '※個人は予約不要（当日入場OK）／団体は要事前予約',
    noBookingNeeded: '予約不要（直接来場OK）',
    showSpotDetails: '詳しい見どころ・天気・混雑詳細',
    hideSpotDetails: '詳細を閉じる',
    // Language
    langLabel: '言語 / Language:',
    langMoreBtn: '他言語',
    langSearchPlaceholder: '言語を検索 (例: 韓国語, French, ไทย)',
    langNotFound: '該当する言語が見つかりません',
    // Weather
    weatherTitle: 'この場所の天気予報',
    weatherShortLabel: '天気予報',
    weatherTodayLabel: '本日の天気予報',
    weatherAdviceTitle: '観光計画アドバイス',
    weatherTemp: '気温',
    weatherApparent: '体感',
    weatherPop: '降水確率',
    weatherWind: '風速',
    weatherHumidity: '湿度',
    weatherHourly: 'このあとの天気予報（時間別）',
    weatherHourlyLegend: '時刻 / 予想気温 / 降水確率',
    weatherRefresh: '更新',
    weatherHighLow: '最高/最低',
    weatherDetailsToggle: '時間別の予報',
    // Favorites
    tabFavorites: 'お気に入り',
    addToFavorites: 'お気に入りに追加',
    removeFromFavorites: 'お気に入りから解除',
    favoritesBannerTitle: 'お気に入り（ブックマーク）スポット',
    favoritesBannerDesc: 'ハートボタンで保存した日南のおすすめスポット一覧です。',
    showAllSpotsBtn: 'すべてのスポットを見る',
    noFavoritesFound: 'お気に入り登録されたスポットがありません。',
    noFavoritesHint: '気になる観光スポットカードの「♡」ボタンを押してブックマークしましょう！',
  },
  en: {
    brandTitle: 'Tokimeguri Nichinan',
    brandSub: 'DAY&NIGHT',
    brandTagline: '— Smart Tourism Passport & Day-to-Night Scenic Guide —',
    navCourse: 'Model Courses',
    navBooking: 'Pre-Booking',
    navMyTickets: 'My Tickets',
    navAdmin: 'Staff Console',
    themeLabel: 'View Mode:',
    themeAuto: 'Auto (Current Time)',
    themeDay: 'Day',
    themeSunset: 'Sunset',
    themeNight: 'Night',
    themeDayDesc: '☀️ Daytime Mode (06:00-15:59)',
    themeSunsetDesc: '🌇 Evening / Sunset Mode (16:00-17:59)',
    themeNightDesc: '🌙 Night Mode (18:00-05:59)',
    infoBadge: 'Nichinan Tourism Info',
    infoUpdate: 'Updated',
    infoHelpBtn: 'User Guide',
    sunsetLabel: "Today's Sunset Time",
    sunsetSuffix: 'approx.',
    stargazingLabel: 'Night Stargazing Index',
    ticketSavedNotice: 'You have booked digital tickets (QR Code) saved on this device',
    ticketViewBtn: 'View Tickets',
    courseBadge: 'Smart Feature: Auto-generated itinerary from your location',
    courseTitle: 'Nichinan Model Course Generator — Your Custom Route —',
    courseDesc: 'Instantly plan an optimized travel itinerary tailored to your departure point, stay duration (half day, full day, night stay), and travel preferences. Features one-click Google Maps navigation and schedules!',
    courseCreateBtn: 'Auto-Generate Model Course',
    prebookingTitle: '【Advance Booking】Popular Experiences & Special Admission',
    prebookingBadge: 'Instant QR Pass',
    prebookingDesc: 'Guaranteed admission to skip the crowds. Complete booking on your phone and display your digital QR ticket on-site.',
    bookNowBtn: 'Book Now',
    adultUnit: '/ Adult',
    spotsTitle: 'Nichinan Sightseeing Spots',
    spotsSubtitle: 'Discover coastlines, sunset shores, samurai heritage, and illuminated bamboo lantern nights.',
    matchingCount: 'Matches:',
    itemsCount: 'spots',
    tabAll: '✨ All Spots',
    tabDay: '☀️ Day (Daytime)',
    tabSunset: '🌅 Sunset (Magic Hour)',
    tabNight: '🌙 Night (Illuminations)',
    categoryLabel: 'Category:',
    catAll: 'All',
    catSightseeing: 'Scenic Views',
    catExperience: 'Activities',
    catHistoric: 'History & Culture',
    catGourmet: 'Local Gourmet',
    catOnsen: 'Hot Springs',
    reservationOnly: '🎫 Booking Required Only',
    searchPlaceholder: 'Search spot name, area, keyword...',
    consoleTitle: 'Real-Time Congestion Status & Location Navigation',
    consoleDesc: 'Real-time crowd estimates for all Nichinan spots with driving distance & travel time from your location.',
    refreshBtn: 'Refresh Status',
    refreshing: 'Updating...',
    filterLabel: 'Congestion Filter:',
    filterAll: 'All',
    filterSmooth: '🟢 Not Crowded',
    filterModerate: '🟡 Moderate',
    filterBusy: '🔴 Busy',
    locationActive: 'Current Location:',
    locationCalculating: '(Calculating distance and driving time for all spots)',
    locationReacquire: 'Re-detect GPS',
    locationGetBtn: '📍 Get Current Location for Distance & Drive Time',
    locationLocating: 'Acquiring GPS location...',
    presetLabel: 'Or choose departure point:',
    sortLabel: 'Sort by:',
    sortDefault: 'Recommended',
    sortNearest: '📍 Closest',
    sortNearestNeedsGps: '(Location needed)',
    sortLeastCrowded: '🟢 Least Crowded',
    displayCount: 'Showing:',
    noSpotsFound: 'No tourist spots match your current filter criteria.',
    noSpotsHint: 'Try adjusting the time, crowd level, category, or search keywords.',
    resetFilters: 'Reset All Filters',
    statusSmooth: 'Not Crowded',
    statusModerate: 'Moderate',
    statusBusy: 'Busy',
    distFromLocation: 'From location: approx. ',
    distCar: ' (approx. ',
    distMin: ' min drive)',
    measureDistBtn: 'Measure distance from location',
    requiresBooking: 'Booking Required',
    freeAdmission: 'Free Walk-in',
    liveStatusLabel: 'Live Status:',
    waitEstimated: 'Est. wait: approx. ',
    waitNone: 'No wait time',
    updateTime: 'Updated:',
    dayHighlightLabel: '☀️ Daytime Highlights (Day)',
    nightHighlightLabel: '🌙 Evening Highlights & Illuminations (Night)',
    nightHoursLabel: 'Night hours:',
    viewMap: 'View Map',
    routeGuidance: 'Get Directions',
    routeFromCurrentLocation: 'Route from Here',
    routeFromCurrentLocationTitle: 'Search route from your current location on Google Maps',
    bookTicket: 'Book in Advance',
    bookGroupTicket: 'Group / Advance Booking',
    bookGroupShort: 'Group Book',
    groupBookingTag: 'Walk-in OK / Group Booking Required',
    groupBookingHint: '*Individuals: No booking needed / Groups: Booking required',
    noBookingNeeded: 'No booking needed (Direct visit OK)',
    showSpotDetails: 'Highlights, Weather & Crowd Details',
    hideSpotDetails: 'Hide Details',
    langLabel: 'Language:',
    langMoreBtn: 'More',
    langSearchPlaceholder: 'Search language (e.g. Korean, Français...)',
    langNotFound: 'No matching language found',
    weatherTitle: 'Spot Weather Forecast',
    weatherShortLabel: 'Weather',
    weatherTodayLabel: "Today's Weather Forecast",
    weatherAdviceTitle: 'Tour Planning Advice',
    weatherTemp: 'Temp',
    weatherApparent: 'Feels like',
    weatherPop: 'Rain Chance',
    weatherWind: 'Wind',
    weatherHumidity: 'Humidity',
    weatherHourly: 'Hourly Weather Forecast',
    weatherHourlyLegend: 'Time / Temp / Rain %',
    weatherRefresh: 'Refresh',
    weatherHighLow: 'High/Low',
    weatherDetailsToggle: 'Hourly Forecast',
    tabFavorites: 'Favorites',
    addToFavorites: 'Add to Favorites',
    removeFromFavorites: 'Remove from Favorites',
    favoritesBannerTitle: 'Bookmarked Favorite Spots',
    favoritesBannerDesc: 'Your saved must-visit sightseeing spots in Nichinan.',
    showAllSpotsBtn: 'Browse All Spots',
    noFavoritesFound: 'No bookmarked spots yet.',
    noFavoritesHint: 'Tap the heart button on any spot card to add it to your favorites!',
  },
  zh: {
    brandTitle: '时光巡游日南',
    brandSub: 'DAY&NIGHT',
    brandTagline: '— 随时间流转展现不同风貌的观光＆智慧通行证 —',
    navCourse: '经典路线',
    navBooking: '提前预约',
    navMyTickets: '我的电子门票',
    navAdmin: '设施受付后台',
    themeLabel: '浏览模式:',
    themeAuto: '自动（当前时间）',
    themeDay: '白天',
    themeSunset: '夕阳黄昏',
    themeNight: '夜晚',
    themeDayDesc: '☀️ 白天模式（06:00〜15:59）',
    themeSunsetDesc: '🌇 傍晚黄昏模式（16:00〜17:59）',
    themeNightDesc: '🌙 夜晚模式（18:00〜05:59）',
    infoBadge: '日南 观光最新资讯',
    infoUpdate: '更新',
    infoHelpBtn: '使用指南・操作说明',
    sunsetLabel: '今日日落时间',
    sunsetSuffix: '前后',
    stargazingLabel: '夜间观星指数',
    ticketSavedNotice: '此设备已保存已预约的电子门票（QR码）',
    ticketViewBtn: '查看门票',
    courseBadge: '新功能：根据当前位置与喜好自动规划最优旅游路线',
    courseTitle: '日南经典旅游路线智能推荐 — 属于您的专属行程 —',
    courseDesc: '结合您的出发位置、游览时间（半日游、全天游、夜间留宿）以及旅行偏好，秒速生成高效观光方案。支持Google地图一键导航与详细时间表！',
    courseCreateBtn: '自动生成推荐路线',
    prebookingTitle: '【需提前预约】日南人气体验・特色入场门票',
    prebookingBadge: '即时出QR码',
    prebookingDesc: '避开客流高峰，提前在手机上完成预订，游览当天直接出示数字QR码入场体验。',
    bookNowBtn: '前往预约',
    adultUnit: '/ 成人',
    spotsTitle: '日南 观光景点总览',
    spotsSubtitle: '涵盖白昼雄奇海景、黄昏晚霞落日、夜间竹灯笼古城与星空温泉的日南全方位魅力',
    matchingCount: '符合条件:',
    itemsCount: '处',
    tabAll: '✨ 全部景点',
    tabDay: '☀️ 白天景点（Day）',
    tabSunset: '🌅 夕景・黄昏（Sunset）',
    tabNight: '🌙 夜晚・夜景（Night）',
    categoryLabel: '类型分类:',
    catAll: '全部',
    catSightseeing: '名胜・绝景',
    catExperience: '体验・户外',
    catHistoric: '历史・文化',
    catGourmet: '当地特色美食',
    catOnsen: '夜景温泉',
    reservationOnly: '🎫 仅显示需提前预约项目',
    searchPlaceholder: '输入景点名称、地区或关键字搜索...',
    consoleTitle: '实时客流拥挤度 ＆ 当前位置智能导航',
    consoleDesc: '实时测算日南各景点当前拥挤程度，同步显示自当前位置出发的实际距离与驾车所需时间。',
    refreshBtn: '刷新拥挤状态',
    refreshing: '更新中...',
    filterLabel: '客流状态筛选:',
    filterAll: '全部',
    filterSmooth: '🟢 空闲畅通',
    filterModerate: '🟡 稍有客流',
    filterBusy: '🔴 较为拥挤',
    locationActive: '已设置当前位置:',
    locationCalculating: '（正在实时计算至全部景点的距离与车程）',
    locationReacquire: '重新获取GPS',
    locationGetBtn: '📍 获取当前位置以计算距离与车程',
    locationLocating: '正在获取定位中...',
    presetLabel: '或快捷选择出发地:',
    sortLabel: '排序方式:',
    sortDefault: '推荐顺序',
    sortNearest: '📍 离我最近',
    sortNearestNeedsGps: '(需定位信息)',
    sortLeastCrowded: '🟢 人少优先',
    displayCount: '显示:',
    noSpotsFound: '没有找到符合当前筛选条件的观光景点。',
    noSpotsHint: '请尝试更换时间段、客流状态、分类或搜索关键词。',
    resetFilters: '重置所有筛选条件',
    statusSmooth: '空闲畅通',
    statusModerate: '稍有客流',
    statusBusy: '较为拥挤',
    distFromLocation: '距当前位置约 ',
    distCar: '（驾车约 ',
    distMin: ' 分钟）',
    measureDistBtn: '测算距当前位置的距离',
    requiresBooking: '需提前预约',
    freeAdmission: '自由参观',
    liveStatusLabel: '实时状况:',
    waitEstimated: '预计排队: 约',
    waitNone: '无需排队等待',
    updateTime: '更新时间:',
    dayHighlightLabel: '☀️ 白天亮点（Day）',
    nightHighlightLabel: '🌙 夜间看点与灯光秀（Night）',
    nightHoursLabel: '夜间时段:',
    viewMap: '查看地图',
    routeGuidance: '路线导航',
    routeFromCurrentLocation: '从当前位置查路线',
    routeFromCurrentLocationTitle: '在Google地图中搜索从当前位置出发的路线',
    bookTicket: '立即提前预约',
    bookGroupTicket: '团体・提前预约',
    bookGroupShort: '团体预约',
    groupBookingTag: '个人免预约・仅团体需预约',
    groupBookingHint: '※个人无需预约（当天可直接入园）／团体需提前预约',
    noBookingNeeded: '无需预约（直接前往即可）',
    showSpotDetails: '查看详细看点・天气・客流详情',
    hideSpotDetails: '收起详情',
    langLabel: '语言 / Language:',
    langMoreBtn: '其他语言',
    langSearchPlaceholder: '搜索语言（如：韩语、日语、French）',
    langNotFound: '未找到匹配的语言',
    weatherTitle: '景点天气预报',
    weatherShortLabel: '天气预报',
    weatherTodayLabel: '今日天气预报',
    weatherAdviceTitle: '出行规划建议',
    weatherTemp: '气温',
    weatherApparent: '体感',
    weatherPop: '降水概率',
    weatherWind: '风速',
    weatherHumidity: '湿度',
    weatherHourly: '分时段天气预报',
    weatherHourlyLegend: '时间 / 预报气温 / 降水概率',
    weatherRefresh: '刷新',
    weatherHighLow: '最高/最低',
    weatherDetailsToggle: '分时预报',
    tabFavorites: '我的收藏',
    addToFavorites: '加入收藏',
    removeFromFavorites: '取消收藏',
    favoritesBannerTitle: '已收藏的观光景点',
    favoritesBannerDesc: '您通过爱心按钮保存的日南心仪景点合集。',
    showAllSpotsBtn: '浏览全部景点',
    noFavoritesFound: '暂无收藏的观光景点。',
    noFavoritesHint: '点击景点卡片上的爱心按钮（♡）即可将其加入收藏夹！',
  },
  ...EXTRA_UI_TRANSLATIONS,
};

// Helper to get translated fields for a spot ID in any supported language
export function getSpotTranslation(
  spotId: string,
  lang: Language | string = 'ja'
): Partial<SpotTranslation> | null {
  if (!spotId || lang === 'ja') return null;

  const langMap = ALL_SPOT_TRANSLATIONS[lang];
  if (langMap && (spotId as SpotId) in langMap) {
    return langMap[spotId as SpotId];
  }

  return ALL_SPOT_TRANSLATIONS.en?.[spotId as SpotId] || SPOT_TRANSLATIONS[spotId]?.en || null;
}

// Helper function to return a translated spot
export function getLocalizedSpot(spot: any, lang: Language | string = 'ja') {
  if (!spot || lang === 'ja') {
    return spot;
  }

  const trans = getSpotTranslation(spot.id, lang);
  if (!trans) {
    return spot;
  }

  const baseOptions: string[] = Array.isArray(spot.reservationOptions) ? spot.reservationOptions : [];
  const localizedOptions =
    spot.requiresReservation &&
    baseOptions.length > 0 &&
    Array.isArray(trans.reservationOptions) &&
    trans.reservationOptions.length === baseOptions.length
      ? trans.reservationOptions
      : baseOptions;

  return {
    ...spot,
    name: trans.name || spot.name,
    categoryLabel: trans.categoryLabel || spot.categoryLabel,
    area: trans.area || spot.area,
    description: trans.description || spot.description,
    daytimeHighlight: trans.daytimeHighlight || spot.daytimeHighlight,
    nighttimeHighlight: trans.nighttimeHighlight || spot.nighttimeHighlight,
    hours: trans.hours || spot.hours,
    nightHours: trans.nightHours || spot.nightHours,
    tags: trans.tags || spot.tags,
    reservationOptions: localizedOptions,
    slideSubTitle: trans.slideSubTitle,
    slideTag: trans.slideTag,
  };
}
