(() => {
  'use strict';
  const data = window.OBS_INFRA_EVOLUCION, map = window.OBS_MAP;
  if (!data || !map) return;
  const $ = (s, root = document) => root.querySelector(s);
  const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const num = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0, useGrouping: 'always' });
  const decimal = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const precise = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
  const difference = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });
  const ordered = Object.keys(data.names).filter(c => c !== '33000').sort((a,b) => data.names[a].localeCompare(data.names[b], 'es'));
  const opts = ['33000', ...ordered].map(c => `<option value="${c}">${esc(data.names[c])}</option>`).join('');
  const colors = ['#e7f2ef','#c6dfd8','#9bc9bd','#6aaea0','#408f83','#206d67','#0c4848'];
  const ftth = $('#infra-ftth-place');
  if (ftth) {
    ftth.innerHTML = opts;
    const history = () => {
      const c = ftth.value, groups = c === '33000' ? ['33000'] : [c, '33000'];
      $('#infra-ftth-values').innerHTML = groups.map(k => {
        const a = data.ftth['2024'][k], b = data.ftth['2025'][k];
        const diff = (Math.round((b-a)*10)/10) || 0;
        return `<div class="infra-ftth-group"><p><strong>${esc(data.names[k])}</strong> · ${difference.format(diff)} puntos porcentuales</p>
          ${[['2024',a],['2025',b]].map(([y,v]) => `<div class="infra-ftth-bar"><span>${y}</span><div aria-hidden="true"><i style="width:${v}%"></i></div><strong>${decimal.format(v)} %</strong></div>`).join('')}</div>`;
      }).join('');
    };
    ftth.addEventListener('change', history);
    history();
  }

  const nav = $('#infra-tabs'), parents = {motorizacion: $('#infra-motorizacion'), residuos: $('#infra-residuos')};
  if (!nav || !parents.motorizacion || !parents.residuos) return;
  const buttons = Array.from(nav.querySelectorAll('button[data-infra-extra]'));
  const nativeSections = ['#infra-data-panel','#infra-connectivity','#infra-methodology'];
  function switchTo(key, fromClick=false) {
    for (const [k,panel] of Object.entries(parents)) panel.classList.toggle('active', k === key);
    for (const button of buttons) {
      button.classList.toggle('active', button.dataset.infraExtra === key);
      if (button.dataset.infraExtra === key) button.setAttribute('aria-current','location');
      else button.removeAttribute('aria-current');
    }
    if (!Object.hasOwn(parents,key)) return;
    if (fromClick) history.replaceState(null, '', '#' + key);
    nav.querySelectorAll('button[data-block]').forEach(button => button.classList.remove('active'));
    nativeSections.forEach(s => $(s)?.classList.remove('active'));
    const filters = $('#infra-filter-municipalities')?.closest('.filters');
    if (filters) filters.hidden = true;
    window.OBS_REFRESH_SOURCE_LINKS?.();
  }
  nav.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button?.dataset.infraExtra) return;
    event.stopImmediatePropagation();
    switchTo(button.dataset.infraExtra, true);
  }, true);
  nav.addEventListener('click', event => {
    if (event.target.closest('button[data-block]')) switchTo('');
  });
  const onHash = () => switchTo(location.hash.slice(1));
  window.addEventListener('hashchange', onHash);
  onHash();

  function rangeLegend(bounds, unit, palette) {
    return `<div class="legend-title">${unit}</div>${palette.map((color,i)=> {
      const label = i === 0 ? `&lt; ${num.format(bounds[0])}`
        : i === palette.length-1 ? `≥ ${num.format(bounds[i-1])}`
        : `${num.format(bounds[i-1])}–&lt;${num.format(bounds[i])}`;
      return `<div class="legend-row"><i class="legend-swatch" style="background:${color}"></i><span>${label}</span></div>`;
    }).join('')}`;
  }
  function populate(key, panel) {
    const waste = key === 'residuos', place = $('.infra-evol-place', panel), year = $('.infra-evol-year', panel);
    const wrap = $('.infra-evol-map', panel), table = $('table', panel);
    const label = waste ? 'recogida separada' : 'turismos registrados';
    const bounds = waste ? [5,10,15,20,25,30] : [300,400,500,600,700,800];
    const fm = waste ? precise : decimal, unit = waste ? '% del total' : 'Turismos/1.000 hab.';
    place.innerHTML = opts;
    $('.infra-evol-legend',panel).innerHTML = rangeLegend(bounds,unit,colors);
    // Selector textual como alternativa accesible al mapa. El mapa es complementario.
    const color = r => colors[bounds.filter(v => r[2] >= v).length];
    function paint() {
      const rows = waste ? data.residuos[year.value] : data.dgt, selected = place.value;
      const title = c => `${data.names[c]}: ${fm.format(rows[c][2])}${waste ? ' %' : ' por 1.000 habitantes'}`;
      const describe = c => {
        const [n,d,v] = rows[c];
        return waste
          ? `${esc(data.names[c])}: <strong>${precise.format(v)} %</strong> · ${precise.format(n)} t separadas de ${precise.format(d)} t gestionadas`
          : `${esc(data.names[c])}: <strong>${decimal.format(v)} por 1.000 habitantes</strong> · ${num.format(n)} turismos y ${num.format(d)} residentes`;
      };
      $('.infra-evol-summary',panel).innerHTML = selected === '33000' ? describe('33000') + '.' : describe(selected)+'.<br>'+describe('33000')+'.';
      wrap.innerHTML = `<svg viewBox="${esc(map.viewBox)}" role="img" aria-label="Mapa por concejo de ${label}">${map.paths.map(p=>`<path data-extra-code="${esc(p.code)}" class="${selected===p.code?'chosen':''}" d="${esc(p.d)}" transform="${esc(p.transform)}" fill="${color(rows[p.code])}"><title>${esc(title(p.code))}</title></path>`).join('')}</svg>`;
      const ranked = ordered.slice().sort((a,b) => rows[b][2]-rows[a][2] || data.names[a].localeCompare(data.names[b],'es'));
      table.innerHTML = '<thead><tr><th scope="col">Concejo</th><th scope="col">'+(waste?'%':'Por 1.000 hab.')+'</th><th scope="col">'+(waste?'Separadas (t)':'Turismos')+'</th><th scope="col">'+(waste?'Total (t)':'Residentes')+'</th></tr></thead><tbody>'
        + [...ranked,'33000'].map(c => {
          const [n,d,v] = rows[c], f = waste ? precise : num;
          return `<tr data-extra-code="${c}" class="${c===selected?'selected-row ':''}${c==='33000'?'total-row':''}"><td>${esc(data.names[c])}</td><td>${fm.format(v)}${waste?' %':''}</td><td>${f.format(n)}</td><td>${f.format(d)}</td></tr>`;
        }).join('')+'</tbody>';
    }
    function selectFrom(event) {
      const cell = event.target.closest('[data-extra-code]');
      if (!cell) return;
      place.value = cell.dataset.extraCode;
      paint();
    }
    wrap.addEventListener('click',selectFrom);
    table.addEventListener('click',selectFrom);
    place.addEventListener('change',paint);
    year?.addEventListener('change',paint);
    paint();
  }
  Object.entries(parents).forEach(([key, panel]) => populate(key,panel));
})();
