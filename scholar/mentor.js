// Local only. The caller supplies a Beijing calendar date; never consult the device clock.
import { finished, percent, weekday } from './plan.js?v=admit1';

const evidenceKinds = new Set(['competition', 'project', 'enrichment']);
const datedKinds = new Set([...evidenceKinds, 'exam', 'task']);
const text = value => typeof value === 'string' ? value.trim() : '';
const lacksProof = x => evidenceKinds.has(x.kind) && finished(x) && !text(x.result);
const records = items => Array.isArray(items) ? items.filter(x => x && typeof x === 'object') : [];

// ISO date-only strings are UTC midnights. Subtract day numbers, not local wall times.
function ordinal(day) {
  if (typeof day !== 'string' || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(day)) return NaN;
  const t = Date.parse(day);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === day ? t / 86400000 : NaN;
}

export function insights(items, day) {
  const today = ordinal(day);
  const monday = Number.isFinite(today) ? today - weekday(day) : NaN;
  const out = { weekDone: 0, weekTotal: 0, dueSoon: 0, missingEvidence: 0, overdue: 0 };
  for (const x of records(items)) {
    if (!datedKinds.has(x.kind)) continue;
    if (lacksProof(x)) out.missingEvidence++;
    const date = ordinal(x.date);
    const done = finished(x);
    if (date >= monday && date < monday + 7) {
      out.weekTotal++;
      if (done) out.weekDone++;
    }
    if (!done && date >= today && date < today + 7) out.dueSoon++;
    if (!done && date < today) out.overdue++;
  }
  return out;
}

// Stable action codes, separate from the user-facing copy and the order of the cards.
function step(duration, title, question, reason, first, second, output) {
  return { duration, title, question, reason, notes: '① ' + first + '\n② ' + second + '\n产出：' + output };
}

