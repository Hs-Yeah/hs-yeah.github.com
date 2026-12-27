export interface Accent {
  name: string;
  label: string;
  hex: string;
  /** 与强调色搭配的文字/图标颜色（按 WCAG 对比度取黑或白） */
  on: '#000000' | '#FFFFFF';
}

export const ACCENTS: Accent[] = [
  { name: 'cyan', label: 'Cyan', hex: '#1BA1E2', on: '#000000' },
  { name: 'cobalt', label: 'Cobalt', hex: '#0050EF', on: '#FFFFFF' },
  { name: 'teal', label: 'Teal', hex: '#00ABA9', on: '#000000' },
  { name: 'emerald', label: 'Emerald', hex: '#008A00', on: '#000000' },
  { name: 'green', label: 'Green', hex: '#60A917', on: '#000000' },
  { name: 'lime', label: 'Lime', hex: '#A4C400', on: '#000000' },
  { name: 'yellow', label: 'Yellow', hex: '#E3C800', on: '#000000' },
  { name: 'amber', label: 'Amber', hex: '#F0A30A', on: '#000000' },
  { name: 'orange', label: 'Orange', hex: '#FA6800', on: '#000000' },
  { name: 'red', label: 'Red', hex: '#E51400', on: '#FFFFFF' },
  { name: 'crimson', label: 'Crimson', hex: '#A20025', on: '#FFFFFF' },
  { name: 'magenta', label: 'Magenta', hex: '#D80073', on: '#FFFFFF' },
  { name: 'pink', label: 'Pink', hex: '#F472D0', on: '#000000' },
  { name: 'violet', label: 'Violet', hex: '#AA00FF', on: '#FFFFFF' },
  { name: 'indigo', label: 'Indigo', hex: '#6A00FF', on: '#FFFFFF' },
  { name: 'brown', label: 'Brown', hex: '#825A2C', on: '#FFFFFF' },
  { name: 'olive', label: 'Olive', hex: '#6D8764', on: '#000000' },
  { name: 'steel', label: 'Steel', hex: '#647687', on: '#FFFFFF' },
  { name: 'mauve', label: 'Mauve', hex: '#76608A', on: '#FFFFFF' },
  { name: 'taupe', label: 'Taupe', hex: '#87794E', on: '#000000' },
];

export const SITE = {
  title: "Hs_Yeah's Blog",
  tagline: '小叶子是大笨蛋',
  author: { name: 'Yeah', github: 'Hs-Yeah', email: 'bYeahq@gmail.com' },
  description: "Hs_Yeah 的个人博客：ACM 题解、Jekyll、OS X 与日常笔记。",
  url: 'https://hs-yeah.github.io',
  lang: 'zh-CN',
  repo: 'https://github.com/Hs-Yeah/hs-yeah.github.com',
  defaultTheme: 'dark' as const,
  defaultAccent: 'cyan',
  /** giscus 评论：在 https://giscus.app 获取 repoId / categoryId 后填入即可启用 */
  giscus: {
    repo: 'Hs-Yeah/hs-yeah.github.com',
    repoId: '',
    category: 'Announcements',
    categoryId: '',
    mapping: 'pathname',
    reactionsEnabled: '1',
    inputPosition: 'top',
    lang: 'zh-CN',
  },
};
