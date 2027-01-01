# QS 校方公布名次：来源和复核方法

**核对日期：2027-01-01。** [数据模块](../cloudflare/src/scholar-qs.js) 是学校自己发布的全球名次节选，非 QS 实时接口、全榜或学位项目排名。综合与学科分别按版次显示；本次为 2027 综合（27 校）、2026 学科（32 校，193 条细分、11 条大类）。将空值显示为「暂无校方可核实资料」，不是未上榜。

**直证门槛。** 同一校方可直接阅读的原文、表头或明确脚注必须把学校、QS、版次、全球口径、学科（如有）和名次对应起来。可以用同页明确的年份标题与本期表格；不能把网页日期、榜单发布时间、招生年份、搜索摘要或异页同批报道当作版次。未达标行直接移出数据，不在结果或索引中返回。本版 231 条事实来自 66 个不同的校方链接；204 条学科记录共用 46 个方向键。

## 接入

```js
import { lookupQS, subjectIndex } from './scholar-qs.js'; // 在 cloudflare/src 中
const school = await lookupQS('university-waterloo', ''); // 本校已收录项
const choices = subjectIndex(); // slug -> [{id,name}]，只列收录方向，不含名次
const one = await lookupQS('university-toronto', 'cs');   // 仍含综合
```

- 输入仅限院校 slug、可选学科 ID / 本校英文标签。空字符串或省略表示全部已收录学科。第三参数保留兼容，本版不发请求、不使用 fetch、账号或缓存。
- `world` 为 `{rank,year,url}` 或 null；`subjects` 各项另有 `id,name`。每行单独引用其 `url`；顶层 `url` 优先综合来源，其次为学科来源，空串不生成链接。缺项可能有中文 `reason`。
- `rank` 是字符串。保留校方明确给出的并列（如 `=11`）和区间（如 `51-100`），不补等号、不取中值、不将「前十」当第十。普通数字仅指校方公布的位次，不声明独占名次。不得依两校同名次反推并列。
- UI 用 `id` 跨校匹配，用 `name` 展示校方标签，大小写可按标题格式整理。相近标题可共用筛选键（如 `ai` 有 Data Science 与含人工智能的全称），不能据此说学校开设了同名专业。大类键 `field-*` 单独列示。合并其他数据时，按同校同口径比较版次；不可让过往综合、其他榜单或某个学科的年份覆盖另一项。

## 核验入口

每行链接指向校方，不跳转排名供应商。点击后核对下述正文、列头或脚注；同页其他榜单、国内名次和变化幅度均排除。括号为本模块收录学科条数，含大类。