const cards = {
  rules: step(25, '选一场值得准备的竞赛', '哪种题目让你愿意花一个下午试一试？',
    '先看题目和投入，再决定是否报名。', '选一个感兴趣的主题，从主办方官网找当届规则和公开样题。',
    '核对组别、资格、报名日期和时区；还没公布的写“待确认”。', '一张附官方出处的参赛决策卡。'),
  trial: step(35, '限时试做一道赛题', '卡住时，最缺的是知识、方法还是时间？',
    '一道完整的试做能把笼统的备赛计划变成具体练习。', '选一道允许练习的公开题，独立计时做二十分钟，标出卡住的位置。',
    '对照公开解法或评分说明，写出下次先尝试的一步。', '一份试做稿和一条改进动作。'),
  review: step(25, '做一次竞赛复盘', '如果重来一次，你会在哪一步换方法？',
    '记录做过的选择，比只留名次更能说明你的判断。', '从最近一次练习或比赛中选一个转折点，写下当时的想法。',
    '用另一种方法重做这一小步，对比时间或结果。', '一张“原做法、改法、差别”复盘卡。'),
  submit: step(20, '演练一次竞赛提交', '交付前最容易漏掉哪一项？',
    '提前走一遍流程，可以给修正格式和补材料留时间。', '打开主办方当届说明，核对提交方式、文件格式和截止时区。',
    '用副本离线演练命名、打包和重新打开，不实际提交。', '一份提交检查表和可打开的练习副本。'),
  rubric: step(30, '把评分说明变成自查表', '哪一条评分说明还没在作品里体现？',
    '根据公开说明检查作品，能避免凭感觉分配精力。', '找当届公开评分说明，只摘与作品相关的两条；没有公布就列为待问。',
    '给每条配一个可展示的例子，标出缺口。', '两行标准、依据和缺口对照表。'),
  team: step(20, '画出一次协作交接', '哪一部分适合你负责，怎样交给下一位？',
    '具体的交接方式有助于说明自己的贡献。', '先核实是否允许组队；个人赛就把准备分成前后两个环节。',
    '写明每个环节的负责人、交付物和检查方法。', '一份两步交接单。'),
  redo: step(30, '换一个条件再解一次', '题目改动一点，原来的思路还成立吗？',
    '只改变一个条件，更容易看清方法的适用范围。', '找一道公开例题，改变一个条件并写下预测。',
    '重新求解，对照原题标出哪一步需要调整。', '一组原题与变式的对照笔记。'),
  pitch: step(20, '准备一分钟赛题讲解', '不看答案，能讲清为什么这样做吗？',
    '讲出理由能发现只记住了步骤的地方。', '选一道公开练习题，用三句话说清目标、选择和验证。',
    '计时讲一遍，把最难讲清的一句换成例子。', '一份一分钟讲解提纲。'),

  build: step(45, '动手验证一个最小原型', '只保留一个功能，怎样知道它真的有用？',
    '先动手做一个看得见的结果，再考虑扩展范围。', '写下一个使用场景和可观察的成功条件，用纸面模型或现有工具做最小版本。',
    '拿一个虚构样例跑通，记录预期和实际差异。', '一个可演示的原型和一条验证记录。'),
  compare: step(40, '给项目做一次对照验证', '改动前后，哪项结果真的不同？',
    '在同一条件下比较，才容易解释改动带来的影响。', '选一项可重复观察的指标，先用同一个样例记录原版表现。',
    '只改一个环节再测一次，如实保留无变化或失败的结果。', '一张前后对照表和一句结论。'),
  cases: step(30, '用三个样例找项目边界', '哪种输入最可能让方案失效？',
    '能解释限制，也是项目有说服力的一部分。', '各准备一个正常、极端和缺失信息的虚构样例。',
    '逐个验证，分别记下期望、实际结果和待修问题。', '三行测试记录。'),
  demo: step(30, '把项目整理成可复现演示', '第一次看到作品的人能自己试出来吗？',
    '明确入口和预期结果，能让别人独立理解作品。', '整理一份不含个人数据的示例，写下启动和操作步骤。',
    '从头照着步骤再做一遍，补上容易遗漏的条件。', '一份可复现的演示说明和示例。'),
  sketch: step(20, '画一张项目流程图', '从开始到看到结果，中间哪一步最不确定？',
    '把关键路径画出来，能找到值得先验证的环节。', '画出输入、处理、输出三个框，各填一个具体例子。',
    '圈出最不确定的环节，写一个能验证它的小测试。', '一张标明验证点的流程图。'),
  need: step(25, '把一个小麻烦变成项目问题', '日常哪件事值得少花五分钟？',
    '从具体场景出发，更容易判断项目有没有解决问题。', '观察一件重复发生的小事，记下现在的步骤和不便。',
    '写出要改变的一个步骤，以及怎样判断变化有用。', '一段问题描述和一个验收条件。'),
  choice: step(25, '比较两种项目方案', '在时间有限的情况下，你会舍弃什么？',
    '记录取舍可以解释为什么选择现在的方案。', '列两种做法，比较时间、材料和验证难度。',
    '选择一种，并写出在什么情况下会改选另一种。', '一张两方案决策表。'),
  story: step(25, '写一页项目说明', '不熟悉这个方向的人最需要看懂什么？',
    '把问题、行动和证据放在一起，便于检查缺口。', '用自己的话写清问题、个人贡献和当前限制。',
    '为每个结论配一张脱敏截图或一条验证记录，没验证的标明待查。', '一页附证据的项目说明。'),

  explore: step(35, '用一篇短文试读专业方向', '读完以后，你最想继续追问什么？',
    '先做一次小探索，再判断这个方向是否值得长期投入。', '从感兴趣的院系公开资源中选一篇入门文章，记下标题和出处。',
    '用自己的话解释一个概念，写一个仍不明白的问题。', '一张含出处、概念和问题的阅读卡。'),
  practice: step(35, '把学到的方法用在一个新例子上', '这次学习能帮你解决什么具体问题？',
    '小练习能把参加过的活动变成可说明的能力。', '选一个学到的方法，找一个不同于原例的情境。',
    '独立尝试并记下成功和没做通的部分。', '一份练习样例和两句反思。'),
  impact: step(25, '设计一次能收集反馈的小活动', '怎样判断参与者真的得到帮助？',
    '先定一个观察点，活动结束后才知道该记录什么。', '选一个具体需求，设计十分钟的分享或演示。',
    '写一道匿名反馈题，不收集姓名和联系方式。', '一份活动流程和一道反馈题。'),
  explain: step(30, '做一张给初学者的知识卡', '如果只能用一个例子，你会怎么解释？',
    '把知识讲给别人听，可以检验自己的理解。', '选一个刚学会的概念，画图或用日常例子解释。',
    '加一道自测题，核对答案并注明参考来源。', '一张带自测题的知识卡。'),
  map: step(25, '从一门课找出想补的技能', '课程介绍里的哪项能力最让你好奇？',
    '把方向拆成技能后，下一步学习会更具体。', '从院系官网选一门感兴趣的课程，查看内容简介。',
    '写下一项想练的技能，并给自己设一个能完成的小练习。', '一张课程、技能和练习对照卡。'),
  sources: step(30, '对照两份资料看同一个问题', '两份材料的结论为什么不完全一样？',
    '分清事实和解释，能让阅读笔记更可靠。', '选两份可公开查阅的资料，记下各自的出处和适用范围。',
    '各摘一个核心观点，用自己的话写出共同点和分歧。', '一张双来源比较表。'),
  journal: step(20, '记下一次能力变化', '现在会做、以前不会做的事是什么？',
    '具体行为比笼统评价更容易回顾。', '回想一次学习或服务经历，写下第一次遇到的困难。',
    '记下后来试过的办法和能支持变化的事实。', '一段有前后对比的成长记录。'),
  share: step(25, '设计一个小型分享提纲', '听众离开时，希望他们会做哪一步？',
    '用一个小目标限制范围，方便准备和复盘。', '确定一个主题，写下开场问题和现场示例。',
    '安排一个能让听众动手检验的收尾练习。', '一份三段式分享提纲。'),

  diagnose: step(35, '做一次标化限时诊断', '这次最影响发挥的是知识、速度还是读题？',
    '先摸清当前状态，再决定练什么，不把小样估成正式分数。', '从考试主办方的公开样题中选一小组，按说明限时完成。',
    '核对答案，把错题分为知识、读题和时间问题，圈出最多的一类。', '一张含用时、正确数和主要错因的诊断表。'),
  goal: step(25, '核对标化考试目标', '目标分数的来源清楚吗？有没有单项说明？',
    '不同项目和申请季的说明可能不同，需要区分个人目标与官方要求。', '找到目标项目当季的语言或考试说明，核对适用人群和接受的考试。',
    '分开记录官网原文依据与自己的备考目标，不明确的标待核实。', '一张带出处的考试目标卡。'),
  retry: step(30, '针对一种错因做标化复练', '换一组题后，同样的问题还会再出现吗？',
    '总分不能说明具体卡点，一轮短复练能检验调整是否有效。', '从最近练习中选一类高频错误，写出下次作答前的检查动作。',
    '找三道同类公开样题计时重做，用正确数和用时判断变化。', '三道复练记录和一条下一步策略。'),
  timing: step(25, '测一轮标化答题节奏', '在哪一步停留的时间最长？',
    '把时间分配记下来，能看清是否需要调整答题顺序。', '选一小段公开练习，分别记录读题、作答和复查时间。',
    '选一个环节调整，再用相近难度的练习复测。', '一份两轮用时对照。'),
  checkin: step(20, '核对考试当天的准备清单', '考试前还有哪件事容易临时找不到？',
    '考前把可确认的事项逐一勾掉，减少临时查找。', '按主办方通知核对日期、时区、地点或设备要求。',
    '列出待准备的证件类别、用品和出发或登录时间，不抄证件号码。', '一张考前自查清单。'),
  baseline: step(20, '整理一次标化练习记录', '之前的练习能用相同标准比较吗？',
    '练习来源与条件不同，直接比较总分容易误判。', '选一份练习，标注来源、题量、是否计时和完成日期。',
    '写下可重复的条件，为下一次练习留一行空白。', '一份可延续的练习记录表。'),
  explainError: step(20, '讲清一道标化错题', '哪个细节最容易把你带到错误答案？',
    '说清错在哪里，比只记住选项更容易迁移。', '选一道做错的题，不看解析再说一遍原来的思路。',
    '核对依据，用一句话写出识别同类陷阱的方法。', '一张错题辨析卡。'),
  plan: step(15, '排两次短练习', '下一次练习怎样判断有没有进步？',
    '把练习和复测成对安排，便于发现有效的方法。', '选一个薄弱环节，写下可测的练习目标。',
    '找两个可用时段，分别安排训练与复测，保持题量相近。', '两次练习安排和同一项检验指标。'),

  dates: step(25, '核对申请截止日期和材料', '申请、材料送达和补交日期是否分别写明？',
    '申请季、项目和申请人类别不同，不能套用别人的日期。', '在学校官网确认入学年度、专业和适用的申请类别。',
    '分列提交、送达和补交时间及原时区，记下材料与来源链接；没写明的标待确认。', '一份带来源、时区和待查项的截止清单。'),
  direction: step(25, '确认目标院校的专业方向', '两个相似的方向，哪一个更接近你想学的内容？',
    '先确认专业全名和申请入口，再核对对应的材料。', '在学校官网找两个感兴趣的方向，对比校区、学位和课程。',
    '选一个优先方向，记录官网入口及待核对的申请截止信息。', '一张专业对比卡和一个优先方向。'),
  official: step(20, '找到目标院校的申请官网', '哪个页面能直接确认本申请季的截止日期和材料？',
    '保存能回查的原始页面，后续更新时可以少走弯路。', '从学校官网的招生入口进入对应项目，核对入学年份和适用身份。',
    '保存具体链接和查阅日期，列出材料与截止日期；未公布就记待查。', '一张附来源的申请资料卡。'),
  files: step(30, '盘点申请材料的缺口', '哪些材料可以自己准备，哪些需要提前询问？',
    '分清责任和状态，比单列一长串文件名更有用。', '按目标项目官方清单逐项核对，不把可选材料当必交。',
    '标出已有、待准备、需向他人确认三种状态。', '一张带负责人和下一步的材料表。'),
  storyDraft: step(30, '从真实经历写一段申请素材', '哪一次选择最能说明你的兴趣是怎样形成的？',
    '先留下事实，再考虑如何组织表达。', '选一段亲身经历，分别写下遇到的问题、自己的行动和实际结果。',
    '补一句反思，删掉无法用具体事实支持的形容词。', '一段可以继续修改的经历草稿。'),
  ask: step(20, '整理一封招生咨询草稿', '看完官网后，最需要确认的一个问题是什么？',
    '把已查信息和疑点分开，问题会更容易回答。', '记录已核对的项目、申请季和官方页面。',
    '写一封只问一个具体问题的简短草稿，不填私人编号，也不发送。', '一封可复核的咨询草稿。'),
  fit: step(25, '找一条专业匹配的具体理由', '这个方向的哪门课与你做过的事有关？',
    '具体连接经历和课程，比复述排名更能体现选择依据。', '从院系官网选一门课或一个公开项目，记录名称及链接。',
    '用一段真实经历说明为什么感兴趣，再列一个希望解决的问题。', '一段有官网依据的选校理由。'),
  audit: step(20, '检查申请文件是否可读', '换一台设备，文件还能顺利找到并打开吗？',
    '提前检查副本，可以在正式提交前发现格式或版本问题。', '用一份脱敏副本对照官方格式、大小及命名说明。',
    '重新打开检查页序和清晰度，未核实的要求留空，不实际提交。', '一份文件检查记录。'),

  contestProof: step(20, '补齐竞赛成果凭证', '这次参赛中，你负责的部分能用什么证明？',
    '竞赛已完成，成果栏还空着。参与和尝试本身也可以留下记录。', '找到可核对的参赛回执、作品或官方结果，遮去私人编号。',
    '在原竞赛成果栏写下自己的贡献和凭证位置；没公布成绩就注明待公布。', '一条有出处的竞赛成果记录。'),
  projectProof: step(25, '补齐项目成果凭证', '哪段演示或测试记录最能说明你的贡献？',
    '项目已完成，但成果栏没有留下可复查的结果。', '选一张脱敏截图、一次测试记录或一个可复现的示例。',
    '在原项目成果栏写清自己做了什么、实际效果和证据位置。', '一条附验证依据的项目成果记录。'),
  activityProof: step(20, '补齐背景提升成果凭证', '哪件作品或哪条反馈能体现这次成长？',
    '活动已完成，成果栏还空着。先留下可核对的事实。', '选一份作品、学习笔记或匿名反馈，确认可以使用的内容。',
    '在原活动成果栏写下自己的行动、观察到的变化和凭证位置。', '一条可回查的活动成果记录。'),
  pendingScore: step(15, '核对考试出分状态', '成绩已经公布，还是仍在等待？',
    '考试已结束，成绩栏还没填写，不能把缺失当成零分。', '按主办方说明核对成绩查询时间和方式。',
    '已出分就核对并补录原考试；未出分则记下下次查看时间。', '一条成绩更新或待查提醒。'),
  resume: step(15, '核对进度并重新安排', '原定日期已过，实际进展到哪一步了？',
    '计划里仍显示未完成，先确认事实，不把日期经过当作失败。', '核对原事项已经做过的部分和剩下的障碍。',
    '若已完成就更新原记录；否则只挑一个下一步，另约可行时间。', '一条更新后的状态和后续安排。'),
  split: step(15, '拆出一个能交付的小步骤', '哪一步现在就可以开始，做完会留下什么？',
    '明确完成条件，下一次打开计划就知道从哪里继续。', '写下剩余工作中最小的一个动作和需要的材料。',
    '先做第一步，记录看到的结果或具体卡点。', '一份初稿、样例或待解决的问题清单。'),
};

