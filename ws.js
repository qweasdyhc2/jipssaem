// 학습지 생성기 공통 도우미: 옵션 읽기 → 생성 → A4 페이지로 그리기 → 인쇄
const WS = (() => {
  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const chunk = (a, n) => { const r = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; };
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  // 세로 분수
  const frac = (n, d) => `<span class="fr"><span>${n}</span><span>${d}</span></span>`;
  // 같은 문제가 연달아 나오지 않게 뽑기 (key가 같으면 다시 뽑음)
  function uniq(make, n, key = (x) => JSON.stringify(x), tries = 50) {
    const seen = new Set(), out = [];
    while (out.length < n) {
      let x, k, t = 0;
      do { x = make(); k = key(x); } while (seen.has(k) && ++t < tries);
      seen.add(k); out.push(x);
    }
    return out;
  }

  // 세로셈 한 문제 (ans가 null이면 빈칸)
  const vcalc = (a, op, b, ans) => `<div class="vcalc"><div>${a}</div><div><span class="op">${op}</span>${b}</div><div class="ln">${ans == null ? '' : `<span class="ansv">${ans}</span>`}</div></div>`;
  // 문제 칸 배치: 열, 행 수를 주면 쪽을 꽉 채우는 격자
  const grid = (items, cols, cls = 'qgrid', flow = 'row') => `<div class="${cls}" style="height:100%;grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${Math.ceil(items.length / cols)},1fr);grid-auto-flow:${flow}">${items.join('')}</div>`;

  // 따라쓰기 칸 한 줄: chars 배열, size(mm), kind: 'b'(검정) 'g'(흐린 글씨) '' (빈칸) 또는 칸별 배열, guide: 십자 보조선
  const cells = (chars, n, size, kind, guide, font, color = '#8aa') => {
    let s = `<div class="trow">`;
    for (let i = 0; i < n; i++) {
      const ch = chars[i] == null ? '' : chars[i], k = Array.isArray(kind) ? kind[i] : kind;
      s += `<div class="cell${guide ? ' x' : ''}${k === 'g' ? ' g' : ''}" style="width:${size}mm;height:${size}mm;font-size:${(size * .74).toFixed(1)}mm;border-color:${color};${font ? `font-family:'${font}',serif;` : ''}"><span>${k ? esc(ch) : ''}</span></div>`;
    }
    return s + '</div>';
  };

  // 블록(줄 묶음) 배열을 쪽마다 나눔. hOf(block) = 높이(mm), H = 쪽 본문 높이, gap = 블록 사이
  function pack(blocks, hOf, H = 246, gap = 2.5) {
    const pages = [[]]; let used = 0;
    for (const b of blocks) {
      const h = hOf(b);
      if (pages[pages.length - 1].length && used + gap + h > H) { pages.push([]); used = 0; }
      used += (pages[pages.length - 1].length ? gap : 0) + h;
      pages[pages.length - 1].push(b);
    }
    return pages;
  }

  let cfg, form, sheets;
  const KEY = 'ws:' + location.pathname;

  function opts() {
    const o = {};
    form.querySelectorAll('[name]').forEach((el) => {
      const k = el.name;
      if (el.type === 'checkbox' && el.dataset.multi !== undefined) { (o[k] = o[k] || []); if (el.checked) o[k].push(el.value); }
      else if (el.type === 'checkbox') o[k] = el.checked;
      else if (el.type === 'radio') { if (el.checked) o[k] = el.value; }
      else o[k] = (el.type === 'number' || el.dataset.num !== undefined) ? Number(el.value) : el.value;
    });
    return o;
  }
  function save() {
    const v = {};
    form.querySelectorAll('[name]').forEach((el) => { v[el.name + (el.type === 'checkbox' || el.type === 'radio' ? '=' + el.value : '')] = (el.type === 'checkbox' || el.type === 'radio') ? el.checked : el.value; });
    try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* 저장 못 해도 동작 */ }
  }
  function load() {
    let v;
    try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { v = null; }
    if (!v) return;
    form.querySelectorAll('[name]').forEach((el) => {
      const k = el.name + (el.type === 'checkbox' || el.type === 'radio' ? '=' + el.value : '');
      if (!(k in v)) return;
      if (el.type === 'checkbox' || el.type === 'radio') el.checked = v[k]; else el.value = v[k];
    });
  }

  function page(title, body, o, extra = {}) {
    const who = o.who === false || extra.noWho ? '' :
      `<div class="who"><span>이름 <u></u></span><span>날짜 <u class="s"></u>월 <u class="s"></u>일</span>${extra.count ? `<span>맞은 개수 <u class="s"></u>/ ${extra.count}</span>` : ''}</div>`;
    return `<section class="page${extra.ans ? ' ans' : ''}"><div class="ph"><div class="pt">${extra.ans ? '<b class="tag">정답</b>' : ''}${esc(title).replace(/\s*\((.*)\)$/, ' <small>$1</small>')}</div>${extra.ans ? '' : who}</div>`
      + `<div class="pb">${body}</div><div class="pf">${o.site === false ? '&nbsp;' : `${esc((document.querySelector('.logo') || {}).textContent || '')} <b>jipssaem.com</b> 무료 인쇄용 학습지`}</div></section>`;
  }

  // 옵션을 주소에 담기 (글자 입력칸은 아이 이름, 문장이 들어가므로 절대 넣지 않음)
  function linkFromOpts() {
    const p = new URLSearchParams(), multi = {};
    form.querySelectorAll('[name]').forEach((el) => {
      if (el.tagName === 'TEXTAREA' || el.type === 'text') return;
      if (el.type === 'checkbox' && el.dataset.multi !== undefined) { multi[el.name] = multi[el.name] || []; if (el.checked) multi[el.name].push(el.value); }
      else if (el.type === 'checkbox') p.set(el.name, el.checked ? '1' : '0');
      else if (el.type === 'radio') { if (el.checked) p.set(el.name, el.value); }
      else p.set(el.name, el.value);
    });
    Object.keys(multi).forEach((k) => p.set(k, multi[k].join(',')));
    return location.origin + location.pathname + '?' + p.toString();
  }
  function optsFromLink() {
    const p = new URLSearchParams(location.search);
    if (![...p.keys()].length) return;
    form.querySelectorAll('[name]').forEach((el) => {
      if (el.tagName === 'TEXTAREA' || el.type === 'text' || !p.has(el.name)) return;
      const v = p.get(el.name);
      if (el.type === 'checkbox' && el.dataset.multi !== undefined) el.checked = v.split(',').includes(el.value);
      else if (el.type === 'checkbox') el.checked = v === '1';
      else if (el.type === 'radio') el.checked = el.value === v;
      else if (el.tagName === 'SELECT') { if ([...el.options].some((x) => x.value === v)) el.value = v; }
      else el.value = v;
    });
  }
  const track = (name, extra = {}) => { if (window.gtag) gtag('event', name, { page: location.pathname, ...extra }); };
  const inApp = () => /KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|Threads|Line\//i.test(navigator.userAgent);
  function say(msg) { const c = document.getElementById('msg'); if (!c) return; c.textContent = msg; c.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { c.hidden = true; }, 5000); }
  async function share() {
    const url = linkFromOpts(), title = document.title;
    if (navigator.share) {
      try { await navigator.share({ title, url }); track('share_sheet', { method: 'native' }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); say('링크를 복사했어요! 카톡이나 메모에 붙여 넣으면 같은 설정으로 열려요.'); track('share_sheet', { method: 'copy' }); }
    catch (e) { window.prompt('아래 링크를 복사하세요', url); track('share_sheet', { method: 'prompt' }); }
  }

  function render() {
    const o = opts();
    const n = Math.max(1, Math.min(10, o.sheets || 1));
    const qs = [], as = [];
    for (let i = 0; i < n; i++) {
      const r = cfg.gen(o, i);
      (r.pages || [r.page]).forEach((pg, j) => qs.push(page((r.titles && r.titles[j]) || r.title, pg, o, { count: r.count, noWho: r.noWho })));
      if (o.answer !== false) (r.answers || (r.answer ? [r.answer] : [])).forEach((pg) => as.push(page(r.title, pg, o, { ans: true })));
    }
    sheets.innerHTML = qs.join('') + as.join('');
    const c = document.getElementById('pcount');
    if (c) c.textContent = `A4 ${qs.length + as.length}쪽` + (as.length ? ` (문제 ${qs.length} + 정답 ${as.length})` : '');
    fit();
    save();
  }
  function fit() {
    const w = sheets.clientWidth;
    sheets.style.setProperty('--z', Math.min(1, w / 794).toFixed(3));
  }

  const loadJs = (src) => new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = no; document.head.appendChild(e); });
  async function savePdf(btn) {
    if (btn.disabled) return;
    const label = btn.textContent; btn.disabled = true; btn.textContent = '⏳ PDF 만드는 중';
    const box = document.createElement('div');
    try {
      if (!window.html2canvas) await loadJs('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
      if (!window.jspdf) await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      if (document.fonts) await document.fonts.ready;
      // 화면 미리보기는 폰 폭에 맞춰 줄어 있으니(zoom) 실제 A4 크기 복사본을 화면 밖에 두고 뜸
      box.style.cssText = 'position:absolute;left:-12000px;top:0;width:210mm;--z:1;background:#fff;padding:0;border-radius:0';
      box.className = 'sheets pdfbox';
      document.body.appendChild(box);
      const pages = [...sheets.querySelectorAll('.page')];
      const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
      for (let i = 0; i < pages.length; i++) {
        btn.textContent = `⏳ PDF ${i + 1}/${pages.length}쪽`;
        const cp = pages[i].cloneNode(true);
        cp.querySelectorAll('textarea, input').forEach((e, k) => { const o = pages[i].querySelectorAll('textarea, input')[k]; if (o) e.value = o.value; });
        cp.style.zoom = 1; cp.style.boxShadow = 'none';
        box.replaceChildren(cp);
        const cv = await window.html2canvas(cp, { scale: 2.5, backgroundColor: '#fff', useCORS: true, logging: false, windowWidth: 1200 });
        if (i) doc.addPage();
        doc.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297);
      }
      const h1 = (document.querySelector('h1.th') || document.body).cloneNode(true); h1.querySelectorAll('.ic').forEach((e) => e.remove());
      const name = h1.textContent.replace(/[^가-힣A-Za-z0-9 ]/g, '').trim().replace(/\s+/g, '_') || '학습지';
      const d = new Date(), ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
      doc.save(`집쌤_${name}_${ymd}.pdf`);
      track('pdf_download', { pages: pages.length, in_app: inApp() ? 1 : 0 });
      say('PDF 파일을 내려받았어요. 인쇄할 때는 배율 100%(실제 크기)로 뽑으세요.');
    } catch (e) {
      track('pdf_fail', { err: String(e && e.message || e).slice(0, 80) });
      say('PDF를 만들지 못했어요. 인쇄 버튼에서 대상을 \'PDF로 저장\'으로 골라 주세요.');
    } finally {
      box.remove(); btn.disabled = false; btn.textContent = label;
    }
  }

  function init(c) {
    cfg = c;
    const start = () => {
      form = document.querySelector(c.form || '#opt');
      sheets = document.getElementById('sheets');
      load();
      optsFromLink();
      if (c.setup) c.setup(form);
      let t, changed = false, byButton = false;
      const noteChange = () => { if (!changed) { changed = true; track('change_option'); } };
      form.addEventListener('change', () => { noteChange(); if (c.onchange) c.onchange(form); render(); });
      form.addEventListener('input', (e) => { if (e.target.tagName === 'TEXTAREA' || e.target.type === 'text') { noteChange(); clearTimeout(t); t = setTimeout(render, 400); } });
      form.addEventListener('submit', (e) => e.preventDefault());
      const rg = document.getElementById('regen');
      if (rg) rg.onclick = () => { track('new_sheet'); render(); };
      document.getElementById('print').onclick = () => {
        byButton = true;
        const go = () => window.print();
        // 글꼴과 그림이 다 불러와진 뒤 인쇄 (그림 학습지에서 빈칸이 나오지 않게)
        const imgs = [...sheets.querySelectorAll('img')].filter((i) => !i.complete).map((i) => new Promise((ok) => { i.onload = i.onerror = ok; }));
        Promise.all([document.fonts ? document.fonts.ready : null, ...imgs]).then(go);
        track('print_sheet', { in_app: inApp() ? 1 : 0 });
      };
      // PDF 파일로 바로 받기(11-25 문의 '인쇄만 뜨고 PDF 저장이 안 돼요'): 폰, 앱 안 브라우저도 되게 학습지를 그림으로 떠서 A4 PDF로
      const pb = document.getElementById('pdf');
      if (pb) pb.onclick = () => savePdf(pb);
      // 단축키, 브라우저 메뉴로 인쇄한 경우는 따로 셈
      window.addEventListener('beforeprint', () => { if (!byButton) track('print_browser'); });
      window.addEventListener('afterprint', () => { if (byButton && !bookmarkTip()) acaTip(); byButton = false; });
      const sh = document.getElementById('share');
      if (sh) sh.onclick = share;
      const ia = document.getElementById('inapp');
      if (ia && inApp()) ia.hidden = false;
      window.addEventListener('resize', fit);
      if (c.onchange) c.onchange(form);
      render();
    };
    // 단골 만들기(주인님 11-15): 인쇄 버튼으로 뽑은 뒤 즐겨찾기 안내, 한 브라우저에 14일에 한 번만
    // 안드로이드 크롬은 '앱 설치' 창을 직접 띄울 수 있어 미리 받아 둠(11-15 홈 화면에 추가)
    let installEv = null;
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEv = e; });
    window.addEventListener('appinstalled', () => track('pwa_install'));
    const bookmarkTip = () => {
      if (window.matchMedia && matchMedia('(display-mode: standalone), (display-mode: minimal-ui)').matches) return;  // 이미 홈 화면 아이콘으로 들어옴
      const K = 'jip_bmtip', now = Date.now();
      try { if (now - (+localStorage.getItem(K) || 0) < 14 * 864e5) return; localStorage.setItem(K, now); } catch (e) { return; }
      const ua = navigator.userAgent, ios = /iPhone|iPad/i.test(ua), mob = ios || /Android/i.test(ua), mac = /Mac/i.test(navigator.platform);
      const d = document.createElement('div');
      d.className = 'bmtip';
      d.innerHTML = '<b>⭐ 다음에도 바로 뽑으려면</b> ' + (installEv ? '<button type="button" class="inst">📲 홈 화면에 추가</button>'
        : ios ? '아래 <b>공유 버튼(⬆)</b> → <b>홈 화면에 추가</b>를 눌러 두세요.'
        : mob ? '브라우저 메뉴(⋮)에서 <b>홈 화면에 추가</b>를 눌러 두세요.'
        : '<b>' + (mac ? '⌘+D' : 'Ctrl+D') + '</b>로 즐겨찾기 해 두세요.') + ' <button type="button" class="x" aria-label="닫기">✕</button>';
      d.querySelector('.x').onclick = () => d.remove();
      const ib = d.querySelector('.inst');
      if (ib) ib.onclick = () => { track('pwa_prompt'); installEv.prompt(); installEv = null; d.remove(); };
      document.body.appendChild(d);
      setTimeout(() => d.remove(), ib ? 20000 : 12000);
      track('bookmark_tip', { mobile: mob ? 1 : 0, install: ib ? 1 : 0 });
      return true;
    };
    // 강의로 잇기(12-25): 즐겨찾기 안내가 안 뜬 인쇄 뒤에만, 한 브라우저에 30일에 한 번. build.py의 BRIDGE가 켜졌을 때만 뜸
    const acaTip = () => {
      if (!window.JIP_ACA) return;
      const K = 'jip_acatip', now = Date.now();
      try { if (now - (+localStorage.getItem(K) || 0) < 30 * 864e5) return; localStorage.setItem(K, now); } catch (e) { return; }
      const d = document.createElement('div');
      d.className = 'bmtip';
      d.innerHTML = '이 학습지 사이트는 AI 클로드에게 말로 시켜 만들었어요. <a href="https://claude-academy.app/?utm_source=jipssaem&utm_medium=site&utm_campaign=printtip" target="_blank" rel="noopener" data-go="academy-print"><b>만드는 법 1강(3분) 무료로 보기</b></a> <button type="button" class="x" aria-label="닫기">✕</button>';
      d.querySelector('.x').onclick = () => d.remove();
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 15000);
      track('aca_tip');
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }

  return { init, pack, cells, vcalc, grid, R, pick, shuffle, esc, chunk, range, frac, uniq, render };
})();
