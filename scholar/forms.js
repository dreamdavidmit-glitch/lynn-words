import {groups, percent, stateOf, addDays, finished, hasDuplicate, previewImport} from './plan.js?v=admit1';
import {icon,esc,link,btn,empty,timeOf,scoreLine} from './ui.js?v=admit1';

export const input=(key,label,value='',args='')=>`<label>${esc(label)}<input name="${key}" value="${esc(value)}" ${args}></label>`;
export const area=(key,label,value,limit,placeholder='')=>`<label>${esc(label)}<textarea name="${key}" maxlength="${limit}" rows="3" placeholder="${esc(placeholder)}">${esc(value)}</textarea></label>`;
export const submit=(label,glyph='check')=>`<button class="primary" type="submit">${icon(glyph)}${esc(label)}</button>`;
const errors=`<div data-error role="alert"></div>`;
export const formEnd=(id,label='保存')=>`<p class="privacy">${icon('eye',16)} 保存后，Lynn 登录即可查看。</p>
 ${errors}<footer>${id?btn('delete','移入回收站','trash','danger',id):''}${btn('dismiss','取消')}${submit(label)}</footer>`;

export function showItem(x) {
  return `<div class="readout"><div class="sectionbar">
    <span class="seal ${x.kind}">${icon(groups[x.kind][1],22)}</span>${esc(groups[x.kind][0])}
    ${x.kind!=='course'?`<span class="fine">${finished(x)?'完成':percent(x)+'%'}</span>`:''}</div>
    <h2>${esc(x.title)}</h2><p>${esc([x.date,timeOf(x),x.location].filter(Boolean).join(' · '))}</p>
    ${x.kind==='exam'?scoreLine(x):''}
    ${x.result?`<h4>成果</h4><p>${esc(x.result)}</p>`:''}
    ${x.notes?`<h4>备注</h4><p>${esc(x.notes)}</p>`:''}</div>`;
}

export function itemEditor(x,existing) {
  const type = groups[x.kind][0];
  const choose = Object.entries(groups).filter(([k])=>k!=='university').map(([key,[name]])=>
    `<option value="${key}" ${key===x.kind?'selected':''}>${esc(name)}</option>`).join('');
  const course=x.kind==='course';
  const kind=`<label>类型<select name="kind" ${existing?'disabled':''}>${choose}</select></label>`;
  const details=course?'':`<label class="percent">完成进度<span><input type="range" min="0" max="100" step="1" value="${percent(x)}" aria-label="拖动调整进度">
        <input type="number" min="0" max="100" name="progress" required value="${percent(x)}" inputmode="numeric" aria-label="完成百分比"> %</span></label>
    ${x.kind==='exam'?`<div class="pair">${input('score','当前成绩',x.score,'maxlength="60" placeholder="尚未出分可留空"')}${input('target','目标成绩',x.target,'maxlength="60"')}</div>`:''}
    ${area('result','阶段成果',x.result,400,'完成了什么、获得了什么奖项…')}`;
  return `<form data-form="item">
    <div class="pair ratio">${kind}${input('title',type+'名称 *',x.title,'required maxlength="160" autofocus')}</div>
    ${input('date',course?'上课日期 *':x.kind==='exam'?'考试日期':'安排或截止日期',x.date,'type="date" min="1900-01-01" max="2199-12-31" '+(course?'required':''))}
    <div class="pair">${input('start','开始时间'+(course?' *':''),x.start,'type="time" '+(course?'required':''))}${input('end','结束时间'+(course?' *':''),x.end,'type="time" '+(course?'required':''))}</div>
    <div data-clash role="status"></div>
    ${input('location',course?'教室':'地点',x.location,'maxlength="160"')}
    ${details}
    ${area('notes','备注',x.notes,4000,'记下下一步，或要准备的材料。')}
    ${formEnd(existing?x.id:'',existing?'保存修改':'加入计划')}</form>`;
}

