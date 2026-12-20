(() => {
  const fleet = 'workspace.html?view=fleet';
  const charging = 'workspace.html?view=charging';
  const planning = 'workspace.html?view=planning';
  const deliveries = 'workspace.html?view=deliveries';
  const energy = 'workspace.html?view=energy';
  const reports = 'workspace.html?view=reports';
  const routes = 'route-optimization.html';
  const pages = {
    'fleet-system': {
      title:'Fleet Management System', category:'EVOLVE products',
      intro:'Bring vehicles, deliveries, energy and charging into one workspace for sustainable fleet scheduling.',
      heading:'One workspace for every fleet decision', image:'ev-fleet-banner.png',
      story:'From fleet inputs to a plan ready for review',
      storyCopy:'Review vehicle availability and delivery requirements, compare route energy estimates, then prepare a plan for operator review.',
      action:'Open fleet management', href:fleet, storyHref:planning,
      cards:[
        ['Inventory','Vehicle management','Review vehicle types, battery state and payload capacity.',fleet],
        ['Planning','Route optimization','Explore routes and their estimated energy requirements.',routes],
        ['Infrastructure','Charging management','Inspect station power and connector availability.',charging],
        ['Scheduling','Delivery planning','Review delivery windows and required loads.',deliveries],
        ['Energy','Energy analysis','Compare sample route distance and consumption.',energy],
        ['Review','Plan preparation','Set planning inputs and a minimum battery reserve.',planning],
        ['Reporting','Fleet reports','Review and export the sample vehicle summary.',reports],
        ['Workflow','Planning guide','Understand the steps from inputs to approval.','workspace.html?view=guide']
      ]
    },
    urban: {
      title:'Urban Delivery', category:'EVOLVE industries', industry:true, image:'city-fleet.png',
      intro:'Plan frequent city deliveries around stop density, delivery windows and the energy available in each vehicle.',
      heading:'City delivery planning at every stop',
      story:'Plan a city shift around energy and time',
      storyCopy:'Review the delivery queue and vehicle battery state before comparing candidate routes and depot charging options.',
      action:'Review delivery queue', href:deliveries, storyHref:routes,
      cards:[
        ['Inputs','Delivery windows','Review the time available for each city delivery.',deliveries],
        ['Planning','Route comparison','Compare candidate routes across multiple vehicles.',routes],
        ['Energy','Stop and start energy','Review energy estimates for the proposed routes.',energy],
        ['Inventory','Vehicle capacity','Match delivery loads with available electric vans.',fleet],
        ['Infrastructure','Depot charging','Check connector availability before the next shift.',charging],
        ['Review','Shift planning','Prepare the depot, delivery area and reserve inputs.',planning],
        ['Reporting','Fleet summary','Review sample vehicle records for the city fleet.',reports],
        ['Workflow','Planning guide','Follow the checks used before operator approval.','workspace.html?view=guide']
      ]
    },
    retail: {
      title:'Retail Logistics', category:'EVOLVE industries', industry:true, image:'electric-van.png',
      intro:'Coordinate store deliveries with vehicle capacity, receiving windows and charging needs across the retail network.',
      heading:'Plan deliveries around store requirements',
      story:'Connect store windows with fleet capacity',
      storyCopy:'Review delivery loads and receiving times, compare route options and prepare a request for the next delivery shift.',
      action:'Review delivery queue', href:deliveries, storyHref:planning,
      cards:[
        ['Inputs','Store delivery windows','Review the receiving times for each delivery.',deliveries],
        ['Inventory','Payload planning','Check vehicle payload limits against delivery loads.',fleet],
        ['Planning','Delivery routes','Explore route options for the retail delivery area.',routes],
        ['Energy','Energy requirements','Compare estimated consumption across routes.',energy],
        ['Infrastructure','Between shift charging','Review available connectors for the next shift.',charging],
        ['Review','Planning inputs','Prepare a delivery area and minimum reserve.',planning],
        ['Reporting','Fleet reports','Review and export the sample fleet summary.',reports],
        ['Workflow','Planning guide','See the steps for reviewing a fleet plan.','workspace.html?view=guide']
      ]
    },
    fleet: {
      title:'Fleet Management', category:'EVOLVE workspace', image:'ev-fleet-banner.png',
      intro:'Review vehicle availability, battery state and payload limits before assigning the next set of deliveries.',
      heading:'Manage vehicles across the fleet',
      story:'Review the vehicles available for your next plan',
      storyCopy:'Use the vehicle inventory to inspect battery state and payload capacity, then prepare a planning request.',
      action:'Open vehicle inventory', href:fleet, storyHref:planning,
      cards:[
        ['Inventory','Vehicle inventory','Review vehicle identifiers, types and capacity.',fleet],
        ['Energy','Battery state','Inspect state of charge and reserve considerations.',fleet],
        ['Planning','Vehicle assignments','Prepare inputs for assigning deliveries to vehicles.',planning],
        ['Inputs','Delivery queue','Review pending deliveries and time windows.',deliveries],
        ['Planning','Route review','Inspect sample routes and energy requirements.',routes],
        ['Infrastructure','Charging status','Review station and connector availability.',charging],
        ['Energy','Consumption estimates','Compare sample energy requirements by route.',energy],
        ['Reporting','Vehicle export','Export the displayed sample fleet records.',reports]
      ]
    },
    charging: {
      title:'Charging Management', category:'EVOLVE products', image:'charging-point.png',
      intro:'Review charging stations, connector availability and power limits when preparing an electric fleet schedule.',
      heading:'Plan charging around fleet availability',
      story:'Review station capacity before scheduling',
      storyCopy:'Inspect connector types and available power, then review vehicle battery state and planning constraints.',
      action:'Open charging workspace', href:charging, storyHref:planning,
      cards:[
        ['Infrastructure','Station inventory','Inspect the stations available in the sample network.',charging],
        ['Compatibility','Connector types','Review connector types and available ports.',charging],
        ['Capacity','Station power','Check the power rating at each charging station.',charging],
        ['Energy','Battery reserve','Set the minimum reserve for planning.',planning],
        ['Inventory','Vehicle state','Review battery state before scheduling a charge.',fleet],
        ['Planning','Route energy','Compare the energy required for sample routes.',energy],
        ['Review','Schedule constraints','Review charging needs alongside delivery windows.',planning],
        ['Workflow','Planning guide','Understand how charging fits into fleet planning.','workspace.html?view=guide']
      ]
    }
  };
  const key = new URLSearchParams(location.search).get('view');
  const view = Object.hasOwn(pages,key) ? key : 'fleet-system';
  const page = pages[view];
  document.title = `EVOLVE | ${page.title}`;
  document.querySelector('[data-ev-navigation]').dataset.page = view;
  const hero = `<div class="hero-center"><div class="feature-kicker">${page.category}</div><h1>${page.title}</h1><p>${page.intro}</p><div class="hero-actions"><a class="feature-button" href="${page.href}">${page.action} →</a></div></div>`;
  document.querySelector('#feature-page').innerHTML = `
    <section class="feature-hero ${page.industry ? 'industry' : ''}">${page.industry ? `<div class="hero-split">${hero}<img class="hero-image" src="assets/${page.image}" alt="Electric fleet for ${page.title}" /></div>` : hero}</section>
    <section class="feature-section"><h2>${page.heading}</h2><p class="section-intro">Explore the tools and planning steps for ${page.title.toLowerCase()}.</p>
      <div class="feature-grid">${page.cards.map(([tag,title,copy,href]) => `<a class="feature-card" href="${href}"><span class="card-badge">${tag}</span><h3>${title}</h3><p>${copy}</p><span class="card-link">Explore →</span></a>`).join('')}</div>
    </section>
    <section class="feature-section story-section"><div class="feature-kicker story-label">Featured workflow</div><div class="story"><div class="story-copy"><div class="feature-kicker">${page.category}</div><h2>${page.story}</h2><p>${page.storyCopy}</p><a class="feature-button" href="${page.storyHref}">Explore workflow →</a></div><img src="assets/${page.image}" alt="Electric fleet illustration" /></div></section>`;
})();
