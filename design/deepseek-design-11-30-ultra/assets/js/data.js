// 一份数据，三端共用。字段尽量贴近正式库：作品、版本、人物、系列、收藏夹、分类。
// 图片全部在 ../assets/media/ 下，命名与 assets/media.json 对应。

const P = (id) => `../assets/media/${id}-poster-2x.webp`;
const B = (id) => `../assets/media/${id}-backdrop.webp`;

export const people = [
  { id: "1190668", name: "提莫西·查拉梅", en: "Timothée Chalamet", favorite: true, gender: "男演员", category: "科幻", added: "2026-11-01" },
  { id: "505710", name: "赞达亚", en: "Zendaya", favorite: true, gender: "女演员", category: "科幻", added: "2026-11-02" },
  { id: "933238", name: "丽贝卡·弗格森", en: "Rebecca Ferguson", gender: "女演员", category: "科幻", added: "2026-11-03" },
  { id: "10297", name: "马修·麦康纳", en: "Matthew McConaughey", favorite: true, gender: "男演员", category: "科幻", added: "2026-11-04" },
  { id: "1813", name: "安妮·海瑟薇", en: "Anne Hathaway", gender: "女演员", category: "科幻", added: "2026-11-05" },
  { id: "3895", name: "迈克尔·凯恩", en: "Michael Caine", gender: "男演员", category: "犯罪", added: "2026-11-06" },
  { id: "3894", name: "克里斯蒂安·贝尔", en: "Christian Bale", gender: "男演员", category: "犯罪", added: "2026-11-07" },
  { id: "1810", name: "希斯·莱杰", en: "Heath Ledger", gender: "男演员", category: "犯罪", added: "2026-11-08" },
  { id: "2524", name: "汤姆·哈迪", en: "Tom Hardy", gender: "男演员", category: "动作", added: "2026-11-09" },
  { id: "6885", name: "查理兹·塞隆", en: "Charlize Theron", gender: "女演员", category: "动作", added: "2026-11-10" },
  { id: "1338", name: "张曼玉", en: "Maggie Cheung", favorite: true, gender: "女演员", category: "剧情", added: "2026-11-11" },
  { id: "1337", name: "梁朝伟", en: "Tony Leung", gender: "男演员", category: "剧情", added: "2026-11-12" },
  { id: "1619", name: "周润发", en: "Chow Yun-fat", gender: "男演员", category: "犯罪", added: "2026-11-13" },
  { id: "1620", name: "杨紫琼", en: "Michelle Yeoh", gender: "女演员", category: "动作", added: "2026-11-14" },
  { id: "69637", name: "张国荣", en: "Leslie Cheung", gender: "男演员", category: "剧情", added: "2026-11-15" },
  { id: "643", name: "巩俐", en: "Gong Li", gender: "女演员", category: "剧情", added: "2026-11-16" },
  { id: "6720", name: "陈冲", en: "Joan Chen", gender: "女演员", category: "剧情", added: "2026-11-17" },
  { id: "57607", name: "周星驰", en: "Stephen Chow", gender: "男演员", category: "动作", added: "2026-11-18" },
  { id: "20738", name: "宋康昊", en: "Song Kang-ho", gender: "男演员", category: "剧情", added: "2026-11-19" },
  { id: "115290", name: "李善均", en: "Lee Sun-kyun", gender: "男演员", category: "剧情", added: "2026-11-20" },
  { id: "556435", name: "曹汝贞", en: "Cho Yeo-jeong", gender: "女演员", category: "剧情", added: "2026-11-21" },
  { id: "30614", name: "瑞恩·高斯林", en: "Ryan Gosling", favorite: true, gender: "男演员", category: "剧情", added: "2026-11-22" },
  { id: "54693", name: "艾玛·斯通", en: "Emma Stone", gender: "女演员", category: "剧情", added: "2026-11-23" },
  { id: "113461", name: "约翰·传奇", en: "John Legend", gender: "男演员", category: "剧情", added: "2026-11-24" },
  { id: "235332", name: "庄司美代子", en: "Miyoko Shōji", gender: "女演员", category: "动画", added: "2026-11-25" },
  { id: "11389", name: "尊龙", en: "John Lone", gender: "男演员", category: "剧情", added: "2026-11-26" },
  { id: "6383", name: "艾伦·艾克哈特", en: "Aaron Eckhart", gender: "男演员", category: "犯罪", added: "2026-11-27" },
];

export const personById = (id) => people.find((p) => p.id === id);

