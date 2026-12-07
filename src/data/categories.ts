// Question categories. Order here is the display order in the app.
// `reading` is `ja` with furigana markup ({漢字|かんじ}); `kyousoku` lists the 教則 chapters/sections each category draws from.

export const CATEGORIES = [
  { id: 'signals', ja: '信号', reading: '{信号|しんごう}', en: 'Signals', kyousoku: '第1章 第2節・第3節, 付表1' },
  { id: 'signs-markings', ja: '標識・標示', reading: '{標識|ひょうしき}・{標示|ひょうじ}', en: 'Signs and markings', kyousoku: '第1章 第2節, 付表2・付表3' },
  { id: 'where-to-drive', ja: '車の通行するところ', reading: '{車|くるま}の{通行|つうこう}するところ', en: 'Where to drive', kyousoku: '第5章 第2節・第5節' },
  { id: 'speed-distance', ja: '速度と車間距離', reading: '{速度|そくど}と{車間|しゃかん}{距離|きょり}', en: 'Speed and stopping distance', kyousoku: '第5章 第4節' },
  { id: 'overtaking', ja: '追越し・進路変更', reading: '{追越|おいこ}し・{進路|しんろ}{変更|へんこう}', en: 'Overtaking and passing', kyousoku: '第5章 第5節・第6節' },
  { id: 'intersections', ja: '交差点', reading: '{交差点|こうさてん}', en: 'Intersections', kyousoku: '第5章 第7節' },
  { id: 'pedestrians-cyclists', ja: '歩行者・自転車の保護', reading: '{歩行者|ほこうしゃ}・{自転車|じてんしゃ}の{保護|ほご}', en: 'Pedestrians and cyclists', kyousoku: '第5章 第3節, 第2章, 第3章' },
  { id: 'railway-crossings', ja: '踏切', reading: '{踏切|ふみきり}', en: 'Railway crossings', kyousoku: '第6章 第1節' },
  { id: 'parking-stopping', ja: '駐車と停車', reading: '{駐車|ちゅうしゃ}と{停車|ていしゃ}', en: 'Parking and stopping', kyousoku: '第5章 第8節' },
  { id: 'lights-signalling', ja: '灯火と合図', reading: '{灯火|とうか}と{合図|あいず}', en: 'Lights and signalling', kyousoku: '第5章 第1節・第5節, 第6章 第3節' },
  { id: 'expressways', ja: '高速道路', reading: '{高速|こうそく}{道路|どうろ}', en: 'Expressways', kyousoku: '第7章' },
  { id: 'loading-passengers', ja: '乗車と積載', reading: '{乗車|じょうしゃ}と{積載|せきさい}', en: 'Loading and passengers', kyousoku: '第4章 第4節' },
  {
    id: 'weather-emergencies',
    ja: '坂道・夜間・悪天候・緊急時',
    reading: '{坂道|さかみち}・{夜間|やかん}・{悪天候|あくてんこう}・{緊急時|きんきゅうじ}',
    en: 'Hills, night, bad weather, emergencies',
    kyousoku: '第6章 第2節〜第5節',
  },
  { id: 'accidents-duties', ja: '事故・故障・災害', reading: '{事故|じこ}・{故障|こしょう}・{災害|さいがい}', en: 'Accidents, breakdowns, disasters', kyousoku: '第10章' },
  { id: 'licence-penalties', ja: '免許制度と違反', reading: '{免許|めんきょ}{制度|せいど}と{違反|いはん}', en: 'Licence system and penalties', kyousoku: '第4章 第2節, 第3章 (反則金)' },
  { id: 'vehicle-checks', ja: '点検と自動車の管理', reading: '{点検|てんけん}と{自動車|じどうしゃ}の{管理|かんり}', en: 'Vehicle checks and ownership', kyousoku: '第4章 第3節, 第11章' },
  { id: 'driver-basics', ja: '運転者の心得', reading: '{運転者|うんてんしゃ}の{心得|こころえ}', en: 'Driver basics', kyousoku: '第1章 第1節・第4節, 第4章 第1節・第5節, 第5章 第9節' },
  { id: 'motorcycles', ja: '二輪車', reading: '{二輪車|にりんしゃ}', en: 'Motorcycles', kyousoku: '第8章' },
  { id: 'hazard', ja: '危険予測', reading: '{危険|きけん}{予測|よそく}', en: 'Hazard prediction', kyousoku: '第5章〜第7章 (イラスト問題)' },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];

export const CATEGORY_IDS: readonly CategoryId[] = CATEGORIES.map((c) => c.id);

export function categoryLabel(id: CategoryId): { ja: string; reading: string; en: string } {
  const c = CATEGORIES.find((x) => x.id === id);
  return c ? { ja: c.ja, reading: c.reading, en: c.en } : { ja: id, reading: id, en: id };
}
