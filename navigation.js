(() => {
  const host = document.querySelector('[data-ev-navigation]');
  if (!host) return;
  const current = host.dataset.page || 'overview';
  const groups = [
    ['Products', [['Operations workspace','operations.html#/','Open fleet operations overview','operations'],['Fleet management','operations.html#/fleet','Review vehicles and battery state','fleet'],['Route optimization','operations.html#/routes','Inspect proposed vehicle routes','routes'],['Charging management','operations.html#/charging','Review stations and connectors','charging']]],
    ['Industries', [['Urban delivery','feature.html?view=urban','Plan short routes with frequent stops','urban'],['Regional distribution','workspace.html?view=usecases&sector=regional','Review energy for longer journeys','regional'],['Retail logistics','feature.html?view=retail','Plan deliveries around store windows','retail'],['Industrial fleets','workspace.html?view=usecases&sector=industrial','Account for payload and depot charging','industrial']]],
    ['Resources', [['Delivery register','operations.html#/deliveries','Review delivery windows and payloads','deliveries'],['Plan validation','operations.html#/validation','Review proposal checks and evidence','validation'],['Energy analysis','workspace.html?view=energy','Compare route energy requirements','energy'],['Charging stations','operations.html#/charging','Inspect connector availability','charging']]],
    ['Company', [['About EVOLVE','workspace.html?view=guide','Learn about sustainable fleet scheduling','guide'],['Fleet overview','dashboard.html','Return to the fleet dashboard','overview'],['Planning workspace','operations.html#/planning','Generate a proposed fleet plan','planning'],['Fleet reports','workspace.html?view=reports','Explore the sample fleet summary','reports']]]
  ];
  host.className = 'ev-header' + (host.dataset.hero === 'true' ? ' over-hero' : '') + (host.dataset.compact === 'true' ? ' compact' : '');
  host.innerHTML = `<div class="ev-promo">EVOLVE fleet intelligence · <a href="workspace.html?view=guide">Explore the planning workflow →</a></div>
    <div class="ev-nav"><a class="ev-brand" href="dashboard.html"><span class="ev-brand-mark" aria-hidden="true">↗</span>EVOLVE</a>
    <button class="ev-mobile" type="button" aria-expanded="false" aria-controls="ev-menu">Menu ☰</button>
    <nav class="ev-menu" id="ev-menu" aria-label="Main navigation">
    ${groups.map(([name, links], i) => `<div class="ev-item"><button class="ev-trigger ${links.some(l => l[3] === current) && current !== 'overview' ? 'current' : ''}" type="button" aria-expanded="false" aria-controls="ev-drop-${i}">${name}<span class="ev-chevron" aria-hidden="true"></span></button><div class="ev-dropdown" id="ev-drop-${i}" hidden><div><p class="ev-drop-title">${name}</p><div class="ev-drop-links">${links.map(([label,href,desc,id],j) => `<a href="${href}" ${id === current ? 'aria-current="page"' : ''}><span class="ev-link-icon" aria-hidden="true">${['◇','↗','ϟ','◈'][j]}</span><span>${label}<small>${desc}</small></span></a>`).join('')}</div></div><aside class="ev-feature"><img src="assets/${['electric-van.png','city-fleet.png','charging-point.png','ev-fleet-banner.png'][i]}" alt="" /><strong>Explore ${name.toLowerCase()}</strong><small>${['Manage vehicles, routes and charging in one workspace.','Explore fleet planning across delivery environments.','Review fleet data and understand the planning process.','Discover the EVOLVE fleet planning workspace.'][i]}</small><a href="${links[0][1]}">Explore →</a></aside></div></div>`).join('')}</nav>
    <div class="ev-actions"><a class="ev-action" href="index.html">Sign out</a><a class="ev-action primary" href="operations.html#/planning">Build a plan</a></div></div>`;
  const triggers = [...host.querySelectorAll('.ev-trigger')];
  function close(except) { triggers.forEach(button => { if (button !== except) { button.setAttribute('aria-expanded','false'); delete button.dataset.clicked; document.getElementById(button.getAttribute('aria-controls')).hidden = true; } }); }
  function open(button) {
    close(button); button.setAttribute('aria-expanded','true');
    const drop = document.getElementById(button.getAttribute('aria-controls')); drop.hidden = false;
    const bounds = drop.getBoundingClientRect(); const rect = button.getBoundingClientRect();
    drop.style.setProperty('--arrow-x',`${rect.left + rect.width/2 - bounds.left}px`);
  }
  triggers.forEach(button => {
    button.addEventListener('click', () => { const wasOpen = button.getAttribute('aria-expanded') === 'true'; if (wasOpen && button.dataset.clicked === 'true') close(); else { open(button); button.dataset.clicked = 'true'; } });
    button.parentElement.addEventListener('mouseenter', () => { if (matchMedia('(min-width:801px) and (hover:hover)').matches) open(button); });
    button.parentElement.addEventListener('mouseleave', () => { if (matchMedia('(min-width:801px) and (hover:hover)').matches) close(); });
  });
  // Keep the menu open while crossing the gap beneath the navigation.
  host.querySelectorAll('.ev-dropdown').forEach(drop => { drop.addEventListener('mouseenter', () => open(triggers.find(b => b.getAttribute('aria-controls') === drop.id))); });
  const mobile = host.querySelector('.ev-mobile'); const menu = host.querySelector('.ev-menu');
  mobile.addEventListener('click', () => { const visible = menu.classList.toggle('open'); mobile.setAttribute('aria-expanded',String(visible)); if (!visible) close(); });
  document.addEventListener('click', event => { if (!event.target.closest('.ev-item')) close(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') { const active = triggers.find(b => b.getAttribute('aria-expanded') === 'true'); close(); if (active) active.focus(); else { menu.classList.remove('open'); mobile.setAttribute('aria-expanded','false'); } } });
  const update = () => host.classList.toggle('scrolled',window.scrollY > 20);
  window.addEventListener('scroll',update,{passive:true}); update();
})();
