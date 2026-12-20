(() => {
  const svg = document.querySelector('#route-map-svg');
  if (!svg) return;
  let seed = 46;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const colors = ['#13a259','#2866df','#9634d4'];
  let blocks = '', streets = '';
  // A drawn street network keeps the illustrative map available offline.
  for (let y = -140; y < 480; y += 29) {
    for (let x = -100; x < 1350; x += 42) {
      const dx = 3 + random()*3, dy = 3 + random()*3;
      const fill = random() < .11 ? '#d1e5c6' : ['#e4e3dc','#e9e7df','#dedfd7','#eceae2'][Math.floor(random()*4)];
      blocks += `<rect x="${x+dx}" y="${y+dy}" width="${42-dx-3}" height="${29-dy-3}" rx="${2+random()*3}" fill="${fill}"/>`;
      if (random() > .35) streets += `<path d="M${x+5} ${y+15}h32"/>`;
    }
  }
  const roads = ['M-30 87 Q230 101 480 73 T940 57 T1240 35','M-30 224 Q210 199 440 176 T850 129 T1240 102','M-20 307 Q270 260 480 252 T870 209 T1240 185','M110 -30 Q170 65 220 154 T327 340','M350 -30 Q394 73 441 165 T535 340','M690 -30 Q645 70 604 180 T547 340','M910 -30 Q870 66 821 175 T758 340','M1110 -30 Q1050 77 1003 182 T941 340'];
  const routes = [
    [[160,128],[215,109],[269,65],[363,48],[438,91],[506,132],[560,145]],
    [[560,145],[625,106],[700,78],[780,28],[824,64],[902,68],[971,104]],
    [[560,145],[510,183],[440,218],[510,247],[605,270],[685,235],[795,218],[905,192],[1000,161]]
  ];
  const line = points => points.map(([x,y],i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
  const vans = [[145,151],[937,111],[640,248]];
  const van = (x,y,color) => `<g transform="translate(${x} ${y})" filter="url(#van-shadow)"><path d="M2 5Q2 1 7 1H31Q35 1 39 8L43 11V20H1Z" fill="${color}" stroke="#273746" stroke-opacity=".35"/><path d="M28 3h5l5 8H27Z" fill="#d8ebf4"/><path d="M5 4h19v8H5Z" fill="#ffffff" opacity=".28"/><path d="M2 16h40v5H2Z" fill="#203346" opacity=".35"/><circle cx="10" cy="21" r="4.2" fill="#24323e"/><circle cx="34" cy="21" r="4.2" fill="#24323e"/><circle cx="10" cy="21" r="1.7" fill="#bfcbd2"/><circle cx="34" cy="21" r="1.7" fill="#bfcbd2"/></g>`;
  svg.innerHTML = `<defs><filter id="van-shadow" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity=".28"/></filter></defs>
    <rect width="1200" height="300" fill="#e9e8df"/>
    <g transform="rotate(-7 600 150)">${blocks}<g fill="none" stroke="#f6f5ee" stroke-width="1.6" opacity=".9">${streets}</g></g>
    <g fill="#c9e3bd" opacity=".9"><path d="M0 0h110l34 31-52 41L0 66Z"/><path d="M320 0h98l-9 33-59 15-39-20Z"/><path d="M1016 0h113l-22 59-73 5-35-34Z"/><path d="M1030 222l74-34 96 14v98h-149Z"/><path d="M0 242l84-24 72 37-25 45H0Z"/></g>
    <g fill="none" stroke-linecap="round"><path d="M1075 -30 Q1030 25 1070 84 T1094 179 T1049 330" stroke="#b4d9e8" stroke-width="28"/><path d="M1075 -30 Q1030 25 1070 84 T1094 179 T1049 330" stroke="#c7e5ee" stroke-width="20"/>
    ${roads.map(d => `<path d="${d}" stroke="#d9d8ce" stroke-width="10"/><path d="${d}" stroke="#fffdf5" stroke-width="7"/>`).join('')}
    <path d="M-20 188 Q245 159 468 137 T870 94 T1220 53" stroke="#e4c57c" stroke-width="9"/><path d="M-20 188 Q245 159 468 137 T870 94 T1220 53" stroke="#fff1b9" stroke-width="5"/></g>
    <g fill="#737c70" font-family="Arial,sans-serif" font-size="10" paint-order="stroke" stroke="#e9e8df" stroke-width="3" opacity=".85"><text x="225" y="94" transform="rotate(-6 225 94)">Riverside Avenue</text><text x="690" y="130" transform="rotate(-6 690 130)">Central Boulevard</text><text x="346" y="237">Market Street</text><text x="902" y="237" transform="rotate(-67 902 237)">East Parkway</text><text x="45" y="275">West Park</text><text x="770" y="288">South District</text></g>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">${routes.map(r => `<path d="${line(r)}" stroke="white" stroke-width="9"/>`).join('')}${routes.map((r,i) => `<path d="${line(r)}" stroke="${colors[i]}" stroke-width="5"/>`).join('')}</g>
    ${routes.map((r,i) => r.slice(i === 0 ? 0 : 1).map(([x,y]) => `<circle cx="${x}" cy="${y}" r="6.5" fill="white" stroke="${colors[i]}" stroke-width="3.5"/>`).join('')).join('')}
    ${vans.map(([x,y],i) => van(x,y,colors[i])).join('')}
    <g transform="translate(560 145)"><circle r="17" fill="#193047" stroke="white" stroke-width="4"/><path d="M-8 1 0-7 8 1v7H3V3h-6v5h-5Z" fill="white"/><rect x="-23" y="18" width="46" height="19" rx="5" fill="white" stroke="#d4dae0"/><text x="0" y="31" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="bold" fill="#26364b">Depot</text></g>`;
  let zoom = 1, cx = 600, cy = 150, drag = null;
  function update() {
    const w = 1200/zoom, h = 300/zoom;
    cx = Math.max(w/2,Math.min(1200-w/2,cx)); cy = Math.max(h/2,Math.min(300-h/2,cy));
    svg.setAttribute('viewBox',`${cx-w/2} ${cy-h/2} ${w} ${h}`);
    svg.classList.toggle('can-pan',zoom > 1);
    document.querySelector('#zoom-in').disabled = zoom >= 3;
    document.querySelector('#zoom-out').disabled = zoom <= 1;
  }
  document.querySelector('#zoom-in').addEventListener('click',() => { zoom = Math.min(3,zoom+.35); update(); });
  document.querySelector('#zoom-out').addEventListener('click',() => { zoom = Math.max(1,zoom-.35); update(); });
  document.querySelector('#recenter').addEventListener('click',() => { zoom = 1; cx = 600; cy = 150; update(); });
  svg.addEventListener('pointerdown',event => { if (zoom <= 1) return; drag = {x:event.clientX,y:event.clientY,cx,cy}; svg.setPointerCapture(event.pointerId); svg.classList.add('dragging'); });
  svg.addEventListener('pointermove',event => { if (!drag) return; const scale = svg.getScreenCTM().a; cx = drag.cx-(event.clientX-drag.x)/scale; cy = drag.cy-(event.clientY-drag.y)/scale; update(); });
  const stop = () => { drag = null; svg.classList.remove('dragging'); };
  svg.addEventListener('pointerup',stop); svg.addEventListener('pointercancel',stop); svg.addEventListener('lostpointercapture',stop);
  update();
})();