export const films = [
  {
    id: "dune2", supportsChinese: true, stills: [2, 3, 4].map((n) => `../assets/media/dune2-still-${n}.jpg`), title: "沙丘：第二部", original: "Dune: Part Two", year: 2024, runtime: 166,
    poster: P("693134"), backdrop: B("693134"), category: "科幻", series: "dune",
    tags: ["4K UHD", "杜比视界", "杜比全景声"], rating: 5, favorite: true, seen: true,
    added: "2026-11-18", director: "丹尼斯·维伦纽瓦",
    synopsis: "保罗·厄崔迪与契妮和弗雷曼人结盟，在复仇与预知中的未来之间作出选择。沙虫骑乘、厄拉科斯的宗教政治与家族命运交织。",
    cast: ["1190668", "505710", "933238"], progress: { pct: 38, at: "1:03:40", remain: "1:42:20" },
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "Dolby Vision", audio: "TrueHD 7.1", size: "58.6 GB", file: "Dune.Part.Two.2024.2160p.DV.mkv" },
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 5.1", size: "12.4 GB", file: "Dune.Part.Two.2024.1080p.BluRay.mp4" },
    ],
    subtitles: ["简中", "繁中", "英"], locked: ["title", "year"],
  },
  {
    id: "dune", title: "沙丘", original: "Dune", year: 2021, runtime: 155,
    poster: P("438631"), backdrop: B("438631"), category: "科幻", series: "dune",
    tags: ["4K UHD", "HDR10"], rating: 5, favorite: true, seen: true,
    added: "2026-10-02", director: "丹尼斯·维伦纽瓦",
    synopsis: "厄崔迪家族接管厄拉科斯，保罗在沙丘上目睹帝国政治与预言如何吞没家族。",
    cast: ["1190668", "505710", "933238"], progress: { pct: 100, at: "2:35:00", remain: "0:00" },
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "HDR10", audio: "DTS-HD MA 5.1", size: "54.1 GB", file: "Dune.2021.2160p.mkv" },
    ],
    subtitles: ["简中", "英"], locked: [],
  },
  {
    id: "interstellar", title: "星际穿越", original: "Interstellar", year: 2014, runtime: 169,
    poster: P("157336"), backdrop: B("157336"), category: "科幻",
    tags: ["4K UHD", "IMAX 画幅"], rating: 5, favorite: true, seen: false,
    added: "2026-11-24", director: "克里斯托弗·诺兰",
    synopsis: "地球濒临枯竭，库珀穿过虫洞为人类寻找新家园，代价是女儿库珀一生中的时间。",
    cast: ["10297", "1813", "3895"], progress: { pct: 64, at: "1:48:12", remain: "1:00:48" },
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "HDR10", audio: "DTS-HD MA 5.1", size: "61.2 GB", file: "Interstellar.2014.2160p.IMAX.mkv" },
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AAC 2.0", size: "9.8 GB", file: "Interstellar.2014.1080p.mp4" },
    ],
    subtitles: ["简中", "英"], locked: [],
  },
  {
    id: "arrival", title: "降临", original: "Arrival", year: 2016, runtime: 116,
    poster: P("329865"), backdrop: B("329865"), category: "科幻",
    tags: ["4K UHD"], rating: 4, favorite: false, seen: true,
    added: "2026-09-11", director: "丹尼斯·维伦纽瓦",
    synopsis: "语言学家路易丝破译外星文字，也在语言里看见自己将要经历的一生。",
    cast: [], progress: null,
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "HDR10", audio: "DTS-HD MA 5.1", size: "31.7 GB", file: "Arrival.2016.2160p.mkv" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "dark-knight", supportsChinese: true, catalogTags: ["修复版"], title: "蝙蝠侠：黑暗骑士", original: "The Dark Knight", year: 2008, runtime: 152,
    poster: P("155"), backdrop: B("155"), category: "犯罪", series: "nolan-batman",
    tags: ["4K UHD", "修复版"], rating: 5, favorite: true, seen: true,
    added: "2026-08-06", director: "克里斯托弗·诺兰",
    synopsis: "小丑用一场场不可预测的暴力，逼哥谭在秩序与恐惧之间选择。",
    cast: ["3894", "1810", "3895"], progress: null,
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "HDR10", audio: "TrueHD 5.1", size: "44.9 GB", file: "The.Dark.Knight.2008.2160p.mkv" },
    ],
    subtitles: ["简中", "繁中", "英"], locked: ["title"],
  },
  {
    id: "batman-begins", title: "蝙蝠侠：侠影之谜", original: "Batman Begins", year: 2005, runtime: 140,
    poster: P("272"), backdrop: B("272"), category: "犯罪", series: "nolan-batman",
    tags: ["1080p"], rating: 4, favorite: false, seen: true,
    added: "2026-08-06", director: "克里斯托弗·诺兰",
    synopsis: "布鲁斯·韦恩在影武者联盟学艺后回到哥谭，成为恐惧本身的形状。",
    cast: ["3894", "3895"], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 5.1", size: "10.2 GB", file: "Batman.Begins.2005.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "dark-knight-rises", title: "蝙蝠侠：黑暗骑士崛起", original: "The Dark Knight Rises", year: 2012, runtime: 164,
    poster: P("49026"), category: "犯罪", series: "nolan-batman",
    tags: ["1080p"], rating: 4, favorite: false, seen: false,
    added: "2026-08-07", director: "克里斯托弗·诺兰",
    synopsis: "贝恩封锁哥谭，蝙蝠侠在废墟里重新学会成为象征。",
    cast: ["3894", "1813", "3895", "2524"], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "DTS 5.1", size: "13.1 GB", file: "The.Dark.Knight.Rises.2012.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "mad-max", title: "疯狂的麦克斯4：狂暴之路", original: "Mad Max: Fury Road", year: 2015, runtime: 120,
    poster: P("76341"), backdrop: B("76341"), category: "动作",
    tags: ["4K UHD", "杜比视界"], rating: 5, favorite: true, seen: true,
    added: "2026-07-21", director: "乔治·米勒",
    synopsis: "荒漠里一场不停车的逃亡，麦克斯与弗瑞奥萨把公路变成革命。",
    cast: ["2524", "6885"], progress: null,
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "Dolby Vision", audio: "TrueHD 7.1", size: "52.3 GB", file: "Mad.Max.Fury.Road.2015.2160p.mkv" },
    ],
    subtitles: ["简中", "英"], locked: [],
  },
  {
    id: "in-the-mood", title: "花样年华", original: "In the Mood for Love", year: 2000, runtime: 98,
    poster: P("843"), backdrop: B("843"), category: "剧情",
    tags: ["4K UHD", "修复版", "粤语原声"], rating: 5, favorite: true, seen: true,
    added: "2026-11-26", director: "王家卫",
    synopsis: "六十年代的香港，两个人在狭窄走廊里反复相遇，把克制过成了漫长的告别。",
    cast: ["1338", "1337"], progress: null,
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "HDR10", audio: "DTS-HD MA 2.0", size: "28.4 GB", file: "In.the.Mood.for.Love.2000.2160p.mkv" },
    ],
    subtitles: ["简中", "繁中"], locked: [],
  },
  {
    id: "spirited-away", title: "千与千寻", original: "千と千尋の神隠し", year: 2001, runtime: 125,
    poster: P("129"), backdrop: B("129"), category: "动画",
    tags: ["1080p", "国语配音"], rating: 5, favorite: true, seen: false,
    added: "2026-11-12", director: "宫崎骏",
    synopsis: "千寻误入神明的澡堂，为了救回父母，先学会记住自己的名字。",
    cast: [], progress: { pct: 88, at: "1:50:00", remain: "0:15:00" },
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 2.0", size: "6.4 GB", file: "Spirited.Away.2001.1080p.mp4" },
    ],
    subtitles: ["简中", "日"], locked: [],
  },
  {
    id: "mononoke", title: "幽灵公主", original: "もののけ姫", year: 1997, runtime: 134,
    poster: P("128"), category: "动画", tags: ["1080p"], rating: 4, favorite: false, seen: true,
    added: "2026-06-14", director: "宫崎骏",
    synopsis: "少年阿席达卡走进人与森林的战争，发现没有一方是干净的。",
    cast: [], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 2.0", size: "7.1 GB", file: "Princess.Mononoke.1997.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "millennium-actress", title: "千年女优", original: "千年女優", year: 2001, runtime: 87,
    poster: P("33320"), category: "动画", tags: ["1080p"], rating: 5, favorite: true, seen: true,
    added: "2026-05-30", director: "今敏",
    synopsis: "隐退女演员的一生在访谈里重演，追逐的对象早已模糊，追逐本身留下了。",
    cast: ["235332"], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AAC 2.0", size: "4.2 GB", file: "Millennium.Actress.2001.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "tokyo-godfathers", title: "东京教父", original: "東京ゴッドファーザーズ", year: 2003, runtime: 92,
    poster: P("13398"), category: "动画", tags: ["1080p"], rating: 4, favorite: false, seen: true,
    added: "2026-05-30", director: "今敏",
    synopsis: "三个流浪者在平安夜捡到一个婴儿，用一整夜把她送回该去的地方。",
    cast: [], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AAC 2.0", size: "3.8 GB", file: "Tokyo.Godfathers.2003.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "grand-budapest", title: "布达佩斯大饭店", original: "The Grand Budapest Hotel", year: 2014, runtime: 99,
    poster: P("120467"), backdrop: B("120467"), category: "喜剧",
    tags: ["4K UHD"], rating: 5, favorite: true, seen: true,
    added: "2026-10-19", director: "韦斯·安德森",
    synopsis: "传奇礼宾员古斯塔沃与门童零，在战争阴影里守护一间饭店的体面。",
    cast: [], progress: null,
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "HDR10", audio: "DTS-HD MA 5.1", size: "36.8 GB", file: "The.Grand.Budapest.Hotel.2014.2160p.mkv" },
    ],
    subtitles: ["简中", "英"], locked: [],
  },
  {
    id: "spider-verse", title: "蜘蛛侠：平行宇宙", original: "Spider-Man: Into the Spider-Verse", year: 2018, runtime: 117,
    poster: P("324857"), backdrop: B("324857"), category: "动画", series: "spider",
    tags: ["4K UHD", "杜比视界"], rating: 5, favorite: true, seen: true,
    added: "2026-11-05", director: "鲍勃·佩尔西凯蒂",
    synopsis: "迈尔斯在多元宇宙的蜘蛛侠们帮助下，学会自己跳下去。",
    cast: [], progress: null,
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "Dolby Vision", audio: "TrueHD 7.1", size: "47.2 GB", file: "Spider-Man.Into.the.Spider-Verse.2018.2160p.mkv" },
    ],
    subtitles: ["简中", "英"], locked: [],
  },
  {
    id: "spider-verse-2", title: "蜘蛛侠：纵横宇宙", original: "Spider-Man: Across the Spider-Verse", year: 2023, runtime: 140,
    poster: P("569094"), backdrop: B("569094"), category: "动画", series: "spider",
    tags: ["4K UHD", "杜比视界", "杜比全景声"], rating: 4, favorite: false, seen: false,
    added: "2026-11-22", director: "华金·多斯·桑托斯",
    synopsis: "迈尔斯穿越多元宇宙，第一次为一个和自己有关的命运反抗所有人。",
    cast: [], progress: null,
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "Dolby Vision", audio: "TrueHD 7.1", size: "63.5 GB", file: "Spider-Man.Across.the.Spider-Verse.2023.2160p.mkv" },
    ],
    subtitles: ["简中", "英"], locked: [],
  },
  {
    id: "la-la-land", title: "爱乐之城", original: "La La Land", year: 2016, runtime: 128,
    poster: P("313369"), backdrop: B("313369"), category: "剧情",
    tags: ["4K UHD", "杜比视界"], rating: 4, favorite: false, seen: true,
    added: "2026-09-28", director: "达米恩·查泽雷",
    synopsis: "两个人在洛杉矶相爱，也在洛杉矶各自成为想成为的人。",
    cast: ["30614", "54693", "113461"], progress: null,
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "Dolby Vision", audio: "DTS-HD MA 7.1", size: "41.0 GB", file: "La.La.Land.2016.2160p.mkv" },
    ],
    subtitles: ["简中", "英"], locked: [],
  },
  {
    id: "infernal-affairs", title: "无间道", original: "無間道", year: 2002, runtime: 101,
    poster: P("10775"), category: "犯罪", tags: ["1080p", "粤语原声"], rating: 5, favorite: true, seen: true,
    added: "2026-04-18", director: "刘伟强",
    synopsis: "警察与黑帮各自安插卧底，两个人在地狱里互相照见。",
    cast: ["1337", "1619"], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 5.1", size: "5.6 GB", file: "Infernal.Affairs.2002.1080p.mp4" },
    ],
    subtitles: ["简中", "繁中"], locked: [],
  },
  {
    id: "wall-e", title: "机器人总动员", original: "WALL·E", year: 2008, runtime: 98,
    poster: P("10681"), category: "动画", tags: ["1080p"], rating: 4, favorite: false, seen: true,
    added: "2026-03-12", director: "安德鲁·斯坦顿",
    synopsis: "最后一个瓦力在垃圾星球上爱上伊娃，顺手救了人类。",
    cast: [], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 5.1", size: "6.0 GB", file: "WALL-E.2008.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "last-emperor", title: "末代皇帝", original: "The Last Emperor", year: 1987, runtime: 163,
    poster: P("746"), backdrop: B("746"), category: "剧情",
    tags: ["4K UHD", "修复版"], rating: 5, favorite: true, seen: true,
    added: "2026-11-27", director: "贝纳尔多·贝托鲁奇",
    synopsis: "溥仪从紫禁城走到抚顺，一生的每一步都由别人替他决定。",
    cast: ["11389", "6720"], progress: null,
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "HDR10", audio: "DTS-HD MA 2.0", size: "48.7 GB", file: "The.Last.Emperor.1987.2160p.mkv" },
    ],
    subtitles: ["简中", "英"], locked: [],
  },
  {
    id: "robot-dreams", title: "机器人之梦", original: "Robot Dreams", year: 2023, runtime: 102,
    poster: P("838240"), category: "动画", tags: ["1080p"], rating: 4, favorite: false, seen: false,
    added: "2026-10-11", director: "巴勃罗·贝格尔",
    synopsis: "纽约的狗和机器人成为朋友，又用一整年学会告别。",
    cast: [], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AAC 2.0", size: "3.4 GB", file: "Robot.Dreams.2023.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "parasite", title: "寄生虫", original: "기생충", year: 2019, runtime: 132,
    poster: P("496243"), category: "剧情", tags: ["4K UHD"], rating: 5, favorite: true, seen: true,
    added: "2026-02-08", director: "奉俊昊",
    synopsis: "一家四口渗进富人别墅，地下室里的东西比他们更早住进来。",
    cast: ["20738", "115290", "556435"], progress: { pct: 12, at: "0:16:20", remain: "1:55:40" },
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "HDR10", audio: "DTS-HD MA 5.1", size: "38.2 GB", file: "Parasite.2019.2160p.mkv" },
    ],
    subtitles: ["简中", "韩"], locked: [],
  },
  {
    id: "zootopia", title: "疯狂动物城", original: "Zootopia", year: 2016, runtime: 108,
    poster: P("269149"), category: "动画", tags: ["1080p", "国语配音"], rating: 4, favorite: false, seen: true,
    added: "2026-01-20", director: "拜伦·霍华德",
    synopsis: "兔子警官和狐狸骗子在动物城里办一桩失踪案。",
    cast: [], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 5.1", size: "5.2 GB", file: "Zootopia.2016.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "farewell-concubine", title: "霸王别姬", original: "霸王別姬", year: 1993, runtime: 171,
    poster: P("10997"), category: "剧情", tags: ["4K UHD", "修复版"], rating: 5, favorite: true, seen: true,
    added: "2026-11-28", director: "陈凯歌",
    synopsis: "程蝶衣把戏台上的虞姬活成自己，时代却一台一台地拆掉戏台。",
    cast: ["69637", "643", "6720"], progress: null,
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "HDR10", audio: "DTS-HD MA 5.1", size: "44.5 GB", file: "Farewell.My.Concubine.1993.2160p.mkv" },
    ],
    subtitles: ["简中", "英"], locked: [],
  },
  {
    id: "crouching-tiger", title: "卧虎藏龙", original: "臥虎藏龍", year: 2000, runtime: 120,
    poster: P("146"), category: "动作", tags: ["1080p", "国语配音"], rating: 4, favorite: false, seen: true,
    added: "2026-01-05", director: "李安",
    synopsis: "俞秀莲与李慕白追一把青冥剑，追到最后是各自的放不下。",
    cast: ["1620", "1619"], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 5.1", size: "7.3 GB", file: "Crouching.Tiger.Hidden.Dragon.2000.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "kung-fu-hustle", title: "功夫", original: "功夫", year: 2004, runtime: 99,
    poster: P("9470"), category: "喜剧", tags: ["1080p", "国语配音"], rating: 4, favorite: false, seen: true,
    added: "2026-06-01", director: "周星驰",
    synopsis: "猪笼城寨里人人会功夫，主角先要学会不欺负人。",
    cast: ["57607"], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 5.1", size: "6.1 GB", file: "Kung.Fu.Hustle.2004.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "inside-out", title: "头脑特工队", original: "Inside Out", year: 2015, runtime: 95,
    poster: P("150540"), category: "动画", series: "inside-out", tags: ["1080p"], rating: 5, favorite: true, seen: true,
    added: "2026-07-08", director: "彼特·道格特",
    synopsis: "乐乐和忧忧在记忆仓库里迷路，才发现悲伤也有它的位置。",
    cast: [], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 5.1", size: "5.0 GB", file: "Inside.Out.2015.1080p.mp4" },
    ],
    subtitles: ["简中", "英"], locked: [],
  },
  {
    id: "inside-out-2", title: "头脑特工队2", original: "Inside Out 2", year: 2024, runtime: 96,
    poster: P("1022789"), category: "动画", series: "inside-out", tags: ["4K UHD"], rating: 3, favorite: false, seen: false,
    added: "2026-11-29", director: "凯尔西·曼",
    synopsis: "焦焦搬进青春期的大脑总部，乐乐一行的管理办法全部失效。",
    cast: [], progress: null,
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "HDR10", audio: "TrueHD 7.1", size: "33.6 GB", file: "Inside.Out.2.2024.2160p.mkv" },
    ],
    subtitles: ["简中", "英"], locked: [],
  },
  {
    id: "avatar", title: "阿凡达", original: "Avatar", year: 2009, runtime: 162,
    poster: P("19995"), backdrop: B("19995"), category: "科幻", series: "avatar", tags: ["4K UHD", "HDR10"], rating: 4, favorite: false, seen: true,
    added: "2026-10-30", director: "詹姆斯·卡梅隆",
    synopsis: "杰克以阿凡达之身进入潘多拉，最后选择不再回来。",
    cast: [], progress: null,
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "HDR10", audio: "DTS-HD MA 5.1", size: "58.0 GB", file: "Avatar.2009.2160p.mkv" },
    ],
    subtitles: ["简中", "英"], locked: [],
  },
  {
    id: "avatar-2", title: "阿凡达：水之道", original: "Avatar: The Way of Water", year: 2022, runtime: 192,
    poster: P("76600"), category: "科幻", series: "avatar", tags: ["4K UHD", "杜比视界"], rating: 3, favorite: false, seen: false,
    added: "2026-11-25", director: "詹姆斯·卡梅隆",
    synopsis: "苏利一家离开森林，在礁族部落重新学一次怎么活。",
    cast: [], progress: null,
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "Dolby Vision", audio: "TrueHD 7.1", size: "76.4 GB", file: "Avatar.The.Way.of.Water.2022.2160p.mkv" },
    ],
    subtitles: ["简中", "英"], locked: [],
  },
  {
    id: "lives-of-others", title: "窃听风暴", original: "Das Leben der Anderen", year: 2006, runtime: 137,
    poster: P("582"), category: "剧情", tags: ["1080p"], rating: 5, favorite: true, seen: true,
    added: "2026-03-27", director: "弗洛里安·亨克尔·冯·多纳斯马尔克",
    synopsis: "东德监听员在别人的生活里找回自己的良心。",
    cast: [], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 5.1", size: "6.8 GB", file: "The.Lives.of.Others.2006.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "coco", title: "寻梦环游记", original: "Coco", year: 2017, runtime: 105,
    poster: P("354912"), category: "动画", tags: ["1080p", "国语配音"], rating: 4, favorite: false, seen: true,
    added: "2026-02-14", director: "李·昂克里奇",
    synopsis: "米格在亡灵节走进亡灵世界，找回一个家族不愿提起的名字。",
    cast: [], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 5.1", size: "5.4 GB", file: "Coco.2017.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "free-solo", title: "徒手攀岩", original: "Free Solo", year: 2018, runtime: 100,
    poster: P("515042"), category: "纪录片", tags: ["4K UHD"], rating: 4, favorite: false, seen: true,
    added: "2026-09-02", director: "金国威",
    synopsis: "亚历克斯·霍诺德无保护攀登酋长岩，镜头比他更害怕。",
    cast: [], progress: null,
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "HDR10", audio: "DTS-HD MA 5.1", size: "29.3 GB", file: "Free.Solo.2018.2160p.mkv" },
    ],
    subtitles: ["简中", "英"], locked: [],
  },
  {
    id: "march-penguins", title: "帝企鹅日记", original: "La marche de l'empereur", year: 2005, runtime: 80,
    poster: P("1667"), category: "纪录片", tags: ["1080p"], rating: 3, favorite: false, seen: true,
    added: "2026-01-11", director: "吕克·雅盖",
    synopsis: "南极的帝企鹅用一整个冬天换一次孵化。",
    cast: [], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 2.0", size: "3.1 GB", file: "March.of.the.Penguins.2005.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "jurassic-park", title: "侏罗纪公园", original: "Jurassic Park", year: 1993, runtime: 127,
    poster: P("329"), category: "科幻", series: "jurassic", tags: ["4K UHD"], rating: 4, favorite: false, seen: true,
    added: "2026-08-22", director: "史蒂文·斯皮尔伯格",
    synopsis: "恐龙被造出来那天，公园就已经失控了。",
    cast: [], progress: null,
    editions: [
      { id: "u4k", label: "4K UHD", spec: "3840×2160 · HEVC 10bit", hdr: "HDR10", audio: "DTS-HD MA 7.1", size: "42.1 GB", file: "Jurassic.Park.1993.2160p.mkv" },
    ],
    subtitles: ["简中", "英"], locked: [],
  },
  {
    id: "raiders", title: "夺宝奇兵：法柜奇兵", original: "Raiders of the Lost Ark", year: 1981, runtime: 115,
    poster: P("85"), category: "动作", tags: ["1080p"], rating: 3, favorite: false, seen: true,
    added: "2026-01-02", director: "史蒂文·斯皮尔伯格",
    synopsis: "印第安纳·琼斯抢在纳粹之前找到法柜。",
    cast: [], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 5.1", size: "6.6 GB", file: "Raiders.of.the.Lost.Ark.1981.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "shrek", title: "怪物史瑞克", original: "Shrek", year: 2001, runtime: 90,
    poster: P("808"), category: "动画", tags: ["1080p", "国语配音"], rating: 3, favorite: false, seen: true,
    added: "2026-04-01", director: "安德鲁·亚当森",
    synopsis: "食人魔为了要回自己的沼泽，去救一位不需要被救的公主。",
    cast: [], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 5.1", size: "4.8 GB", file: "Shrek.2001.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
  {
    id: "talented-ripley", title: "天才瑞普利", original: "The Talented Mr. Ripley", year: 1999, runtime: 139,
    poster: P("1213"), category: "剧情", tags: ["1080p"], rating: 4, favorite: false, seen: true,
    added: "2026-05-12", director: "安东尼·明格拉",
    synopsis: "瑞普利借来一个身份，最后连自己都不打算还回去。",
    cast: [], progress: null,
    editions: [
      { id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AC3 5.1", size: "7.7 GB", file: "The.Talented.Mr.Ripley.1999.1080p.mp4" },
    ],
    subtitles: ["简中"], locked: [],
  },
];

const episodeSample = {
  id: "episode-sample", kind: "episode", parentId: "behind-the-screen", title: "银幕之后 · 第 1 集", original: "Behind the Screen · Episode 1",
  year: 2026, runtime: 24, category: "纪录片", tags: [], rating: null, favorite: false, seen: false,
  added: "2026-11-28", director: "", synopsis: "演示片库的分集筛选与未评分状态。",
  cast: [], progress: null, subtitles: [], locked: [],
  editions: [{ id: "hd", label: "1080p", spec: "1920×1080 · H.264", hdr: "SDR", audio: "AAC", size: "—", file: "Behind-the-Screen-S01E01.mp4" }],
};
export const libraryFilms = [...films, episodeSample];
export const filmById = (id) => libraryFilms.find((f) => f.id === id);
export const personFilms = (pid) => films.filter((f) => f.cast.includes(pid));

export const series = [
  {
    id: "dune", added: "2026-10-02", title: "沙丘", poster: P("693134"), category: "科幻", year: "2021–2024",
    description: "厄崔迪家族的兴衰，与厄拉科斯上被争夺的香料。",
    films: ["dune", "dune2"], order: "上映顺序",
  },
  {
    id: "nolan-batman", added: "2026-08-06", title: "黑暗骑士三部曲", poster: P("155"), category: "犯罪", year: "2005–2012",
    description: "诺兰镜头下的哥谭：恐惧、混沌与象征。",
    films: ["batman-begins", "dark-knight", "dark-knight-rises"], order: "上映顺序",
  },
  {
    id: "spider", added: "2026-11-05", title: "蜘蛛侠：平行宇宙", poster: P("324857"), category: "动画", year: "2018–2023",
    description: "迈尔斯的多元宇宙，把漫画分格搬进电影。",
    films: ["spider-verse", "spider-verse-2"], order: "上映顺序",
  },
  {
    id: "inside-out", added: "2026-07-08", title: "头脑特工队", poster: P("150540"), category: "动画", year: "2015–2024",
    description: "大脑总部的两次扩建：从童年到青春期。",
    films: ["inside-out", "inside-out-2"], order: "上映顺序",
  },
  {
    id: "avatar", added: "2026-10-30", title: "阿凡达", poster: P("19995"), category: "科幻", year: "2009–2022",
    description: "潘多拉与苏利一家。",
    films: ["avatar", "avatar-2"], order: "上映顺序",
  },
  {
    id: "jurassic", added: "2026-08-22", title: "侏罗纪公园", poster: P("329"), category: "科幻", year: "1993",
    description: "目前只收了第一部。",
    films: ["jurassic-park"], order: "上映顺序",
  },
];
export const seriesById = (id) => series.find((s) => s.id === id);

export const collections = [
  { id: "sci-fi-weekend", name: "周末科幻马拉松", description: "两晚连看，尽量按世界观排序。", films: ["interstellar", "arrival", "dune", "dune2", "mad-max"], pinned: true, coverPreview: "backdrop" },
  { id: "restored", name: "4K 修复待看", description: "新修的拷贝，先留着完整时间。", films: ["in-the-mood", "last-emperor", "farewell-concubine"] },
  { id: "with-parents", name: "陪爸妈看", description: "国语优先，暴力镜头少。", films: ["crouching-tiger", "kung-fu-hustle", "shrek"] },
  { id: "commute", name: "通勤 90 分钟", description: "一部刚好一趟地铁。", films: ["tokyo-godfathers", "millennium-actress", "wall-e", "inside-out"] },
];

export const categories = [
  { id: "all", name: "全部", hidden: false },
  { id: "sci-fi", name: "科幻", hidden: false, children: [{ id: "space", name: "太空歌剧" }, { id: "cyber", name: "赛博未来" }] },
  { id: "animation", name: "动画", hidden: false },
  { id: "crime", name: "犯罪", hidden: false },
  { id: "drama", name: "剧情", hidden: false },
  { id: "action", name: "动作", hidden: false },
  { id: "comedy", name: "喜剧", hidden: true },
  { id: "doc", name: "纪录片", hidden: false },
];

export const tagGroups = [
  { name: "画质", tags: ["4K UHD", "杜比视界", "HDR10", "1080p"] },
  { name: "音轨", tags: ["杜比全景声", "TrueHD 7.1", "DTS-HD MA 5.1", "国语配音", "粤语原声"] },
  { name: "版本", tags: ["修复版", "导演剪辑", "IMAX 画幅"] },
  { name: "整理", tags: ["待归档", "缺字幕", "重复版本"] },
];

// —— 管理端 ——
export const intake = [
  { id: "q1", file: "Dune.Part.Two.2024.2160p.DV.HDR.TrueHD7.1.mkv", size: "58.6 GB", title: "沙丘：第二部", year: 2024, status: "待发布", match: 0.98, source: "JavDB", updated: "2 分钟前", missing: ["字幕"], poster: P("693134") },
  { id: "q2", file: "The.Last.Emperor.1987.REMASTERED.2160p.mkv", size: "48.7 GB", title: "末代皇帝", year: 1987, status: "待核对", match: 0.94, source: "TMDB", updated: "8 分钟前", missing: ["时长", "分类"], poster: P("746") },
  { id: "q3", file: "Inside.Out.2.2024.2160p.WEB-DL.mkv", size: "33.6 GB", title: "头脑特工队2", year: 2024, status: "待核对", match: 0.91, source: "TMDB", updated: "12 分钟前", missing: ["音轨"], poster: P("1022789") },
  { id: "q4", file: "Farewell.My.Concubine.1993.4K.RESTORED.mkv", size: "44.5 GB", title: "霸王别姬", year: 1993, status: "已确认", match: 0.99, source: "本地 NFO", updated: "26 分钟前", missing: [], poster: P("10997") },
  { id: "q5", file: "Spider-Man.Across.the.Spider-Verse.2023.2160p.DV.mkv", size: "63.5 GB", title: "蜘蛛侠：纵横宇宙", year: 2023, status: "待发布", match: 0.97, source: "TMDB", updated: "31 分钟前", missing: [], poster: P("569094") },
  { id: "q6", file: "Avatar.The.Way.of.Water.2022.1080p.mp4", size: "12.8 GB", title: "阿凡达：水之道", year: 2022, status: "失败", match: 0.42, source: "JavDB", updated: "44 分钟前", missing: ["匹配失败", "需人工指定"], poster: P("76600") },
  { id: "q7", file: "Robot.Dreams.2023.1080p.BluRay.mp4", size: "3.4 GB", title: "机器人之梦", year: 2023, status: "待发布", match: 0.95, source: "TMDB", updated: "1 小时前", missing: [], poster: P("838240") },
];

export const jobs = [
  { id: "j1", name: "扫描 /Volumes/Media/inbox", state: "running", progress: 62, detail: "已发现 128 个视频，跳过 6 个重复文件", eta: "约 4 分钟", started: "14:32" },
  { id: "j2", name: "抓取缺少的演员头像", state: "running", progress: 18, detail: "12 / 66 位人物", eta: "约 9 分钟", started: "14:36" },
  { id: "j3", name: "生成 4K 缩略图", state: "queued", progress: 0, detail: "等待扫描完成", eta: "—", started: "—" },
  { id: "j4", name: "校验文件完整性", state: "done", progress: 100, detail: "校验 312 个文件，2 个待重下", eta: "—", started: "13:05" },
  { id: "j5", name: "备份数据库", state: "done", progress: 100, detail: "写入 /Volumes/Archive/vx/backup-1130.db", eta: "—", started: "03:00" },
];

export const volumes = [
  { mount: "/Volumes/Media", label: "主媒体库", total: 24, used: 18.2, films: 312, state: "online" },
  { mount: "/Volumes/Archive", label: "归档盘", total: 8, used: 4.1, films: 96, state: "online" },
  { mount: "/Users/wuxinbo/Movies/inbox", label: "下载暂存", total: 2, used: 1.4, films: 18, state: "warning" },
];

export const system = {
  version: "0.9.4 · main@19752f9",
  uptime: "6 天 4 小时",
  db: "1.8 GB · 42 张表",
  requests: "1,284 / 5 分钟",
  agents: "2 个任务在工作",
  lastScan: "今天 14:32",
  lastBackup: "今天 03:00",
  warnings: [{ level: "warn", text: "inbox 剩余空间低于 15%", at: "10 分钟前" }, { level: "info", text: "《阿凡达：水之道》匹配失败，等待人工指定", at: "44 分钟前" }],
};

export const activity = [
  { time: "14:32", text: "开始扫描 inbox，发现 128 个视频" },
  { time: "14:20", text: "发布《霸王别姬》4K 修复版" },
  { time: "13:58", text: "合并人物：赞达亚（2 条重复）" },
  { time: "13:05", text: "完成全库文件完整性校验" },
  { time: "11:40", text: "更新分类可见性：隐藏「喜剧」" },
];

export const viewer = { displayName: "Wuxinbo" };

export const stats = {
  films: films.length,
  people: people.length,
  series: series.length,
  collections: collections.length,
  watchHours: 214,
  storage: 18.2,
};

export const continueWatching = ["dune2", "interstellar", "parasite", "spirited-away"];
export const recentlyAdded = [...films].sort((a, b) => (a.added < b.added ? 1 : -1)).slice(0, 12);