(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const panel = byId('access-reading-panel');
  if (!panel) return;

  const steps = [15,30,45];
  const int = new Intl.NumberFormat('es-ES', {minimumGroupingDigits:1});
  const fmt = new Intl.NumberFormat('es-ES', {minimumFractionDigits:1, maximumFractionDigits:1});
  const pct = (n,total) => total ? fmt.format(n / total * 100) + ' %' : 'Sin dato';
  const buttons = [...panel.querySelectorAll('button[data-threshold]')];
  let threshold = 30, last = null;

  function svgEl(name, attrs, value) {
    const node = document.createElementNS('http://www.w3.org/2000/svg',name);
    for(const [key,val] of Object.entries(attrs)) node.setAttribute(key,val);
    if(value != null) node.textContent = value;
    return node;
  }

  function paint() {
    if (!last) return;
    const {scope, service, summary, thresholds} = last;
    const [pop, routed, , counts] = summary;
    const samples = steps.map(min => counts[thresholds.indexOf(min)]);
    const valid = Number.isFinite(pop) && pop >= 0 && Number.isFinite(routed) && routed >= 0 && routed <= pop &&
      samples.every((count,i) => Number.isFinite(count) && count >= (samples[i - 1] ?? 0) && count <= routed);
    panel.hidden = !valid;
    if (!valid) return;

    const activeCount = samples[steps.indexOf(threshold)];
    const svg = byId('access-reading-plot');
    const x = i => [83,213,343][i];
    const y = share => 138 - share * 93;
    svg.replaceChildren(
      svgEl('title',{id:'access-reading-chart-title'},'Porcentaje acumulado de residentes con acceso'),
      svgEl('desc',{id:'access-reading-chart-description'},pop ? steps.map((step,i) => 'Hasta ' + step + ' minutos: ' +
        int.format(samples[i]) + ' de ' + int.format(pop) + ', ' + pct(samples[i],pop)).join('. ') + '.' :
        'No hay población de referencia en esta selección.'),
    );

    for (const share of [0,.5,1]) {
      svg.append(
        svgEl('line',{x1:52,y1:y(share),x2:372,y2:y(share),class:'access-grid'}),
        svgEl('text',{x:45,y:y(share)+4,'text-anchor':'end',class:'access-axis'},share * 100 + ' %'),
      );
    }
    if (pop) {
      const points=samples.map((count,i) => [x(i),y(count/pop)]);
      svg.append(svgEl('polyline',{points:points.map(p => p.join(',')).join(' '),class:'access-path'}));
      points.forEach(([px,py],i) => {
        svg.append(
          svgEl('circle',{cx:px,cy:py,r:steps[i]===threshold ? 7 : 5,
            class:'access-point' + (steps[i]===threshold ? ' is-selected':'')}),
          svgEl('text',{x:px,y:py-12,'text-anchor':'middle',class:'access-pct'},pct(samples[i],pop)),
        );
      });
    } else {
      svg.append(svgEl('text',{x:212,y:91,'text-anchor':'middle',class:'access-axis'},'Sin población de referencia'));
    }
    steps.forEach((step,i) => svg.append(svgEl('text',{x:x(i),y:164,'text-anchor':'middle',class:'access-axis'},step+' min')));

    byId('access-reading-scope').textContent = service + ' · ' + scope + ' · ' + int.format(pop) + ' residentes de referencia';
    byId('access-reading-within-label').textContent = 'Hasta ' + threshold + ' min (inclusive)';
    byId('access-reading-above-label').textContent = 'Con ruta, más de ' + threshold + ' min';
    const breakdown = [activeCount, routed - activeCount, pop - routed];
    [...byId('access-reading-breakdown').querySelectorAll('dd')].forEach((el,i) => {
      el.dataset.count=String(breakdown[i]);
      el.textContent = pop ? pct(breakdown[i],pop) + ' · ' + int.format(breakdown[i]) + ' pers.' : 'Sin dato';
    });
    [...byId('access-reading-stack').children].forEach((el,i) => {el.style.width=(pop ? breakdown[i] / pop * 100 : 0) + '%';});
  }

  for (const button of buttons) button.addEventListener('click', () => {
    threshold = Number(button.dataset.threshold);
    for (const btn of buttons) btn.setAttribute('aria-pressed',String(btn === button));
    paint();
  });
  byId('access-reading-source').addEventListener('click', () => byId('access-method-button').click());

  document.addEventListener('obs:access-reading', event => {
    last = event.detail.cost ? null : event.detail;
    if(last) paint();
    else panel.hidden=true;
  });
})();
