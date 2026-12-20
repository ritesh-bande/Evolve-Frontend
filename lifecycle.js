(() => {
  const host = document.querySelector('#lifecycle');
  if (!host) return;
  const stages = window.EVOLVE_LIFECYCLE;
  host.innerHTML = `<div class="lifecycle-heading"><h2>THE EV FLEET LIFECYCLE</h2><p>Energy aware scheduling from inputs to operator review</p></div><div class="life-tabs" role="tablist" aria-label="Fleet lifecycle"></div><div class="life-panel" id="life-panel" role="tabpanel"></div>`;
  const tabs = host.querySelector('.life-tabs'); const panel = host.querySelector('.life-panel');
  function select(index, focus) {
    const [name,heading,points,rows,href] = stages[index];
    [...tabs.children].forEach((button,i) => { button.setAttribute('aria-selected',String(i === index)); button.tabIndex = i === index ? 0 : -1; });
    panel.setAttribute('aria-labelledby','life-tab-'+index);
    panel.innerHTML = `<div class="life-copy"><div class="life-kicker">${name}</div><h3>${heading}</h3><div class="life-points">${points.map(([a,b]) => `<div class="life-point"><strong>${a}</strong><p>${b}</p></div>`).join('')}</div><a class="life-link" href="${href}">Explore ${name.toLowerCase()} →</a></div><div class="life-visual" aria-label="Illustrative ${name} summary"><div class="life-window"><div class="life-window-head"><i></i>${name} · Sample</div>${rows.map(([a,b]) => `<div class="life-row"><span>${a}</span><span>${b}</span></div>`).join('')}</div></div>`;
    panel.classList.remove('is-changing'); void panel.offsetWidth; panel.classList.add('is-changing');
    if (focus) tabs.children[index].focus();
  }
  stages.forEach(([name],i) => { const button = document.createElement('button'); button.type = 'button'; button.id = 'life-tab-'+i; button.textContent = name; button.setAttribute('role','tab'); button.setAttribute('aria-controls','life-panel'); button.addEventListener('click',() => select(i,false)); button.addEventListener('keydown',event => { let next; if (event.key === 'ArrowRight') next = (i+1)%stages.length; else if (event.key === 'ArrowLeft') next = (i+stages.length-1)%stages.length; else if (event.key === 'Home') next = 0; else if (event.key === 'End') next = stages.length-1; else return; event.preventDefault(); select(next,true); }); tabs.append(button); });
  select(0,false);
})();
