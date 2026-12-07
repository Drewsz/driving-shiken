// Question categories. Order here is the display order in the app.
// `kyousoku` lists the 教則 chapters/sections each category draws from.

export const CATEGORIES = [
  { id: 'signals', ja: '信号', en: 'Signals', kyousoku: '第1章 第2節・第3節, 付表1' },
  { id: 'signs-markings', ja: '標識・標示', en: 'Signs and markings', kyousoku: '第1章 第2節, 付表2・付表3' },
  { id: 'where-to-drive', ja: '車の通行するところ', en: 'Where to drive', kyousoku: '第5章 第2節・第5節' },
  { id: 'speed-distance', ja: '速度と車間距離', en: 'Speed and stopping distance', kyousoku: '第5章 第4節' },
  { id: 'overtaking', ja: '追越し・進路変更', en: 'Overtaking and passing', kyousoku: '第5章 第5節・第6節' },
  { id: 'intersections', ja: '交差点', en: 'Intersections', kyousoku: '第5章 第7節' },
  { id: 'pedestrians-cyclists', ja: '歩行者・自転車の保護', en: 'Pedestrians and cyclists', kyousoku: '第5章 第3節, 第2章, 第3章' },
  { id: 'railway-crossings', ja: '踏切', en: 'Railway crossings', kyousoku: '第6章 第1節' },
  { id: 'parking-stopping', ja: '駐車と停車', en: 'Parking and stopping', kyousoku: '第5章 第8節' },
  { id: 'lights-signalling', ja: '灯火と合図', en: 'Lights and signalling', kyousoku: '第5章 第1節・第5節, 第6章 第3節' },
  { id: 'expressways', ja: '高速道路', en: 'Expressways', kyousoku: '第7章' },
  { id: 'loading-passengers', ja: '乗車と積載', en: 'Loading and passengers', kyousoku: '第4章 第4節' },
  { id: 'weather-emergencies', ja: '坂道・夜間・悪天候・緊急時', en: 'Hills, night, bad weather, emergencies', kyousoku: '第6章 第2節〜第5節' },
  { id: 'accidents-duties', ja: '事故・故障・災害', en: 'Accidents, breakdowns, disasters', kyousoku: '第10章' },
  { id: 'licence-penalties', ja: '免許制度と違反', en: 'Licence system and penalties', kyousoku: '第4章 第2節, 第3章 (反則金)' },
  { id: 'vehicle-checks', ja: '点検と自動車の管理', en: 'Vehicle checks and ownership', kyousoku: '第4章 第3節, 第11章' },
  { id: 'driver-basics', ja: '運転者の心得', en: 'Driver basics', kyousoku: '第1章 第1節・第4節, 第4章 第1節・第5節, 第5章 第9節' },
  { id: 'hazard', ja: '危険予測', en: 'Hazard prediction', kyousoku: '第5章〜第7章 (イラスト問題)' },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];

export const CATEGORY_IDS: readonly CategoryId[] = CATEGORIES.map((c) => c.id);

export function categoryLabel(id: CategoryId): { ja: string; en: string } {
  const c = CATEGORIES.find((x) => x.id === id);
  return c ? { ja: c.ja, en: c.en } : { ja: id, en: id };
}