const choices = {
  competition: ['rules','trial','review','submit','rubric','team','redo','pitch'],
  project: ['build','compare','cases','demo','sketch','need','choice','story'],
  enrichment: ['explore','practice','impact','explain','map','sources','journal','share'],
  exam: ['diagnose','goal','retry','timing','checkin','baseline','explainError','plan'],
  application: ['dates','direction','official','files','storyDraft','ask','fit','audit'],
};
const tags = {
  competition: '竞赛', project: '项目', enrichment: '背景提升', exam: '标化考试',
  application: '院校申请', task: '待办',
};
const proof = { competition: 'contestProof', project: 'projectProof', enrichment: 'activityProof' };
const normal = s => text(s).normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{Cf}]+/gu, '');
const knownTitles = new Set(Object.values(cards).map(x => normal(x.title)));

function topicOf(x) {
  if (x.kind === 'university') return 'application';
  if (x.kind !== 'task') return x.kind;
  // Only the shared title is used. Do not copy notes, results or scores into a suggestion.
  const label = text(x.title);
  if (/竞赛|比赛|赛题|备赛/.test(label)) return 'competition';
  if (/标化|考试|雅思|托福|模考|\b(?:sat|act|ielts|toefl)\b/i.test(label)) return 'exam';
  if (/申请|文书|推荐信|院校|选校|录取/.test(label)) return 'application';
  if (/项目|原型|作品/.test(label)) return 'project';
  if (/志愿|活动|实践|背景提升/.test(label)) return 'enrichment';
  return 'task';
}

