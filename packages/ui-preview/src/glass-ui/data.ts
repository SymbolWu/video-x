import summit from "./art/summit.jpg";
import rain from "./art/rain.jpg";
import orbit from "./art/orbit.jpg";
import blue from "./art/blue.jpg";
import summer from "./art/summer.jpg";
import lin from "./art/lin.jpg";
import sora from "./art/sora.jpg";
import noah from "./art/noah.jpg";
import mia from "./art/mia.jpg";
import stillWide from "./art/glass-panel.webp";
import stillClose from "./art/glass-chrome.webp";

export const stills = [
  { src: stillWide, alt: "城市上空的桥梁" },
  { src: stillClose, alt: "影片剧照近景" },
];

export const films = [
  {
    id: "summit",
    title: "云海之上",
    cover: summit,
    year: 2025,
    genre: "冒险",
    rating: 8.9,
    quality: "4K HDR",
    duration: 7680,
    caption: "翻过这道山脊，就能看见日出。",
    description: "天亮之前，一位登山者踏上了父亲当年走过的山路。",
  },
  {
    id: "rain",
    title: "雨夜列车",
    cover: rain,
    year: 2024,
    genre: "剧情",
    rating: 8.6,
    quality: "4K",
    duration: 6410,
    caption: "下一站，终点站。",
    description: "离开故乡的最后一班列车上，澪收到一条来自十年前的留言。",
  },
  {
    id: "orbit",
    title: "失落星环",
    cover: orbit,
    year: 2025,
    genre: "科幻",
    rating: 9.1,
    quality: "4K HDR",
    duration: 8742,
    caption: "信号来自那道环的另一端。",
    description: "一艘失联的飞船突然出现，静静悬在沙海之上。",
  },
  {
    id: "blue",
    title: "深蓝之境",
    cover: blue,
    year: 2023,
    genre: "纪录片",
    rating: 8.8,
    quality: "4K",
    duration: 5782,
    caption: "水下三十米，世界安静了。",
    description: "跟随一群自由潜水者，在洋流与光线间寻找大海深处的声音。",
  },
  {
    id: "summer",
    title: "盛夏公路",
    cover: summer,
    year: 2024,
    genre: "旅行",
    rating: 8.3,
    quality: "1080P",
    duration: 7115,
    caption: "夏天还有很长，我们可以慢慢开。",
    description: "一辆小黄车，两位老朋友，沿着旧地图穿过盛夏的田野。",
  },
];
export type Film = (typeof films)[number];
export const series = [
  { name: "山海纪行", films: ["summit", "blue"] },
  { name: "在路上", films: ["rain", "summer"] },
];
export const people = [
  {
    id: "lin",
    name: "林屿",
    portrait: lin,
    role: "陈野",
    films: ["summit", "summer"],
  },
  {
    id: "sora",
    name: "夏川澪",
    portrait: sora,
    role: "澪",
    films: ["rain", "summer", "summit"],
  },
  {
    id: "noah",
    name: "诺亚·里德",
    portrait: noah,
    role: "安德森",
    films: ["orbit", "summit"],
  },
  {
    id: "mia",
    name: "米娅·戴维斯",
    portrait: mia,
    role: "旁白",
    films: ["blue", "orbit"],
  },
];
export type Person = (typeof people)[number];