export function formValues(form,x) {
  const next={...x};
  for (const [k,v] of new FormData(form)) {
    if (k==='progress') {
      next.progress=Number(v);next.status=stateOf(next.progress);
    } else {
      if (v.trim()) next[k]=v.trim(); else delete next[k];
    }
  }
  return next;
}
export function validate(x,board) {
  if (!x.title) return '请填写名称。';
  if (x.kind==='university') {
    if (hasDuplicate(board.items,x)) return '这个学校和方向已在目标里，请直接编辑原记录。';
    if (x.url) {
      try {
        const link=new URL(x.url);
        if(link.protocol!=='https:'||link.username||link.password||/[\s\\]/u.test(x.url))return '学校官网需为不含账号信息的 https 链接。';
      } catch {return '请检查学校官网地址。';}
    }
    if (x.url && !/^https:\/\/[^/\s]+/i.test(x.url)) return '请输入以 https:// 开头的学校官网。';
    if (!!x.csRank !== !!x.csPeriod || (x.csPeriod && !/^(?!0000)\d{4}[-–]\d{4}$/.test(x.csPeriod))) return 'CSRankings 名次和统计区间需成对填写，区间格式为 YYYY-YYYY。';
    if (x.csRank && !/^[1-9]\d{0,4}$/.test(x.csRank)) return '科研名次请填写 1 至 99999 之间的整数。';
    if (x.csPeriod && Number(x.csPeriod.slice(0,4))>Number(x.csPeriod.slice(5))) return '统计区间的起始年份要早于或等于结束年份。';
    if (!!x.majorRank !== !!x.majorYear || (x.majorRank && !x.major)) return '请同时填入专业、名次和版次，或留空手记名次和版次。';
    return '';
  }
  if ((x.start||x.end) && !x.date) return '安排时间时，还要选一天。';
  if ((x.end && !x.start) || (x.start && x.end && x.start>=x.end)) return '结束时间须晚于同一天的开始时间。';
  return '';
}

export const importForm=(from,to=addDays(from,111))=>`<form data-form="import">
 <div class="notice"><b>只在本机解析，确认后才保存。</b>
  <p>选择要导入的日期范围。只有星期、没有日期的课程会按周展开。支持 CSV、TSV、XLSX 第一张可见工作表和 ICS 单次或每周课程。隐藏的表格行列会跳过。</p></div>
 <div class="pair">${input('from','起始日期',from,'required type="date"')}${input('to','结束日期',to,'required type="date"')}</div>
 <label class="file">选择课表文件<input type="file" name="schedule" required accept=".csv,.tsv,.ics,.ical,.icalendar,.ifb,.xlsx"></label>
 <p class="tiny">每行一门课；上限 5 MB、800 节。只导入同日课程，时间统一转为北京时间。重复记录会跳过；时间冲突会标出。导入只新增，修改或取消的老课程请在日历核对。</p>
 <a class="link" download="课程模板.csv" href="${esc(new URL('./schedule-template.csv',import.meta.url))}">${icon('download')} 下载 CSV 模板</a>
 ${errors}<footer>${btn('dismiss','取消')}${submit('预览课表','calendar')}</footer></form>`;

export function previewLessons(board,data) {
  const {accepted,duplicate,changed,collisionCount,conflicts} = previewImport(board.items,data.items);
  // The original file never leaves the browser. Review *all* shared fields,
  // including notes, and never replace edits made after a previous import.
  const notes=x=>x.notes?`<p class="memo">备注：${esc(x.notes)}</p>`:'';
  const describe=x=>`${esc(x.date)}　${esc(timeOf(x))}<strong>${esc(x.title)}</strong>${x.location?'教室：'+esc(x.location):''}${notes(x)}`;
  const list = accepted.map(x=>`<li>${describe(x)}
    ${conflicts.has(x)?'<span class="flag">时间重叠</span>':''}</li>`).join('');
  const differences=changed.length?`<details open><summary>${changed.length} 节同名同时段课程的教室或备注变了</summary>
    <p>已跳过这些重复课，保留原内容。如要更换，请在日历里编辑这节课。</p>
    <ol class="lessons">${changed.map(({old,incoming})=>`<li>保留 · ${describe(old)}<hr>跳过 · ${describe(incoming)}</li>`).join('')}</ol></details>`:'';
  const size=arr=>new TextEncoder().encode(JSON.stringify(arr)).byteLength;
  const identity='00000000-0000-4000-8000-000000000000';
  const incoming=accepted.map(x=>({...x,id:identity}));
  const excess=board.items.length+incoming.length+(board.trash?.length||0)>4000 ||
    size([...board.items,...incoming])+size(board.trash||[])+(board.trash?.length&&board.items.length+incoming.length?1:0)>1800000 ||
    size({baseVersion:board.version,opId:identity,changes:incoming.map(item=>({action:'put',item}))})>1900000;
  const blocked=excess&&incoming.length;
  const review=[data.skipped?'有课程被跳过':'',collisionCount?'时间有重叠':'',changed.length?'有不同版本的课程':''].filter(Boolean).join('、');
  const warning = data.warnings.length ? `<details open><summary>解析提示 · ${data.warnings.length}</summary><ul class="lessons">${data.warnings.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></details>` : '';
  const html=`<form data-form="lessons"><div class="notice">
    <h3>可添加 ${accepted.length} 节课</h3>
    <p>跳过重复 ${duplicate} 节 · 解析跳过 ${data.skipped} 条 · ${collisionCount} 节时间重叠</p></div>
    ${blocked?'<div class="flag">超出规划容量，本次还没有保存。请缩小日期范围或精简备注后再试。</div>':''}
    ${differences}${warning}
    ${list?`<ol class="lessons">${list}</ol>`:empty(duplicate?'这些课都已有记录':'未读到可导入的课程','可返回调整日期范围或换一个文件。')}
    ${review&&accepted.length&&!blocked?`<label class="confirm"><input type="checkbox" name="confirm" required>${review}。我已核对，只添加上方列出的 ${accepted.length} 节课。</label>`:''}
    <div class="privacy">${icon('eye',16)} 课程、教室和备注保存后，Lynn 也能看到。</div>
    ${errors}<footer>${btn('reimport','返回选文件','prev','soft')}${!blocked&&accepted.length?submit('确认导入 '+accepted.length+' 节'):''}</footer>
   </form>`;
  return {html,accepted:blocked?[]:accepted};
}