function nextAction(x, days) {
  if (x.kind === 'university') {
    if (!text(x.url)) return 'official';
    return text(x.major) ? 'dates' : 'direction';
  }
  if (finished(x)) {
    if (lacksProof(x)) return proof[x.kind];
    if (x.kind === 'competition') return 'review';
    if (x.kind === 'exam') return text(x.score) ? 'explainError' : 'pendingScore';
    return null;
  }
  if (days < 0) return 'resume';
  const progress = percent(x);
  switch (x.kind) {
    case 'competition':
      if (days <= 3 || progress >= 80) return 'submit';
      return !x.date && !progress ? 'rubric' : 'trial';
    case 'project': return progress >= 80 ? 'demo' : progress ? 'compare' : 'build';
    case 'enrichment': return progress ? 'practice' : 'impact';
    case 'exam':
      if (days <= 1) return 'checkin';
      if (!text(x.score)) return 'diagnose';
      return text(x.target) ? 'retry' : 'goal';
    case 'task': return 'split';
  }
}

// Sort only fresh candidates. Date proximity never enters the key or the saved instructions.
function priority(x, days) {
  if (lacksProof(x)) return 8;
  if (x.kind === 'university') return !text(x.major) || !text(x.url) ? 10 : 12;
  if (finished(x)) return x.kind === 'exam' && !text(x.score) ? 11 : 15;
  if (days < 0) return Math.min(7, 1 - days);
  if (days <= 6) return days;
  if (x.kind === 'exam' && (!text(x.score) || !text(x.target))) return 9;
  return !Number.isFinite(days) ? 11 : 12 + Math.min(days, 300) / 300;
}

