/* Mapas, filtros y series de las áreas de Pesca y Mercado inmobiliario. */
(() => {
  'use strict';
  const area = window.OBS_AREA_SERIES;
  if (!area) return;
  const $ = id => document.getElementById('series-' + id);
  const esc = text => String(text ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const normalized = text => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const format = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
  const rounded = number => format.format(number);
  const region = '33000';
  const allCodes = Object.keys(area.names).sort((a, b) => area.names[a].localeCompare(area.names[b], 'es'));
  const allGroups = Object.keys(area.groups);
  const geometry = area.map || window.OBS_MAP;
  const palette = ['#dbece8', '#abd4ca', '#6bb5a7', '#388f82', '#246b62', '#154e46'];
  const colors = ['#146c61', '#486692', '#a45334', '#7b5192', '#966e22', '#b23e5e'];
  const params = new URLSearchParams(location.search);
  const [initialGroup, initialMetric] = location.hash.slice(1).split('/');
  const state = {
    group: allGroups.includes(initialGroup) ? initialGroup : allGroups[0],
    id: initialMetric, frequency: params.get('frecuencia'), period: params.get('periodo'),
    category: params.get('categoria'), site: params.get('puerto') || '',
    selected: params.has('c') ? new Set(params.get('c').split(',').filter(code => allCodes.includes(code))) : null
  };
  let context;

  const value = input => Array.isArray(input) ? input[0] : input;
  const finite = input => Number.isFinite(value(input));
  const shown = (input, unit = context.metric.unit) => finite(input) ? rounded(value(input)) + ' ' + unit : 'Sin dato';
  const empty = text => `<div class="empty-state">${esc(text)}</div>`;
  const periodLabel = period => {
    if (!period) return '';
    if (/^\d{4}-\d{2}$/.test(period)) {
      return new Intl.DateTimeFormat('es-ES', { month: 'short', year: 'numeric', timeZone: 'UTC' })
        .format(new Date(period + '-01T00:00:00Z'));
    }
    return period.replace(/(\d{4})-(T[1-4])/, '$2 $1');
  };
  const displayPeriod = period => periodLabel(period) + (context.metric.provisional.includes(period) ? ' · provisional' : '');
  const activeRows = period => context.months[period]?.[state.category] || {};

  function options(element, pairs, selected) {
    element.innerHTML = pairs.map(([key, label]) => `<option value="${esc(key)}">${esc(label)}</option>`).join('');
    element.value = selected;
  }

  function buildContext() {
    const metrics = area.metrics.filter(metric => metric.group === state.group);
    const metric = metrics.find(item => item.id === state.id) || metrics[0];
    state.id = metric.id;
    const frequencies = Object.keys(metric.data);
    if (!frequencies.includes(state.frequency)) state.frequency = frequencies[0];
    const months = metric.data[state.frequency];
    const categories = Object.entries(metric.categories)
      .filter(([category]) => Object.values(months).some(groups => Object.values(groups[category] || {}).some(finite)));
    if (!categories.some(([category]) => category === state.category)) state.category = categories[0][0];
    const periods = Object.keys(months).filter(period => Object.values(months[period][state.category] || {}).some(finite));
    if (!periods.includes(state.period)) state.period = periods.at(-1);
    const allEligible = new Set(periods.flatMap(period => Object.keys(months[period][state.category] || {})));
    const sites = Object.keys(metric.sites).filter(site => {
      const byPeriod = metric.sites[site][state.frequency] || {};
      return periods.some(period => Object.values(byPeriod[period]?.[state.category] || {}).some(finite));
    });
    if (!sites.includes(state.site)) state.site = '';
    const eligible = allCodes.filter(code => allEligible.has(code) && (!state.site || code === area.points[state.site].code));
    const selected = eligible.filter(code => !state.selected || state.selected.has(code));
    context = { metric, metrics, frequencies, months, categories, periods, sites, eligible, selected };
  }

  function read(period, code) {
    if (!state.site || code === region) return activeRows(period)[code];
    return context.metric.sites[state.site][state.frequency]?.[period]?.[state.category]?.[code];
  }

  function selection(period) {
    const { metric, selected, eligible } = context;
    if (!selected.length) return null;
    if (selected.length === 1) return value(read(period, selected[0]));
    if (metric.mode === 'distinct') return null;
    if (wholeRegion() && finite(read(period, region))) {
      return value(read(period, region));
    }
    const records = selected.map(code => read(period, code));
    if (!records.every(finite)) return null;
    if (metric.mode === 'sum') return records.reduce((sum, record) => sum + record, 0);
    const denominator = records.reduce((sum, record) => sum + record[1], 0);
    return denominator > 0 ? records.reduce((sum, [measure, weight]) => sum + measure * weight, 0) / denominator : null;
  }

  function wholeRegion() {
    const { metric, selected, eligible } = context;
    return !state.site && selected.length === eligible.length &&
      (eligible.length === allCodes.length || area.id === 'pesca' && metric.group !== 'empleo');
  }

  function status(code, input) {
    if (finite(input)) return 'Observado';
    if (!context.eligible.includes(code) && code !== region &&
        (context.sites.length || context.metric.group === 'especies')) return 'No aplicable';
    return 'Sin dato';
  }

  function writeURL() {
    const url = new URL(location.href);
    const filters = { frecuencia: state.frequency, periodo: state.period, categoria: state.category, puerto: state.site };
    for (const [key, val] of Object.entries(filters)) {
      if (val) url.searchParams.set(key, val);
      else url.searchParams.delete(key);
    }
    if (state.selected) url.searchParams.set('c', [...state.selected].join(','));
    else url.searchParams.delete('c');
    url.hash = state.group + '/' + state.id;
    history.replaceState(null, '', url.href);
  }

  function renderControls() {
    const { metric, metrics, categories, periods, frequencies, eligible, selected, sites } = context;
    $('heading').textContent = area.groups[state.group];
    $('tabs').innerHTML = allGroups.map(group => `<button type="button" class="${group === state.group ? 'active' : ''}" aria-pressed="${group === state.group}" data-group="${esc(group)}">${esc(area.groups[group])}</button>`).join('');
    options($('indicator'), metrics.map(item => [item.id, item.label]), state.id);
    options($('frequency'), frequencies.map(key => [key, area.frequencies[key]]), state.frequency);
    options($('period'), [...periods].reverse().map(key => [key, displayPeriod(key)]), state.period);
    options($('category'), categories, state.category);
    options($('site'), [['', 'Todas las localizaciones'], ...sites.map(key => [key, area.points[key].name]).sort((a, b) => a[1].localeCompare(b[1], 'es'))], state.site);
    $('category-label').textContent = metric.categoryLabel;
    $('site-label').textContent = state.group === 'lonjas' ? 'Lonja' : 'Puerto base';
    $('frequency-wrap').hidden = frequencies.length < 2;
    $('period-wrap').hidden = periods.length < 2;
    $('category-wrap').hidden = categories.length < 2;
    $('site-wrap').hidden = !sites.length;
    $('territory-summary').textContent = selected.length === eligible.length ? 'Todos' : `${selected.length} de ${eligible.length}`;
    const list = $('options');
    const focused = document.activeElement?.value;
    const focusInside = list.contains(document.activeElement);
    const search = normalized($('search').value);
    list.innerHTML = eligible.map(code => `<label ${normalized(area.names[code]).includes(search) ? '' : 'hidden'}><input type="checkbox" value="${code}" ${selected.includes(code) ? 'checked' : ''}> ${esc(area.names[code])}</label>`).join('');
    if (focusInside) list.querySelector(`input[value="${focused}"]`)?.focus({ preventScroll: true });
  }

  function mapPick(event, code, site) {
    if (site) {
      const previous = state.site;
      state.site = previous === site ? '' : site;
      state.selected = state.site ? new Set([code]) : null;
    } else {
      const multiple = event.ctrlKey || event.metaKey || event.shiftKey;
      const selection = multiple && state.selected ? new Set(state.selected) : new Set();
      if (multiple && selection.has(code)) selection.delete(code);
      else selection.add(code);
      state.selected = selection;
      state.site = '';
    }
    render();
  }

  function renderMap() {
    const { eligible, selected, metric, sites } = context;
    const allSelected = eligible.length === selected.length;
    const values = eligible.map(code => value(read(state.period, code))).filter(Number.isFinite);
    const scale = window.OBS_MAP_BREAKS.equalScale(values, palette, { externalZero: true, maxBands: 7 });
    const map = $('map');
    const label = `${metric.label} · ${displayPeriod(state.period)}`;
    $('map-title').textContent = metric.label;
    $('map-period').textContent = displayPeriod(state.period);
    const paths = geometry.paths.map(path => {
      const input = read(state.period, path.code);
      const applies = eligible.includes(path.code);
      const description = `${area.names[path.code]} · ${finite(input) ? shown(input) : status(path.code, input)}`;
      const fill = !applies ? '#ebeeeb' : value(input) === 0 ? '#fbf3d9' : scale.color(value(input));
      const picked = applies && selected.includes(path.code) && !allSelected;
      const attrs = applies ? `data-council="${path.code}" tabindex="0" role="button" aria-pressed="${picked}"` : '';
      return `<path data-code="${path.code}" ${attrs} class="${picked ? 'selected' : ''}" d="${path.d}" transform="${path.transform || ''}" fill="${fill}" aria-label="${esc(description)}" data-tooltip="${esc(description)}"><title>${esc(description)}</title></path>`;
    });
    const points = sites.map(site => {
      const point = area.points[site];
      const input = metric.sites[site][state.frequency]?.[state.period]?.[state.category]?.[point.code];
      const description = `${point.name} · ${shown(input)}`;
      return `<circle cx="${point.point[0]}" cy="${point.point[1]}" r="5" tabindex="0" role="button" aria-pressed="${site === state.site}" class="series-site" data-site="${site}" aria-label="${esc(description)}"><title>${esc(description)}</title></circle>`;
    });
    map.innerHTML = `<svg viewBox="${geometry.viewBox}" aria-label="${esc(label)}" role="group">${paths.join('')}${points.join('')}</svg>`;
    const result = scale.bands.map(band => [band.color, band.label]);
    if (values.includes(0)) result.unshift(['#fbf3d9', '0']);
    if (values.length < eligible.length) result.push(['#d9dedc', 'Sin dato']);
    if (eligible.length < allCodes.length) result.push(['#ebeeeb', 'Fuera del ámbito o sin cobertura']);
    if (sites.length) result.push(['#173e62', state.group === 'lonjas' ? 'Lonja' : 'Puerto base']);
    $('legend').innerHTML = result.map(([color, label]) => `<span><i style="background:${color}"></i>${esc(label)}</span>`).join('');
  }

  function mapAction(event) {
    const button = event.target.closest('[data-site],[data-council]');
    if (!button) return;
    if (event.type === 'keydown') {
      if (!['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
    }
    const site = button.dataset.site;
    mapPick(event, site ? area.points[site].code : button.dataset.council, site);
    if (event.type === 'keydown') {
      const attribute = site ? 'data-site' : 'data-council';
      $('map').querySelector(`[${attribute}="${site || button.dataset.council}"]`)?.focus();
    }
  }

  function renderTable() {
    const { selected, eligible, metric } = context;
    const data = selected.map(code => [code, read(state.period, code)]);
    const showing = data.filter(([, record]) => finite(record)).length;
    const sample = metric.mode === 'distinct' && data.some(([, record]) => Array.isArray(record));
    const top = Math.max(0, ...data.map(([, record]) => finite(record) ? value(record) : 0));
    const reference = read(state.period, region);
    const label = code => code === region ? 'Asturias' : area.names[code];
    const row = (code, record) => `<tr class="${code === region ? 'total-row' : ''}">
      <th scope="row">${esc(label(code))}</th>
      <td data-value="${finite(record) ? value(record) : ''}">${finite(record) ? rounded(value(record)) : '—'}
      ${code !== region && finite(record) && top > 0 ? `<span class="series-rank" aria-hidden="true" style="--weight:${100 * value(record) / top}%"></span>` : ''}</td>
      ${sample ? `<td>${Array.isArray(record) && Number.isFinite(record[1]) ? rounded(record[1]) : '—'}</td>` : ''}
      <td>${status(code, record)}</td></tr>`;
    $('table-title').textContent = state.site ? area.points[state.site].name : 'Detalle municipal';
    $('table-unit').textContent = metric.unit;
    $('table-note').textContent = selected.length ?
      `${showing} de ${selected.length} concejos seleccionados con valor · ${displayPeriod(state.period)}` :
      `La selección no incluye concejos con cobertura. ${eligible.length} disponibles.`;
    $('table').innerHTML = `<thead><tr><th scope="col">Concejo</th><th scope="col">Valor</th>
      ${sample ? '<th scope="col">Observaciones</th>' : ''}<th scope="col">Estado</th></tr></thead>
      <tbody>${data.map(([code, record]) => row(code, record)).join('')}${row(region, reference)}</tbody>`;
    const selectedValue = selection(state.period);
    const caption = state.site ? area.points[state.site].name : selected.length === 1 ? area.names[selected[0]] : 'Selección';
    const summary = metric.mode === 'distinct' && selected.length > 1 ? `${showing} concejos con valor` : shown(selectedValue);
    const kpi = (title, text, period = displayPeriod(state.period)) => `<article class="primary-kpi"><span>${esc(title)}</span><strong>${esc(text)}</strong><small>${esc(period)}</small></article>`;
    const fiscalCoverage = metric.id === 'precio-nuevos-alquileres'
      ? Object.values(activeRows(state.period)).filter(finite).length - Number(finite(reference))
      : null;
    const regionPeriod = fiscalCoverage === null
      ? displayPeriod(state.period)
      : fiscalCoverage + ' de ' + allCodes.length + ' concejos con datos · ' + displayPeriod(state.period);
    const regionOnly = wholeRegion() && metric.mode !== 'distinct' && finite(reference);
    $('kpis').innerHTML = (regionOnly ? '' : kpi(caption, summary)) + kpi('Asturias', shown(reference), regionPeriod);
  }

  function comparison() {
    const { selected, eligible, metric } = context;
    const reference = value(read(state.period, region));
    const combined = selection(state.period);
    $('comparison-period').textContent = displayPeriod(state.period);
    if (!selected.length) return empty('Selecciona al menos un concejo.');
    if (metric.mode === 'sum' && wholeRegion()) {
      return empty('La selección abarca todos los concejos del indicador.');
    }
    if (metric.mode === 'sum' && Number.isFinite(combined) && reference > 0 && combined >= 0 && combined <= reference) {
      const share = combined / reference * 100;
      return `<div class="series-donut-layout"><div aria-label="${esc(rounded(share))}% sobre Asturias" class="series-donut" style="--share:${share}%"><strong>${rounded(share)} %</strong></div>
        <dl><dt>Selección</dt><dd>${shown(combined)}</dd><dt>Resto de Asturias</dt><dd>${shown(reference - combined)}</dd></dl></div>`;
    }
    const compare = metric.mode === 'distinct'
      ? selected.map(code => [area.names[code], value(read(state.period, code))]).filter(([, val]) => Number.isFinite(val))
      : [['Selección', combined]].filter(([, val]) => Number.isFinite(val));
    const first = compare.length > 8 ? compare.sort((a, b) => b[1] - a[1]).slice(0, 8) : compare;
    const rows = [...first, ...(Number.isFinite(reference) ? [['Asturias', reference]] : [])];
    if (!rows.length) return empty('Sin valores comparables para este periodo.');
    const max = Math.max(1, ...rows.map(([, val]) => val));
    return `<div class="series-compare">${rows.map(([label, val]) =>
      `<div><span>${esc(label)}</span><i style="--weight:${100 * val / max}%"></i><strong>${esc(shown(val))}</strong></div>`).join('')}
      ${compare.length > first.length ? '<small>Se muestran los ocho valores más altos. El detalle incluye toda la selección.</small>' : ''}</div>`;
  }

  function trend() {
    const { selected, eligible, periods, metric } = context;
    const regional = { label: 'Asturias', color: '#66726e', values: periods.map(p => value(read(p, region))) };
    const separate = metric.mode === 'distinct';
    let selectedLines = [];
    if (selected.length && !separate && !wholeRegion()) {
      selectedLines = [{ label: 'Selección', color: colors[0], values: periods.map(selection) }];
    }
    if (separate && selected.length <= 6) {
      selectedLines = selected.map((code, index) => ({
        label: area.names[code], color: colors[index], values: periods.map(p => value(read(p, code)))
      }));
    }
    const lines = [...selectedLines, regional].filter(line => line.values.some(Number.isFinite));
    const values = lines.flatMap(line => line.values.filter(Number.isFinite));
    if (!values.length) return empty('Sin serie disponible para esta selección.');
    const high = Math.max(...values);
    const low = Math.min(...values);
    const span = (high - low) || Math.max(high / 10, 1);
    const bottom = Math.max(0, low - span * .12);
    const top = high + span * .12;
    const x = index => 72 + 562 * index / Math.max(1, periods.length - 1);
    const y = val => 198 - 170 * (val - bottom) / (top - bottom);
    const grid = Array.from({ length: 5 }, (_, i) => {
      const value = bottom + i * (top - bottom) / 4;
      return `<line x1="72" x2="634" y1="${y(value)}" y2="${y(value)}"/><text x="64" y="${y(value) + 4}" text-anchor="end">${rounded(value)}</text>`;
    }).join('');
    const ticks = [...new Set(Array.from({ length: Math.min(5, periods.length) }, (_, i) =>
      Math.round(i * (periods.length - 1) / Math.max(1, Math.min(5, periods.length) - 1))))];
    const traces = lines.map(line => {
      let draw = false;
      const path = line.values.map((val, i) => {
        if (!Number.isFinite(val)) { draw = false; return ''; }
        const command = draw ? 'L' : 'M';
        draw = true;
        return command + x(i) + ',' + y(val);
      }).join('');
      return `<path d="${path}" fill="none" stroke="${line.color}" stroke-width="2.6" vector-effect="non-scaling-stroke"/>
        ${line.values.map((val, i) => Number.isFinite(val)
          ? `<circle cx="${x(i)}" cy="${y(val)}" r="3" fill="${line.color}"><title>${esc(`${line.label} · ${displayPeriod(periods[i])} · ${shown(val)}`)}</title></circle>` : '').join('')}`;
    }).join('');
    return `<svg class="series-line" viewBox="0 0 655 232" role="img" aria-label="${esc('Evolución de ' + metric.label)}">
      ${grid}${ticks.map(i => `<text x="${x(i)}" y="222" text-anchor="middle">${esc(periodLabel(periods[i]))}</text>`).join('')}${traces}</svg>
      <div class="series-line-legend">${lines.map(line => `<span><i style="background:${line.color}"></i>${esc(line.label)}</span>`).join('')}</div>
      ${separate && selected.length > 6 ? '<p class="series-table-note">Selecciona hasta seis concejos para ver sus líneas junto a Asturias.</p>' : ''}`;
  }

  function renderSources() {
    const { metric, sites } = context;
    const links = metric.sources.map(source => `<a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.name)} ↗</a>`);
    const notes = metric.provisional.length ? '<p>La fuente identifica los periodos provisionales.</p>' : '';
    const cartography = sites.length ? '<p>Los puntos identifican la ubicación portuaria de referencia.</p>' : '';
    $('method-summary').innerHTML = `<p>${esc(metric.description)}</p>${notes}${cartography}<p class="source-links">${links.join(' · ')}</p>`;
    $('method-summary').closest('main').querySelectorAll('.map-card,.table-card,.chart-card').forEach(card => {
      let footer = card.querySelector('.obs-source-links[data-obs-manual-source]');
      if (!footer) {
        footer = document.createElement('div');
        footer.className = 'obs-source-links';
        footer.dataset.obsManualSource = 'true';
        card.append(footer);
      }
      const mapSource = sites.length && card.classList.contains('map-card') ?
        ' · <a href="https://sig.asturias.es/servicios/rest/services/Medio_Marino/MapServer/11" target="_blank" rel="noopener noreferrer">Cartografía de puertos ↗</a>' : '';
      footer.innerHTML = links.join(' · ') + mapSource;
    });
  }

  function render() {
    buildContext();
    renderControls();
    renderMap();
    renderTable();
    $('comparison-card').hidden = wholeRegion() && context.metric.mode !== 'distinct';
    $('comparison').innerHTML = $('comparison-card').hidden ? '' : comparison();
    $('trend-card').hidden = context.periods.length < 2;
    $('trend-card').parentElement.classList.toggle('single', $('comparison-card').hidden || $('trend-card').hidden);
    $('trend-period').textContent = context.metric.unit;
    $('trend').innerHTML = context.periods.length > 1 ? trend() : '';
    renderSources();
    window.OBS_CHART_TOOLTIP?.decorate(document);
    writeURL();
  }

  function download() {
    const { metric, selected, periods } = context;
    const cell = input => '"' + String(input ?? '').replaceAll('"', '""') + '"';
    const rows = [['codigo_ine', 'territorio', 'ubicacion', 'periodo', 'provisional', 'desglose',
      'indicador', 'valor', 'unidad', 'estado', 'fuente']];
    for (const period of periods) {
      for (const code of [...selected, region]) {
        const input = read(period, code);
        rows.push([code, code === region ? 'Asturias' : area.names[code], code !== region && state.site ? area.points[state.site].name : '',
          period, metric.provisional.includes(period) ? 'Sí' : 'No', metric.categories[state.category], metric.label,
          finite(input) ? value(input) : '', metric.unit, status(code, input), metric.sources.map(item => item.url).join(' | ')]);
      }
    }
    const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map(row => row.map(cell).join(';')).join('\r\n')],
      { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = area.id + '_' + metric.id + '_' + state.frequency + '.csv';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  $('tabs').addEventListener('click', event => {
    const button = event.target.closest('[data-group]');
    if (!button) return;
    Object.assign(state, { group: button.dataset.group, id: null, frequency: null, category: null, site: '', period: null });
    render();
    $('tabs').querySelector(`[data-group="${state.group}"]`)?.focus();
  });
  for (const key of ['indicator', 'frequency', 'category', 'period', 'site']) {
    $(key).addEventListener('change', event => {
      if (key === 'indicator') Object.assign(state, { id: event.target.value, site: '' });
      else state[key] = event.target.value;
      if (key === 'site') state.selected = state.site ? new Set([area.points[state.site].code]) : null;
      render();
    });
  }
  $('options').addEventListener('change', event => {
    if (event.target.type !== 'checkbox') return;
    state.selected = new Set(context.selected);
    if (event.target.checked) state.selected.add(event.target.value);
    else state.selected.delete(event.target.value);
    render();
  });
  $('territories').addEventListener('click', event => {
    const choice = event.target.closest('[data-scope]')?.dataset.scope;
    if (!choice) return;
    if (choice === 'done') { $('territories').open = false; return; }
    state.selected = choice === 'all' ? null : new Set();
    render();
  });
  $('search').addEventListener('input', event => {
    const search = normalized(event.target.value);
    $('options').querySelectorAll('label').forEach(label => {
      label.hidden = !normalized(label.textContent).includes(search);
    });
  });
  $('map').addEventListener('click', mapAction);
  $('map').addEventListener('keydown', mapAction);
  $('export').addEventListener('click', download);
  $('reset').addEventListener('click', () => {
    Object.assign(state, { selected: null, frequency: null, period: null, category: null, site: '' });
    $('search').value = '';
    render();
  });
  window.addEventListener('hashchange', () => {
    const [group, id] = location.hash.slice(1).split('/');
    if (!allGroups.includes(group)) return;
    Object.assign(state, { group, id, frequency: null, category: null, site: '', period: null });
    render();
  });
  render();
})();
