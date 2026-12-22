const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const money = cents => (cents / 100).toLocaleString('en-US', { style:'currency', currency:'USD' });
const decimal = x => Number(x.toFixed(2));
const pct = (wins, n) => n ? decimal(100 * wins / n) + '%' : '—';
const when = date => new Date(date).toLocaleString([], { month:'short',day:'numeric',hour:'numeric',minute:'2-digit' });
const side = x => '<span class="badge ' + (x === 'YES' ? 'yes' : 'no') + '">' + esc(x) + '</span>';
const signed = x => '<span class="' + (x < 0 ? 'negative' : 'good') + '">' + (x > 0 ? '+' : '') + money(x) + '</span>';
const line = (label, value) => '<div class="line">' + label + '<strong>' + value + '</strong></div>';
let tab = 'markets';
let displayed = [];
function metric(label, value, note) {
  return '<div class="metric"><span>' + label + '</span><b>' + value + '</b><small>' + note + '</small></div>';
}
function render() {
  if (!state) return;
  const { book, scan } = state;
  const today = book.history.find(h => h.date === book.today);
  const pending = book.rows.filter(r => !r.result);
  const net = book.history.reduce((sum, h) => sum + h.pnl, 0);
  $('metrics').innerHTML = metric('Daily budget left', money(book.remaining), money(today.spent) + ' of ' + money(book.budget) + ' spent<progress value="' + today.spent + '" max="' + book.budget + '"></progress>')
    + metric('Settled P/L on sample day', signed(today.pnl), 'All time &nbsp; ' + signed(net))
    + metric('Open exposure', money(pending.reduce((s,r) => s+r.cost+r.fee,0)), pending.length + ' unsettled events')
    + metric('Win rate on sample day', pct(today.wins,today.decided), today.wins + ' of ' + today.decided + ' decided')
    + metric('Est. fees on sample day', money(today.fees), today.entries + ' sample entries');
  $('heading').textContent = {markets:'Market research',journal:'Trade journal',history:'Daily history'}[tab];
  $('filters').hidden = tab !== 'markets';
  if (tab === 'markets') markets(scan, book);
  if (tab === 'journal') journal(book);
  if (tab === 'history') historyTable(book);
}
function table(title, caption, columns, rows, empty) {
  $('count').textContent = title;
  $('caption').textContent = caption;
  $('table').innerHTML = rows.length ? '<table><thead><tr>' + columns.map(c => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>'
    + rows.map(cells => '<tr>' + cells.map((c,i) => '<td data-label="' + columns[i] + '"' + (i === 0 ? ' class="market"' : '') + '>' + c + '</td>').join('') + '</tr>').join('')
    + '</tbody></table>' : '<div class="empty">' + empty + '</div>';
}
function markets(scan, book) {
  const term = $('search').value.trim().toLowerCase();
  const num = id => parseInt($(id).value,10);
  const mode = $('model').selectedIndex;
  const sorted = [
    (a,b) => (b.votes ?? -1)-(a.votes ?? -1) || b.mid-a.mid,
    (a,b) => b.mid-a.mid, (a,b) => a.close-b.close, (a,b) => b.volume-a.volume,
  ];
  const held = new Map(book.rows.filter(r => !r.result).map(r => [r.event, r.ticker]));
  displayed = (scan?.rows || []).filter(r => r.mid >= num('min') && r.spread <= num('spread') && r.volume >= num('volume')
    && r.close > sampleTime && (!mode || (mode === 1 ? r.votes != null : r.votes >= 28))
    && (r.title + ' ' + r.ticker).toLowerCase().includes(term)).sort(sorted[$('sort').selectedIndex]);
  const count = displayed.filter(r => r.votes != null).length;
  table(displayed.length + ' matching markets', count + ' with a weather forecast · Select a market to explore',
    ['Market','Side','Implied','Ask','Spread','24h vol.','GFS votes','Closes','Paper'],
    displayed.map((r,i) => [
      '<button data-row="' + i + '">' + esc(r.title) + '</button><small>' + (r.outcome && !r.title.includes(r.outcome) ? esc(r.outcome) + ' · ' : '') + esc(r.ticker) + '</small>',
      side(r.side), '<b>' + r.mid + '%</b><progress max="100" value="' + r.mid + '"></progress>',
      decimal(r.ask/100) + '¢', r.spread + '¢', Math.floor(r.volume).toLocaleString(),
      r.votes == null ? '—' : '<span class="' + (r.votes >= 28 ? 'good' : '') + '">' + r.votes + ' / 31</span>',
      when(r.close) + (r.early ? '<small>May close early</small>' : ''),
      held.has(r.event) ? (held.get(r.event) === r.ticker ? '<span class="good">Recorded</span>' : '<small>Event held</small>') : '<button data-row="' + i + '">Explore</button>',
    ]), scan ? 'No matching quotes. Try a wider spread or smaller minimum volume.' : 'Choose a different filter.');
}
function journal(book) {
  table(book.rows.length + ' paper trades', 'Fictional trades · Fees estimated',
    ['Market','Side','Price','Qty','Cost incl. fee','Implied','GFS votes','Entry','Result','Net P/L'],
    book.rows.map(r => [
      esc(r.title) + '<small>' + esc(r.ticker) + '</small>',side(r.side),decimal(r.price/100)+'¢',r.qty,
      money(r.cost+r.fee) + '<small>' + money(r.fee) + ' fee</small>',r.mid + '%',r.votes == null ? '—' : r.votes + ' / 31',
      when(r.opened) + '<small>' + esc(r.source) + '</small>', r.result ? esc(r.result) : 'Open', r.pnl == null ? '—' : signed(r.pnl),
    ]), 'No samples available.');
}
function historyTable(book) {
  table('Daily performance', 'Sample dates · Net P/L at settlement',
    ['Date','Entries','Spent incl. fees','Est. fees','Still open¹','Decided','Wins','Win rate','Net P/L'],
    book.history.map(h => [h.date + (h.date === book.today ? ' · Sample day' : ''),h.entries,money(h.spent),money(h.fees),money(h.open),h.decided,h.wins,pct(h.wins,h.decided),signed(h.pnl)]), '');
  $('table').insertAdjacentHTML('beforeend','<p class="empty">¹ Current unsettled cost from entries on each date. Settlement figures can include trades opened earlier.</p>');
}
function dialog(title, html) {
  $('dialogtitle').textContent = title;
  $('body').innerHTML = html;
  $('error').textContent = '';
  if (!$('modal').open) $('modal').showModal();
}
// This fixture is entirely fictional. Everything runs in the current page.
const sampleTime = Date.parse('2025-05-15T12:00:00Z');
const samples = [
  ['Pine Harbor · Will the high reach 78°F?', 'NO', 89, 91, 1830, 30],
  ['Linden Falls · Will the high stay under 68°F?', 'YES', 87, 88, 4260, 29],
  ['Maple Ridge · Will the high exceed 90°F?', 'NO', 92, 94, 2110, 28],
  ['Lake Amber · Will the high reach 75°F?', 'YES', 83, 85, 3850, 26],
  ['Spring Bay · Will the high reach 70°F?', 'YES', 78, 81, 620, 24],
  ['Cedar Point · Will the high stay below 62°F?', 'NO', 68, 70, 425, 22],
  ['Silver Comets · Will they win the opening game?', 'YES', 91, 92, 15600, null],
  ['Westport Museum · Will attendance exceed 1,000?', 'NO', 84, 87, 864, null],
  ['Pine Harbor · Will the ferry depart on time?', 'YES', 95, 96, 2475, null],
  ['Lake Amber · Will the race finish before noon?', 'YES', 80, 84, 230, null],
  ['Linden Falls · Will the concert sell out?', 'YES', 90, 92, 72, null],
].map(([title,side,bid,ask,volume,votes],i)=>({
  title,side,bid:bid*100,ask:ask*100,mid:(ask+bid)/2,spread:ask-bid,volume,votes,
  ticker:'DEMO-'+String(i+1).padStart(2,'0'),event:'SAMPLE-'+i,close:sampleTime+(i+2)*3600000,
}));
const rows = [
  [0,2,2,0,null],[1,2,2,0,null],[2,1,1,0,'NO'],[3,2,2,0,'YES'],
  [4,1,2,1,'NO'],[5,1,2,1,'NO'],[6,1,1,2,'YES'],
].map(([i,qty,fee,days,result])=>{
  const m=samples[i];
  const opened=sampleTime-days*86400000-3600000*(i+1);
  const cost=m.ask*qty/100;
  return {...m,price:m.ask,qty,cost,fee,opened,result,source:'Sample',
    pnl:result===null?null:(m.side===result?100*qty:0)-cost-fee,
    date:new Date(opened).toISOString().slice(0,10)};
});
const history=['2025-05-15','2025-05-14','2025-05-13'].map(date=>{
  const list=rows.filter(r=>r.date===date);
  const sum=fn=>list.reduce((n,r)=>n+fn(r),0);
  return {date,entries:list.length,spent:sum(r=>r.cost+r.fee),fees:sum(r=>r.fee),
    open:sum(r=>r.result?0:r.cost+r.fee),pnl:sum(r=>r.pnl??0),
    decided:list.filter(r=>r.result).length,wins:list.filter(r=>r.side===r.result).length};
});
const state={scan:{rows:samples},book:{rows,history,today:history[0].date,budget:2000,remaining:2000-history[0].spent}};
function review(r) {
  const ask=r.ask/100;
  const fee=Math.ceil(7*ask/100*(1-ask/100));
  dialog('Explore a fictional contract','<p><strong>'+esc(r.title)+'</strong></p>'
    +line('Favored side',side(r.side))+line('Illustrative midpoint',r.mid+'%')
    +line('Sample bid / ask',r.bid/100+'¢ / '+ask+'¢')
    +line('Sample forecast agreement',r.votes==null?'Unavailable':r.votes+' / 31')
    +'<p><b>One hypothetical contract</b></p>'+line('Example fee',money(fee))
    +line('Net if correct',signed(100-ask-fee))+line('Net if wrong',signed(-ask-fee))
    +'<p class="note">This example uses invented prices and a $1 payout. Even a highly favored outcome can have a small upside compared with the loss if it misses.</p>');
}
function about(){
  dialog('About this demo','<p>Explore a fictional prediction market dashboard. All examples are built into this page. It has no live exchange connection, account access or order submission.</p>'
    +'<p><b>Markets.</b> Use the filters to compare implied probability, bid–ask spread, trading volume and simulated weather forecast votes. Implied probability is the midpoint of the favored side’s bid and ask.</p>'
    +'<p><b>Journal and daily history.</b> Sample trades illustrate how open exposure differs from settled returns. A high win rate alone cannot establish profitability. Dates, outcomes and amounts are fictional.</p>');
}
$('account').onclick=about;
$('how').onclick=about;
$('reset').onclick=()=>{
  $('search').value='';
  document.querySelectorAll('select').forEach(select=>{
    select.selectedIndex=Math.max(0,Array.from(select.options).findIndex(o=>o.defaultSelected));
  });
  document.querySelector('[data-tab="markets"]').click();
};
$('close').onclick=()=>$('modal').close();
$('filters').oninput=render;
$('table').onclick=e=>{
  const button=e.target.closest('button[data-row]');
  if(button) review(displayed[Number(button.dataset.row)]);
};
document.querySelectorAll('nav button').forEach(b=>{
  b.onclick=()=>{
    tab=b.dataset.tab;
    document.querySelector('nav .active').classList.remove('active');
    b.classList.add('active');
    render();
  };
});
render();
