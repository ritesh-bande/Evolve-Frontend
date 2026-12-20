(() => {
  const stageButtons = [...document.querySelectorAll('[data-stage]')];
  const detailButtons = [...document.querySelectorAll('[data-tab]')];
  const routes = document.querySelector('#routes-stage');
  const stagePanel = document.querySelector('#stage-panel');
  const panel = document.querySelector('#detail-panel');
  const rows = [
    ['EV-1001',52,21,8,'#13a259','a'],
    ['EV-1002',61,25,8,'#2866df','b'],
    ['EV-1003',55,26,8,'#9634d4','c']
  ];
  let currentTab = 'details';
  let settings = { window:'8:00 AM – 8:00 PM', priority:'Minimize energy', reserve:'20%' };
  const reviewed = new Set();
  let approvalDraft = '';
  const stageIndex = { input:0, routes:1, constraints:2, charging:3, approval:4, insights:5 };
  function animate(el) { el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter'); }
  function stageExtra(stage) {
    if (stage === 'constraints') return `<details class="stage-tools"><summary>Review checklist</summary><div class="review-list">${['Battery reserve reviewed','Payload capacity reviewed','Delivery windows reviewed','Charging availability reviewed'].map((label,i) => `<label><input type="checkbox" data-review="${i}" ${reviewed.has(i) ? 'checked' : ''}/> ${label}</label>`).join('')}</div></details>`;
    if (stage === 'approval') return `<details class="stage-tools"><summary>Operator review notes</summary><form class="draft-form"><label>Operator review notes<textarea name="notes" rows="3" placeholder="Record any changes or conflicts"></textarea></label><button class="primary-button" type="submit">Save review draft</button><p class="result" role="status" hidden></p></form></details>`;
    return '';
  }
  function wireStage(stage) {
    if (stage === 'constraints') stagePanel.querySelectorAll('[data-review]').forEach(box => box.addEventListener('change',() => { const i = Number(box.dataset.review); if (box.checked) reviewed.add(i); else reviewed.delete(i); }));
    if (stage === 'approval') {
      const form = stagePanel.querySelector('form'); form.elements.notes.value = approvalDraft;
      form.addEventListener('submit',event => { event.preventDefault(); approvalDraft = form.elements.notes.value; const result = form.querySelector('.result'); result.textContent = 'Review draft saved for this session. A validated plan is required for approval.'; result.hidden = false; });
    }
  }
  function selectStage(stage, focus = false) {
    if (!stageButtons.some(b => b.dataset.stage === stage)) stage = 'routes';
    stageButtons.forEach(b => { const active = b.dataset.stage === stage; b.setAttribute('aria-selected',String(active)); b.tabIndex = active ? 0 : -1; b.setAttribute('aria-controls',b.dataset.stage === 'routes' ? 'routes-stage' : 'stage-panel'); });
    routes.hidden = stage !== 'routes'; stagePanel.hidden = stage === 'routes';
    stagePanel.setAttribute('aria-labelledby','stage-tab-'+stage);
    routes.setAttribute('aria-labelledby','stage-tab-routes');
    if (stage !== 'routes') {
      const [name,heading,points,rows,href] = window.EVOLVE_LIFECYCLE[stageIndex[stage]];
      stagePanel.innerHTML = `<div class="life-panel"><div class="life-copy"><div class="life-kicker">${name}</div><h3>${heading}</h3><div class="life-points">${points.map(([title,copy]) => `<div class="life-point"><strong>${title}</strong><p>${copy}</p></div>`).join('')}</div><a class="life-link" href="${href}">Explore ${name.toLowerCase()} &#8594;</a>${stageExtra(stage)}</div><div class="life-visual" aria-label="Illustrative ${name} summary"><div class="life-window"><div class="life-window-head"><i></i>${name} ? Sample</div>${rows.map(([label,value]) => `<div class="life-row"><span>${label}</span><span>${value}</span></div>`).join('')}</div></div></div>`;
      wireStage(stage);
      animate(stagePanel);
    }
    if (focus) stageButtons.find(b => b.dataset.stage === stage).focus();
  }
  function selectTab(tab, focus = false) {
    currentTab = tab;
    detailButtons.forEach(b => { const active = b.dataset.tab === tab; b.setAttribute('aria-selected',String(active)); b.tabIndex = active ? 0 : -1; b.setAttribute('aria-controls','detail-panel'); });
    panel.setAttribute('aria-labelledby','detail-tab-'+tab);
    if (tab === 'details') {
      panel.innerHTML = `<div class="panel-heading"><h2>⌘ &nbsp;Route Details</h2><div class="panel-actions"><button class="text-button" type="button" id="export-routes">↓ Export data</button><span class="panel-meta">3 sample vehicles</span></div></div>
        <div class="table-scroll"><table><thead><tr><th>Vehicle</th><th>Route distance</th><th>Energy usage</th><th>Deliveries</th><th>Status</th></tr></thead><tbody>${rows.map(([id,km,kwh,count,color,key]) => `<tr><td><span class="vehicle"><i class="van-dot" style="--vehicle-color:${color}"></i>${id}</span></td><td>${km} km</td><td>${kwh} kWh</td><td>${count}</td><td><span class="pill ${key}">Sample route</span></td></tr>`).join('')}</tbody></table></div>
        <p class="note">Illustrative route data for interface review.</p>`;
      panel.querySelector('#export-routes').addEventListener('click',() => {
        const csv = [['Vehicle','Distance km','Energy kWh','Deliveries','Status'],...rows.map(([id,km,kwh,count]) => [id,km,kwh,count,'Sample route'])].map(r => r.join(',')).join('\n');
        const url = URL.createObjectURL(new Blob([csv],{type:'text/csv'})); const a = document.createElement('a'); a.href = url; a.download = 'evolve-sample-routes.csv'; a.click(); URL.revokeObjectURL(url);
      });
    } else if (tab === 'efficiency') {
      panel.innerHTML = `<div class="panel-heading"><h2>◷ &nbsp;Route Efficiency</h2><span class="panel-meta">Illustrative score</span></div><div class="efficiency-view"><div class="gauge"><span>94%<small>Sample</small></span></div><div><strong>Route assessment</strong><p class="note">Review battery balance, distance and energy constraints when comparing feasible plans.</p></div></div>`;
    } else if (tab === 'settings') {
      panel.innerHTML = `<div class="panel-heading"><h2>⚙ &nbsp;Optimization Settings</h2></div><form class="settings-form">
        <label>Time window<select name="window"><option>8:00 AM – 8:00 PM</option><option>6:00 AM – 2:00 PM</option><option>2:00 PM – 10:00 PM</option></select></label>
        <label>Priority<select name="priority"><option>Minimize energy</option><option>Minimize distance</option><option>Balance time and energy</option></select></label>
        <label>Minimum battery reserve<select name="reserve"><option>20%</option><option>15%</option><option>25%</option><option>30%</option></select></label>
        <div class="settings-actions"><button class="primary-button" type="submit">Run optimization</button></div><p class="result settings-actions" role="status" hidden></p></form>`;
      const form = panel.querySelector('form'); Object.entries(settings).forEach(([key,value]) => { form.elements[key].value = value; });
      form.addEventListener('change',() => { settings = Object.fromEntries(new FormData(form)); });
      form.addEventListener('submit',event => { event.preventDefault(); settings = Object.fromEntries(new FormData(form)); const result = form.querySelector('.result'); result.textContent = `Settings prepared for ${settings.window}, ${settings.priority.toLowerCase()}, with ${settings.reserve} reserve. Connect the optimizer to calculate a plan.`; result.hidden = false; });
    } else {
      panel.innerHTML = `<div class="panel-heading"><h2>▥ &nbsp;KPI Summary</h2><span class="panel-meta">Sample data</span></div><div class="summary-grid">${[['Deliveries','24'],['Total distance','168 km'],['Energy required','72 kWh'],['Vehicles','3']].map(([label,value]) => `<div class="summary-item"><span>${label}</span><strong>${value}</strong></div>`).join('')}</div>`;
    }
    animate(panel);
    if (focus) detailButtons.find(b => b.dataset.tab === tab).focus();
  }
  function wireTabs(buttons, key, select) {
    buttons.forEach((button,index) => {
      button.addEventListener('click',() => select(button.dataset[key]));
      button.addEventListener('keydown',event => {
        let next;
        if (event.key === 'ArrowRight') next = (index+1)%buttons.length;
        else if (event.key === 'ArrowLeft') next = (index+buttons.length-1)%buttons.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = buttons.length-1;
        else return;
        event.preventDefault(); select(buttons[next].dataset[key],true);
      });
    });
  }
  stageButtons.forEach(b => { b.id = 'stage-tab-'+b.dataset.stage; });
  detailButtons.forEach(b => { b.id = 'detail-tab-'+b.dataset.tab; });
  wireTabs(stageButtons,'stage',(stage,focus) => { selectStage(stage,focus); if (location.hash !== '#'+stage) location.hash = stage; });
  wireTabs(detailButtons,'tab',selectTab);
  window.addEventListener('hashchange',() => selectStage(location.hash.slice(1)));
  selectStage(location.hash.slice(1) || 'routes'); selectTab(currentTab);
})();