| 学校和查询键 | 综合依据 | 学科依据 |
| --- | --- | --- |
| Waterloo · `university-waterloo` (9) | [校讯首段](https://uwaterloo.ca/news/waterloo-rises-2027-qs-world-university-rankings) | [工程学院 2026 年学科公告](https://uwaterloo.ca/engineering/news/waterloo-climbs-38th-qs-world-subject-rankings)；[本科招生 QS by Subject 2026 栏](https://uwaterloo.ca/future-students/university-of-waterloo-ranking)的数学全球 29，不用下方加拿大前五名单。 |
| UBC · `university-british-columbia` (5) | [About UBC，World Ranking × QS](https://www.ubc.ca/about/) | [计算机脚注](https://www.cs.ubc.ca/about/numbers)、[心理学 QS 段](https://psych.ubc.ca/news/2026-ranking/)、[体育全球项](https://www.grad.ubc.ca/node/115872)、[矿业 PDF 第 7 页学科列](https://mining.ubc.ca/sites/default/files/2026-11/ubc-mining-grad-programs-webinar-nov-4-2026.pdf#page=7)、[工程大类](https://engineering.ubc.ca/spotlight/why-engineering/one-of-canadas-best-engineering-programs)。 |
| Toronto · `university-toronto` (18) | [Quick facts 表末列](https://www.utoronto.ca/about-u-of-t/quick-facts) | [工学院报告图 5.1 的 World 列和 5.2d](https://www.engineering.utoronto.ca/about/annual-reports/by-the-numbers-2026/chapter-5-awards-rankings-2026/)、[校讯学科名次及升幅段](https://www.utoronto.ca/news/u-t-ranked-first-canada-among-top-17-globally-across-all-broad-subject-fields-qs)。 |
| Oxford · `university-oxford` (5) | 空；未核实 2027 精确全球综合名次 | [牛津新闻](https://www.ox.ac.uk/news/2026-03-25-oxford-tops-qs-world-university-rankings-four-subjects-named-overall-top-humanities)列四项第一和人文艺术大类。末段医学与计算机是其他榜。 |
| NUS · `national-university-singapore-nus` (17) | [硕士招生页全球数字](https://masters.nus.edu.sg/home) | [计算学院](https://www.comp.nus.edu.sg/news/nus-soc-4th-globally-in-computer-science-and-information-systems-3rd-in-data-science-ai-2026/)、[设计与工程学院](https://cde.nus.edu.sg/news/six-nus-cde-programmes-in-the-global-top-10/)、[校讯](https://news.nus.edu.sg/nus-leads-asia-in-the-qs-world-university-rankings-by-subject-2026/)；音乐按区间。 |
| NTU · `nanyang-technological-university-singapore-ntu` (12) | [QS WUR 2027 全球综合](https://www.ntu.edu.sg/about-us/facts-figures/university-rankings) | [计算学院 CS](https://www.ntu.edu.sg/computing/news-events/news/detail/no.-1-in-ai-worldwide--ntu-ccds-2026-rankings)、[校讯 2026 全球前五内的传播、材料、数据与 AI、电气、机械](https://www.ntu.edu.sg/news/detail/ntu-subjects-rank-among-world-s-best-in-qs-subject-rankings)、[工学院大类及 CCEB 化工、化学](https://www.ntu.edu.sg/admissions/undergraduate/programmes/by-college/college-of-engineering)、[理学院数学](https://www.ntu.edu.sg/science/admissions)、[教育学院](https://www.ntu.edu.sg/nie/news-events/news/detail/nie-ntu-singapore-ranked-8th-for-education-in-the-qs-world-university-rankings-2026-by-subject)、[人文社科学院心理学](https://www.ntu.edu.sg/hass/news-events/news/detail/cohass-shows-up-strong-in-qs-world-university-rankings-by-subject-2026)。 |
| 香港大学 · `university-hong-kong` (12) | [About HKU，全球项](https://www.hku.hk/en/about-hku) | [招生页学科卡](https://admissions.hku.hk/explore/global-reputation)逐条读来源，剔除标明 THE 的计算机、医学等。 |
| Melbourne · `university-melbourne` (16) | [Global ranking](https://about.unimelb.edu.au/facts-and-figures) | 同页 QS 学科表用 World 列；注意左边澳洲列也有等号。 |
| Sydney · `university-sydney` (11) | [QS 全球卡片](https://www.sydney.edu.au/about-us/our-world-rankings.html) | 同页按 World 和 QS 来源取值；不用可持续发展、贸易或硕士榜。 |
| MIT · `massachusetts-institute-technology-mit` (13) | [综合公告正文明确 2027 版](https://news.mit.edu/2026/qs-ranks-mit-worlds-no-1-university-0617) | [学科专稿](https://news.mit.edu/2026/qs-world-university-rankings-rates-mit-no-1-12-subjects-0325)；两稿不一致的统计、化学未收。化工是另一项。 |

### 其他校方来源

帝国理工、爱丁堡本科及信息学院三页均经匿名直读，九项的版次、名次和对应方向已核对，不再依赖检索摘要。校方网页可能改版，复查时以可读正文为准。

| 学校和查询键 | 综合依据 | 学科依据 |
| --- | --- | --- |
| 香港中文大学 · `chinese-university-hong-kong-cuhk` (4) | 同右 | [招生处：World 及 QS 2026 子段（THE 计算机排除）](https://admission.cuhk.edu.hk/introducing-cuhk/rankings/) |
| 香港科技大学 · `hong-kong-university-science-technology` (7) | [首段综合全球名次](https://hkust.edu.hk/qs-hong-kong-university-ranking.html) | [工程学院榜卡，按各项 QS 脚注排除 THE 计算机](https://hkust.edu.hk/about/ranking/engineering) |
| UCL · `ucl` (6) | [新闻标题明确 joint eighth](https://www.ucl.ac.uk/news/2026/jun/ucl-ranked-joint-eighth-qs-world-university-rankings-2027) | [UCL 学科公告，首次与保持名次分开核对](https://www.ucl.ac.uk/news/2026/mar/prestigious-qs-rankings-elevate-ucl-global-top-10-four-more-subjects) |
| Warwick · `university-warwick` (5) | [PAIS 首段全球与英国分列](https://warwick.ac.uk/fac/soc/pais/othernews/warwick-rises-in/) | [Top 50 subjects for 2026 名单](https://warwick.ac.uk/news/pressreleases/warwick-surges-in/) |
| Imperial College London · `imperial-college-london` (5) | 同右 | [Imperial Reputation：QS 综合与 by Subject 2026 段，截于 THE 标题前](https://www.imperial.ac.uk/study/student-life/reputation/) |
| Edinburgh · `university-edinburgh` (2) | [本科 Rankings 全球名次，硕士招生亦同](https://study.ed.ac.uk/undergraduate/rankings) | [Informatics：QS 2026 学科两行，非就业排名](https://informatics.ed.ac.uk/about/our-reputation) |
| Bristol · `university-bristol` (3) | [新闻全球排名，非英国第 8](https://www.bristol.ac.uk/news/2026/june/university-of-bristol-ranked-8th-in-uk-in-latest-qs-world-university-rankings.html) | [新闻前 20 学科的 world 项](https://www.bristol.ac.uk/news/2026/march/record-number-of-university-of-bristol-subjects-ranked-among-the-top-20-in-the-world.html) |
| Manchester · `university-manchester` (2) | [国际排名表](https://www.manchester.ac.uk/about/rankings/index.htm)的 QS 2027 行：World 40，非 Europe 11 或 UK 7，未标并列。 | [化工](https://www.manchester.ac.uk/study/undergraduate/courses/2027/03340/beng-chemical-engineering/) QS 2026 全球 17，非 2027 入学年份；[会计金融](https://www.alliancembs.manchester.ac.uk/study/undergraduate/bsc-hons-accounting/) QS 2026 全球 21。`Engineering - Chemical` 延用原校方标签以兼容已选方向，课程页写作 Chemical Engineering。 |
| 香港理工大学 · `hong-kong-polytechnic-university` (4) | [校方新闻全球综合首段](https://www.polyu.edu.hk/media/media-releases/2026/0618_polyu-rises-steadily-in-the-latest-qs-world-university-rankings-global-top-50/) | [校方新闻学科前 30 名明列位次](https://www.polyu.edu.hk/media/media-releases/2026/0325_polyu-ranked-top-30-globally-for-five-subjects-in-qs-world-university-rankings-by-subject-2026/) |
| 香港城市大学 · `city-university-hong-kong` (1) | 空；工学院综合暂挂 | [计算机系](https://www.cs.cityu.edu.hk/about-us/recognitions-achievements)明确列出 QS 2026 计算机与信息系统全球 67。 |
| McGill · `mcgill-university` (5) | [McGill Reporter 正文全球名次](https://reporter.mcgill.ca/mcgill-remains-canadas-top-university-in-2027-qs-world-university-rankings/) | [校报末段明确 QS by Subject 2026；Music 明确 tied](https://reporter.mcgill.ca/mcgill-among-worlds-best-universities-in-qs-rankings-by-subject/) |
| Alberta · `university-alberta` (4) | [Folio 世界序位非加拿大排序](https://www.ualberta.ca/en/folio/2026/06/uofa-ranks-fourth-in-canada-and-among-worlds-top-100-in-latest-qs-rankings.html) | [Folio 2026 学科稿，石油/矿业/运动/护理](https://www.ualberta.ca/en/folio/2026/03/latest-qs-subject-rankings-highlight-u-of-a-growing-strength.html) |
| McMaster · `mcmaster-university` (4) | 同右 | [排名总表 World 最后一列；学科 QS 段](https://discover.mcmaster.ca/our-story/rankings/) |
| 澳大利亚国立大学 · `australian-national-university` (5) | 同右 | [Systems and Society 页面，Computing、Engineering 与 Mathematics](https://systems.anu.edu.au/study/anu-world-rankings) |
| UNSW Sydney · `university-new-south-wales-unsw-sydney` (6) | 同右 | [校方排名页 Engineering 带星号的 globally，页脚 QS 年份](https://www.unsw.edu.au/about-us/excellence/rankings-reputation) |
| Queensland · `university-queensland` (2) | [新闻 2027 明确 equal，非去年或 U.S. News](https://news.uq.edu.au/2026-06-uq-ranked-global-top-40) | [EAIT 新闻首段世界项](https://www.eait.uq.edu.au/article/2026/03/uq-engineering-ranks-among-world%E2%80%99s-best) |
| Monash · `monash-university` (4) | [新闻全球综合首段](https://www.monash.edu/newsroom/news/2026/monash-achieves-highest-ever-position-in-qs-world-university-rankings-2027) | [Top 30 in the world，保留 QS 来源的 equal](https://www.monash.edu/about/our-rankings) |
| ETH Zürich · `eth-zurich` (4) | [ETH News 首段全球 2027，未追加未注明的并列](https://ethz.ch/en/news-and-events/eth-news/news/2026/06/global-qs-ranking.html) | [ETH 同文详情表 Rank 2026 列：数据与 AI 11、土木 4、材料 10、环境 4；须等动态表加载](https://ethz.ch/en/news-and-events/eth-news/news/2026/03/eth-zurich-still-the-worlds-best-university-in-earth-sciences.html) |
| Penn State · `pennsylvania-state-university` (4) | [Penn State 全球列明确 tied，非美国位次](https://www.psu.edu/news/penn-state-global/story/penn-state-ranks-23rd-us-92nd-globally-2027-qs-world-university-rankings) | [QS by Subject Top 25 和 Top 50](https://www.psu.edu/news/academics/story/penn-state-programs-shine-2026-qs-world-university-rankings-subject) |
| UC Davis · `university-california-davis` (5) | 未核实精确位次 | [UC Davis News 中 both subjects、tied for 及土木所在 51–100 分档](https://www.ucdavis.edu/news/rankings-recognize-global-leadership-uc-davis-0) |
| Texas A&M · `texas-am-university` (1) | 未核实精确位次 | [Veterinary Science 的全球名次，排除美国位次](https://stories.tamu.edu/news/2026/04/07/texas-am-college-of-veterinary-medicine-rises-to-no-3-in-us-no-5-in-world-in-2026-qs-rankings/) |
| Colorado Boulder · `university-colorado-boulder` (3) | 未核实精确位次 | [CU Boulder 全球项，括号限定仅 geology 并列](https://www.colorado.edu/today/2026/03/25/cu-boulder-highly-rated-qs-world-university-subject-rankings) |

附注：Manchester 采用有明确列标题的校方表格，不从新闻“前 40”推断名次。Imperial 声誉页计算机第九是 THE，不录入 QS。UCL、Queensland 和 Penn State 的全球并列依据正文，不从标题省略等号推断为单独名次。

## 本轮暂挂（不进入查询或索引）

| 学校 | 移出项 | 未达标原因 |
| --- | --- | --- |
| 香港城市大学 | 综合；土木与结构、电子电气、材料 | 原页无有效正文；工学院简章有数字但该栏未写版次。 |
| Waterloo | 材料、物理与天文、环境、体育、统计与运筹 | 校讯只写当期及发稿时间，另一页的加拿大名单不能证明全球名次。数学另有直证。 |
| Manchester | 石油工程、材料 | 主文未把这两项与具体版次直接对应；发稿日期和前十图片不足。 |
| NTU | 土木与结构、会计金融、商业与管理 | 总表所述第 16 届只配发布月份，未标学科榜年版；其他页的亚洲排序不是世界名次。另 12 项各有标年校方页面。 |

以上共 14 条（综合 1、学科 13）。旧版 244 条减去 14 条，另补曼大综合 1 条。Waterloo 数学、曼大两项和 NTU 十二项仅换直证链接，保留原键、名称及顺序。ETH 的年度表、McGill 同文末段和三页已直读的英国校方资料支撑原值。暂挂并不表示学校未上榜。

## 更新与回退

1. 找到大学官网当期公开页面并人工复核链接。先确认 QS、全球口径及版次；发布日期不等于版次。页面只有国家名次、前若干名或来源冲突时不补数。未找到可确认开放且稳定的按校排名 API，不抓取网页或复制第三方表格。
2. 核对每条原名和当前学科键。修改该校 `world` 或对应 `fromPage(year,url,rows)` 的小组；若新来源只核实了一项，拆开来源与版次，切勿把同组旧数据一并改年。更新本页核对日期、链接及范围。
3. 用独立记录逐项核对学校、标签、全球列、年、并列/区间和 URL。另跑空学科、指定学科、未收录、异常输入和多次查询；从仓库根目录可用下列只读命令抽查。确认 UI 逐条展示版次和出处，再由主组发布。
4. 回退仅恢复上述模块和本文至前一核验版本；不需数据库、缓存或账号变更。

```sh
node --input-type=module -e "import {lookupQS} from './cloudflare/src/scholar-qs.js'; console.log(await lookupQS('university-melbourne','sports'))"
```