export const pairView=()=>`<form data-form="device">
  <div class="notice"><b>配对你自己的电脑</b><p>这台电脑上的程序和本地 AI 可以读写升学规划，含删除和恢复。配对不授予其他资料的访问权限。</p></div>
  ${input('label','电脑名称','', 'required maxlength="80" placeholder="给这台设备起个名字"')}
  <p class="tiny">配对凭据仅显示一次，90 天后失效。只粘贴到下载的程序，不填进 AI 聊天框或配置文件。</p>
  ${errors}<footer>${btn('dismiss','取消')}${submit('生成配对码','lock')}</footer></form>`;
export const pairing=value=>`<div class="stack"><div class="note">在电脑端粘贴后再关闭，此处不会再次显示。</div>
 <label>专用配对码<input name="paircode" autocomplete="off" type="password" readonly value="${esc(value.token)}"></label>
 <div class="actions">${btn('copy-code','复制配对码','copy','primary')}${btn('reveal','显示','eye','soft')}</div>
 <p class="tiny">有效至 ${esc(new Date(value.expiresAt).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'}))}。撤销时，电脑端和 MCP 将同时失去访问权。</p>
 ${errors}<footer>${btn('dismiss','已完成','check','paper')}</footer></div>`;
export function pairedList(devices) {
  return devices.map(x=>`<div class="devicerow"><span class="seal">${icon('monitor')}</span><div><strong>${esc(x.label)}</strong><small>有效至 ${esc(new Date(x.expiresAt).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'}))}</small></div>
    ${btn('revoke','撤销','','danger',x.id)}</div>`).join('')||'<p class="mutetext">还没有配对的电脑。</p>';
}
export function devicesView(info) {
  return `${info?`<div class="notice">${esc(info)}</div>`:''}
    <div class="columns">
    <div><section class="download">
     <span class="seal">${icon('monitor',24)}</span>
     <h2>把计划带到桌面</h2>
     <p>打开 Windows 版就能查看、修改和恢复规划。网页与电脑使用同一份记录。完整选校和课表导入在网页操作。</p>
     <a class="primary" href="./scholar/download/CarePlanner.exe?v=2.0.0" download="CarePlanner.exe">${icon('download')} 下载 Windows 版</a>
     <small>CarePlanner 2.0.0 · Windows 10 / 11 · 未签名</small>
     <a class="link" href="./scholar/download/SHA256.txt?v=2.0.0" target="_blank" rel="noopener">查看文件校验值 ${icon('out',16)}</a>
    </section></div>
    <div><section>${titleBlock('连接设备')}<p>电脑上打开程序，用下方生成的配对码连接。仅在可信电脑上配对。</p>
    ${btn('pair','配对电脑','add','primary')}<div data-devices aria-live="polite">正在确认已配对设备…</div></section>
    <section>${titleBlock('连接本地 AI')}<p>配对完成后，从电脑程序里复制 MCP 配置到本机客户端。选用标准输入输出（stdio），无需开放端口。</p>
    <code>CarePlanner.exe --mcp</code>
    <p class="tiny">想先看看再决定？对 AI 说「把建议放到问答板，先别排」。用 scholar_suggest 留下问题，scholar_inbox 查看进度。只有你能在 Care 上确认排期。</p>
    <p class="tiny">原有工具仍能按你的明确指令直接增改规划，只配对你信任的电脑和 AI。</p></section></div></div>`;
}
const titleBlock=t=>`<h3>${t}</h3>`;
