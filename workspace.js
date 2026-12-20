(() => {
  const params = new URLSearchParams(location.search);
  const names = ['fleet','deliveries','charging','energy','planning','reports','guide','usecases'];
  const view = names.includes(params.get('view')) ? params.get('view') : 'fleet';
  document.querySelector('[data-ev-navigation]').dataset.page = view === 'usecases' ? (params.get('sector') || '') : view;
  const main = document.querySelector('#workspace');
  const vehicles = [
    ['EV-1001','Electric van',82,850,'Available'],
    ['EV-1002','Electric van',64,850,'Available'],
    ['EV-1003','Electric truck',38,2400,'Charging'],
    ['EV-1004','Electric van',19,850,'Reserve low']
  ];
  const deliveries = [
    ['DL-101','Central district','09:00–11:00',420,'Pending'],
    ['DL-102','Riverside','10:00–13:00',610,'Pending'],
    ['DL-103','East industrial park','13:00–16:00',1200,'Pending']
  ];
  const stations = [
    ['Depot North','CCS','2 / 4','120 kW','Available'],
    ['Central Hub','CCS','1 / 2','150 kW','Available'],
    ['Riverside Point','Type 2','0 / 2','44 kW','Occupied']
  ];
  const titles = {
    fleet:['Fleet management','Review vehicle availability, battery state and payload capacity.'],
    deliveries:['Deliveries','Review delivery windows and payloads before assigning vehicles.'],
    charging:['Charging management','Review connector availability and station power for charging plans.'],
    energy:['Energy analysis','Compare sample route energy requirements and battery reserves.'],
    planning:['Fleet planning','Prepare a planning request and review the inputs before operator approval.'],
    reports:['Reports','Review a summary of the sample fleet and export the displayed vehicle data.'],
    guide:['Planning workflow','Understand how EVOLVE connects energy simulation with fleet scheduling.'],
    usecases:['Fleet use cases','Explore how fleet planning changes across delivery environments.']
  };
  const [title, description] = titles[view];
  document.title = `EVOLVE | ${title}`;
  document.querySelector('#workspace-title').textContent = title;
  document.querySelector('#workspace-intro').textContent = description;
  function element(tag, className, text) { const el = document.createElement(tag); if (className) el.className = className; if (text !== undefined) el.textContent = text; return el; }
  function stats(items) {
    const row = element('section','summary');
    items.forEach(([label,value]) => { const card = element('article','stat'); card.append(element('span','',label),element('strong','',value)); row.append(card); });
    main.append(row);
  }
  function table(title, headers, rows) {
    const panel = element('section','panel'); panel.append(element('h2','',title));
    const wrap = element('div','table-scroll'); const tbl = element('table');
    const head = tbl.createTHead().insertRow(); headers.forEach(h => { const th = element('th','',h); th.scope = 'col'; head.append(th); });
    const body = tbl.createTBody(); rows.forEach(row => { const tr = body.insertRow(); row.forEach((value,i) => { const td = tr.insertCell(); if (i === row.length-1) td.append(element('span','pill',value)); else td.textContent = value; }); });
    wrap.append(tbl); panel.append(wrap); main.append(panel); return panel;
  }
  function note(text) { main.append(element('p','notice',text)); }
  if (view === 'fleet') {
    stats([['Total vehicles','4'],['Available','2'],['Charging','1']]);
    table('Vehicle inventory',['Vehicle','Type','Battery SOC','Payload (kg)','Status'],vehicles.map(v => [v[0],v[1],v[2]+'%',v[3],v[4]]));
  } else if (view === 'deliveries') {
    stats([['Deliveries','3'],['Planning windows','3'],['Payload','2,230 kg']]);
    table('Delivery queue',['Delivery','Area','Time window','Payload (kg)','Status'],deliveries);
  } else if (view === 'charging') {
    stats([['Stations','3'],['Connectors','8'],['Available connectors','3']]);
    table('Station availability',['Station','Connector','Available / total','Power','Status'],stations);
  } else if (view === 'energy') {
    stats([['Sample distance','168 km'],['Energy required','72 kWh'],['Route options','3']]);
    table('Route energy estimates',['Vehicle','Distance','Energy','Deliveries','Status'],[
      ['EV-1001','52 km','21 kWh','8','Sample'],['EV-1002','61 km','25 kWh','8','Sample'],['EV-1003','55 km','26 kWh','8','Sample']
    ]);
    note('These example estimates illustrate the energy view. Actual results require vehicle parameters and the energy engine.');
  } else if (view === 'planning') {
    const panel = element('section','panel'); panel.append(element('h2','','Planning inputs'));
    const form = element('form'); const grid = element('div','form-grid');
    const fields = [['Depot','depot','text',params.get('depot') || ''],['Delivery area','destination','text',params.get('destination') || ''],['Planning date','shift','date',params.get('shift') || ''],['Minimum battery reserve (%)','reserve','number','20']];
    fields.forEach(([label,name,type,value]) => { const lab = element('label','',label); const input = element('input'); input.name = name; input.type = type; input.value = value; if (name !== 'reserve') input.required = true; else { input.min = 0; input.max = 100; input.required = true; } lab.append(input); grid.append(lab); });
    const lab = element('label','','Planning priority'); const select = element('select'); select.name = 'priority';
    ['Minimize energy','Minimize distance','Balance time and energy'].forEach(value => { const option = element('option','',value); select.append(option); }); lab.append(select); grid.append(lab);
    form.append(grid); const actions = element('div','form-actions'); const submit = element('button','','Review planning inputs'); submit.type = 'submit'; actions.append(submit); form.append(actions);
    const result = element('p','notice'); result.hidden = true; result.setAttribute('role','status'); form.append(result);
    form.addEventListener('submit', event => { event.preventDefault(); const data = new FormData(form); result.textContent = `Request prepared for ${data.get('depot')} to ${data.get('destination')} on ${data.get('shift')}. Priority is ${String(data.get('priority')).toLowerCase()} with ${data.get('reserve')}% minimum reserve. Connect the optimizer to calculate and validate an assignment.`; result.hidden = false; });
    panel.append(form); main.append(panel);
  } else if (view === 'reports') {
    stats([['Vehicles','4'],['Deliveries','3'],['Stations','3']]);
    const panel = table('Fleet summary',['Vehicle','Type','Battery SOC','Payload (kg)','Status'],vehicles.map(v => [v[0],v[1],v[2]+'%',v[3],v[4]]));
    const button = element('button','','Export vehicle CSV'); button.type = 'button'; button.style.marginTop = '18px'; panel.append(button);
    button.addEventListener('click', () => { const csv = [['Vehicle','Type','Battery SOC','Payload kg','Status'],...vehicles.map(v => [v[0],v[1],v[2]+'%',v[3],v[4]])].map(row => row.join(',')).join('\n'); const url = URL.createObjectURL(new Blob([csv],{type:'text/csv'})); const link = element('a'); link.href = url; link.download = 'evolve-fleet-sample.csv'; link.click(); URL.revokeObjectURL(url); });
  } else if (view === 'usecases') {
    const cases = {
      urban:['Urban delivery','Frequent stops and changing traffic affect energy use.',['Review stop density and delivery windows.','Account for payload changes through the route.','Plan charging around depot returns.']],
      regional:['Regional distribution','Longer journeys require careful battery and charging planning.',['Estimate energy for each route segment.','Review available connectors along the journey.','Maintain the required battery reserve.']],
      retail:['Retail logistics','Store opening times shape delivery assignments.',['Collect store delivery windows.','Review vehicle payload capacity.','Schedule charging between delivery shifts.']],
      industrial:['Industrial fleets','Heavy loads and shared depot infrastructure affect feasibility.',['Model payload and vehicle characteristics.','Check station power and connector availability.','Review assignments before dispatch.']]
    };
    const sector = params.get('sector'); const selected = Object.hasOwn(cases,sector) ? cases[sector] : cases.urban;
    document.querySelector('#workspace-title').textContent = selected[0]; document.querySelector('#workspace-intro').textContent = selected[1];
    document.title = `EVOLVE | ${selected[0]}`;
    const panel = element('section','panel'); panel.append(element('h2','','Planning considerations'));
    const grid = element('div','steps'); selected[2].forEach((copy,i) => { const step = element('article','step'); step.append(element('h3','','Step '+(i+1)),element('p','',copy)); grid.append(step); });
    panel.append(grid); const link = element('a','button','Open fleet planning'); link.href = 'workspace.html?view=planning'; link.style.marginTop = '18px'; panel.append(link); main.append(panel);
  } else {
    const steps = [['1. Gather inputs','Collect vehicle specifications, battery state, deliveries, time windows and station availability.'],['2. Estimate energy','Use the physics based energy engine to estimate consumption for candidate routes.'],['3. Check constraints','Evaluate battery reserves, connector exclusivity, station power and delivery obligations.'],['4. Review a plan','Compare feasible assignments and charging schedules before operator approval.']];
    const panel = element('section','panel'); panel.append(element('h2','','From inputs to approval')); const grid = element('div','steps');
    steps.forEach(([heading,copy]) => { const step = element('article','step'); step.append(element('h3','',heading),element('p','',copy)); grid.append(step); }); panel.append(grid); main.append(panel);
    note('The project brief describes the energy engine and candidate generation as implemented. Fleet assignment and charging selection still require integration.');
  }
  if (['fleet','deliveries','charging','reports'].includes(view)) note('Sample data for interface review. Connect the project backend to display live operational records.');
})();
