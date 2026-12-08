(() => {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const finite = value => value !== null && value !== undefined && String(value).trim() !== '' && Number.isFinite(Number(value));
  const fmt = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
  const decimal = value => finite(value) ? fmt.format(Number(value)) : '—';
  const reading = (value, unit) => finite(value) ? decimal(value) + (unit && unit !== 'número' ? ' ' + unit : '') : 'Sin dato';
  const medianOf = (indicator, data) => {
    const values = data.municipalities.map(item => indicator.values?.[item.code]).filter(finite).map(Number).sort((a,b) => a-b);
    const mid = Math.floor(values.length/2);
    return { coverage: values.length, value: !values.length ? null : values.length%2 ? values[mid] : (values[mid-1]+values[mid])/2 };
  };

  function chart(indicator, codes, data, config = {}) {
    const names = new Map(data.municipalities.map(item => [String(item.code),item.name]));
    const all = [...new Set(codes.map(String))].map(code => ({
      label: names.get(code) || code,
      value: indicator.values?.[code],
      status: indicator.statuses?.[code],
      type: 'municipal'
    }));
    const valid = all.filter(point => finite(point.value));
    if (!valid.length) return '<p class="obs-dot-empty" role="status">No hay datos del indicador para los concejos seleccionados.</p>';
    const limit = config.limit || 12;
    const points = [...valid].sort((a,b) => Number(b.value)-Number(a.value) || a.label.localeCompare(b.label,'es')).slice(0,limit);
    const {value: median, coverage} = medianOf(indicator,data);
    if(finite(median)) points.push({ label:'Mediana municipal', value:median, type:'median' });
    // For totals, Asturias is a part/whole benchmark, not a comparable municipality.
    // The report preserves its separate share-of-total graphic.
    if(indicator.aggregation !== 'sum') {
      const region = finite(indicator.regionValue) ? indicator.regionValue : indicator.values?.['33000'];
      if(finite(region)) points.push({label:'Asturias',value:region,type:'regional'});
    }
    const numbers = points.map(item => Number(item.value));
    let min = Math.min(...numbers), max = Math.max(...numbers);
    if (min === max) { const delta = Math.max(Math.abs(min) * .1, 1); min -= delta; max += delta; }
    const x = value => (Number(value)-min)/(max-min)*100;
    const hidden = valid.length - Math.min(valid.length,limit);
    const missing = all.length-valid.length;
    return `<figure class="obs-dot-figure${config.report ? ' report-chart report-visual' : ''}"${config.report ? ` data-testid="report-chart" data-chart-kind="municipal-dots" data-series-count="1" data-point-count="${points.length}"` : ''}>
      <div class="obs-dot-chart">
        <div class="obs-dot-axis" aria-hidden="true"><span>Concejo / referencia</span><div><span>${esc(decimal(min))}</span><span>${esc(decimal(max))}</span></div><span>${esc(indicator.unit && indicator.unit !== 'número' ? indicator.unit : 'Valor')}</span></div>
        <ul class="obs-dot-rows" aria-label="Valores de la comparación">
        ${points.map(point=>`<li class="obs-dot-row" data-dot-type="${point.type}" data-dot-value="${esc(point.value)}"><span>${esc(point.label)}</span><i aria-hidden="true">${min<0&&max>0?`<span class="obs-dot-zero" style="--x:${x(0)}%"></span>`:''}<b style="--x:${x(point.value)}%"></b></i><strong>${esc(reading(point.value,indicator.unit))}</strong></li>`).join('')}
        </ul>
      </div>
      <figcaption class="obs-dot-note">Mediana de los ${coverage} de ${data.municipalities.length} concejos con datos.${hidden ? ` Se muestran los ${limit} valores más altos; el resto se conserva en la tabla.` : ''}${missing ? ` ${missing} ${missing===1?'concejo seleccionado sin dato':'concejos seleccionados sin dato'}; no se cuentan como cero.` : ''}</figcaption>
    </figure>`;
  }
  window.OBS_AREA_DOTS = {chart};
})();