function context(x, days) {
  if (x.kind === 'university') {
    if (!text(x.url)) return '目标里还没留官网链接。';
    return text(x.major) ? '已有意向方向，可以按专业核对。' : '目标里还没选专业方向。';
  }
  if (finished(x) || days < 0) return '';
  if (days === 0) return '这项安排就在今天。';
  if (days <= 6) return '距计划日期还有' + days + '天。';
  if (x.kind === 'exam' && !text(x.score)) return '还没记录当前成绩。';
  if (percent(x)) return '当前进度为' + percent(x) + '%。';
  return '';
}

function caption(x) {
  const chars = Array.from(text(x.title).replace(/[\s\p{Cc}\p{Cf}]+/gu, ' '));
  return chars.slice(0, 24).join('') + (chars.length > 24 ? '…' : '');
}

/**
 * A page is selected after filtering and deduplication; offset 1 is the next group.
 * Missing/invalid day disables relative timing, rather than reading the system clock.
 */
export function ideas(items, options = {}) {
  const { day, focus, offset, limit } = options ?? {};
  const specific = typeof focus === 'string' && Object.hasOwn(choices, focus);
  const topics = specific ? [focus] : Object.keys(choices);
  const size = Number.isSafeInteger(limit) ? Math.max(0, limit) : 4;
  if (!size) return [];
  const page = Number.isSafeInteger(offset) && offset > 0 ? offset : 0;
  const today = ordinal(day);
  const rows = records(items);
  const titles = new Set(rows.map(x => normal(x.title)));
  const occupied = new Set(rows.map(x => x.kind));
  const linked = [];
  const used = new Set();
  const keys = new Set();
  const out = [];

  for (const item of rows) {
    if (!datedKinds.has(item.kind) && item.kind !== 'university') continue;
    const topic = topicOf(item);
    if (specific && topic !== focus) continue;
    // Do not turn a saved suggestion into a chain of tasks about tasks.
    const baseTitle = normal(text(item.title).split('｜')[0]);
    if (item.kind === 'task' && knownTitles.has(baseTitle)) continue;
    const days = ordinal(item.date) - today;
    const code = nextAction(item, days);
    if (code) linked.push({ item, topic, days, code, rank: priority(item, days) });
  }

  linked.sort((a, b) => a.rank - b.rank);
  function add(topic, code, item, days) {
    const card = cards[code];
    const label = item && caption(item);
    const title = label ? card.title + '｜' + label : card.title;
    // V1 ids are UUIDs; also accept short opaque IDs from offline fixtures.
    const id = item && typeof item.id === 'string' && /^[\w.-]{1,48}$/.test(item.id) ? item.id : '';
    const key = id ? code + ':' + id : code;
    if (keys.has(key) || titles.has(normal(title)) || titles.has(normal(card.title))) return;
    const kind = (item || topic === 'application' || occupied.has(topic)) ? 'task' : topic;
    out.push({
      key, kind, ...card, title, tag: tags[topic],
      reason: (item ? context(item, days) : '') + card.reason,
      ...(id ? { relatedId: id } : {}),
    });
    keys.add(key);
    titles.add(normal(title));
    used.add(code);
  }
  for (const { item, topic, days, code } of linked) add(topic, code, item, days);

  // Interleave themes. Don't offer an unlabelled copy of a linked step, even once saved.
  for (const x of rows) {
    const base = normal(text(x.title).split('｜')[0]);
    if (knownTitles.has(base)) titles.add(base);
  }
  const shown = new Set(out.map(x => x.tag));
  topics.sort((a, b) => Number(shown.has(tags[a])) - Number(shown.has(tags[b])));
  const rounds = Math.max(...topics.map(t => choices[t].length));
  for (let i = 0; i < rounds; i++) {
    for (const topic of topics) {
      const code = choices[topic][i];
      if (code && !used.has(code)) add(topic, code);
    }
  }
  if (!out.length) return [];
  const count = Math.min(out.length, size);
  const start = ((page % out.length) * count) % out.length;
  return Array.from({ length: count }, (_, n) => out[(start + n) % out.length]);
}
