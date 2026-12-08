(() => {
  'use strict';

  const DATA = window.OBS_PROFILE;
  const ADDITIVE_FALLBACK = new Set([
    'entities', 'parishes', 'surface', 'population',
    'labor_affiliations', 'labor_contracts', 'labor_employment', 'labor_unemployment',
    'economy_bank_offices',
    'primary_pac_beneficiaries', 'primary_livestock_heads', 'primary_livestock_farms', 'primary_milk_producers',
    'industry_prtr_facilities',
    'tourism_accommodation', 'tourism_employment', 'tourism_restaurants', 'tourism_beds',
    'education_students', 'education_current_centres', 'education_centres', 'education_units',
    'health_primary', 'health_urgent', 'health_pharmacies', 'health_network'
  ]);
  const SOURCE_FALLBACKS = {
    ine: { label: 'Datos INE ↗', url: 'https://www.ine.es/dyngs/INEbase/operacion.htm?c=Estadistica_C&cid=1254736177010&menu=resultados&idp=1254735572981' },
    sadeiUnits: { label: 'Datos SADEI ↗', url: 'https://www.sadei.es/sadei/pxweb/es/01/02__12/021208.px/' },
    sitpaMunicipalities: { label: 'Datos Principado de Asturias ↗', url: 'https://sig.asturias.es/servicios/rest/services/UnidadesAdministrativas/MapServer/2' },
    sitpaUrban: { label: 'Datos Principado de Asturias ↗', url: 'https://sig.asturias.es/servicios/rest/services/CubiertaTerrestre/MapServer/4' },
    sitpaProtected: { label: 'Fuente general: Principado de Asturias ↗', url: 'https://sig.asturias.es/servicios/rest/services/EspaciosProtegidos/MapServer' },
    cnig: { label: 'Datos IGN / CNIG ↗', url: 'https://centrodedescargas.cnig.es/CentroDescargas/mdt25-segunda-cobertura' },
    eiel: { label: 'Datos EIEL ↗', url: 'https://mptmd.gob.es/portal/politica-territorial/local/coop_econom_local_estado_fondos_europeos/eiel.html' },
    seteleco: { label: 'Datos SETELECO ↗', url: 'https://digital.gob.es/telecomunicaciones-infraestructuras-digitales/areas-interes/banda-ancha/informacion-cobertura/mapas-cobertura-agregada' }
  };
  const COLORS = ['#0b5a38', '#2c7c63', '#74a98f', '#d6a84b', '#a25c47', '#586d8e', '#8d6e9f', '#628a9a', '#9a824e', '#567b55', '#b16f7e', '#6883a4'];
  const NUMBER_0 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });
  const NUMBER_2 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
  const DATE = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  const state = { mode: 'single', municipalities: [], indicators: [] };
  let lastRows = [];

  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const finite = value => value !== null && value !== '' && value !== undefined && Number.isFinite(Number(value));
  const municipalName = code => municipalityByCode.get(String(code))?.name || String(code);
  const municipalityByCode = new Map((DATA?.municipalities || []).map(item => [String(item.code), item]));
  const indicatorById = new Map((DATA?.indicators || []).map(item => [String(item.id), item]));
  const areas = DATA?.meta?.areas || [...new Set((DATA?.indicators || []).map(item => item.area))];

  function isAdditive(indicator) {
    return indicator?.aggregation === 'sum' || (!indicator?.aggregation && ADDITIVE_FALLBACK.has(indicator?.id));
  }

  function allowedInMode(indicator, mode = state.mode) {
    if (mode === 'single') return !Array.isArray(indicator?.allowedScopes) || indicator.allowedScopes.includes('single');
    if (Array.isArray(indicator?.allowedScopes)) return indicator.allowedScopes.includes('multi');
    return isAdditive(indicator);
  }

  function valueStatus(indicator, code) {
    const explicit = indicator?.statuses?.[code];
    if (explicit) return String(explicit);
    return finite(indicator?.values?.[code]) ? 'disponible' : 'sin dato';
  }

  function formatNumber(value) {
    if (!finite(value)) return '—';
    const number = Number(value);
    return Number.isInteger(number) || Math.abs(number) >= 1000 ? NUMBER_0.format(number) : NUMBER_2.format(number);
  }

  function formatValue(value, unit) {
    if (!finite(value)) return '—';
    const text = formatNumber(value);
    if (!unit || ['número', 'personas'].includes(String(unit).toLocaleLowerCase('es'))) return text;
    if (unit === '%') return `${text} %`;
    return `${text} ${unit}`;
  }

  function sourcesFor(indicator) {
    if (indicator?.sourceLinks?.length) return indicator.sourceLinks;
    if (indicator?.sourceUrl) return [{ label: indicator.sourceLabel || `Datos ${indicator.source || 'fuente oficial'} ↗`, url: indicator.sourceUrl }];
    if (['population', 'change5', 'change10', 'change20', 'old', 'ageing', 'foreign'].includes(indicator?.id)) return [SOURCE_FALLBACKS.ine];
    if (indicator?.id === 'density') return [SOURCE_FALLBACKS.ine, SOURCE_FALLBACKS.sitpaMunicipalities];
    if (indicator?.id === 'surface') return [SOURCE_FALLBACKS.sitpaMunicipalities];
    if (['parishes', 'entities'].includes(indicator?.id)) return [SOURCE_FALLBACKS.sadeiUnits];
    if (['altitude', 'slope'].includes(indicator?.id)) return [SOURCE_FALLBACKS.cnig];
    if (indicator?.id === 'urban') return [SOURCE_FALLBACKS.sitpaUrban];
    if (indicator?.id === 'protected') return [SOURCE_FALLBACKS.sitpaProtected];
    if (['water', 'sewer', 'accessible'].includes(indicator?.id)) return [SOURCE_FALLBACKS.eiel];
    if (['ftth', 'broadband100', 'fiveg'].includes(indicator?.id)) return [SOURCE_FALLBACKS.seteleco];
    return [];
  }

  function regionValue(indicator) {
    if (finite(indicator?.regionValue)) return Number(indicator.regionValue);
    if (finite(indicator?.values?.['33000'])) return Number(indicator.values['33000']);
    if (!isAdditive(indicator)) return null;
    const values = DATA.municipalities.map(item => indicator?.values?.[item.code]);
    return values.every(finite) ? values.reduce((sum, value) => sum + Number(value), 0) : null;
  }

  function aggregate(indicator, codes = state.municipalities) {
    const values = codes.map(code => indicator?.values?.[code]);
    const missing = codes.filter((code, index) => !finite(values[index]));
    return {
      complete: missing.length === 0 && codes.length > 0,
      value: missing.length === 0 && codes.length > 0 ? values.reduce((sum, value) => sum + Number(value), 0) : null,
      missing
    };
  }

  function readUrl() {
    if (!DATA) return;
    let params;
    try { params = new URLSearchParams(location.search); } catch (_) { params = new URLSearchParams(); }
    state.mode = params.get('mode') === 'multi' ? 'multi' : 'single';
    const requestedMunicipalities = (params.get('c') || '').split(',').filter(code => municipalityByCode.has(code));
    state.municipalities = [...new Set(requestedMunicipalities)];
    if (state.mode === 'single' && state.municipalities.length > 1) state.municipalities = state.municipalities.slice(0, 1);
    const requestedIndicators = (params.get('i') || '').split(',').map(value => {
      try { return decodeURIComponent(value); } catch (_) { return value; }
    }).filter(id => indicatorById.has(id));
    state.indicators = [...new Set(requestedIndicators)].filter(id => allowedInMode(indicatorById.get(id)));
  }

  function updateUrl() {
    try {
      const params = new URLSearchParams(location.search);
      params.set('mode', state.mode);
      if (state.municipalities.length) params.set('c', state.municipalities.join(',')); else params.delete('c');
      if (state.indicators.length) params.set('i', state.indicators.join(',')); else params.delete('i');
      history.replaceState(null, '', `${location.pathname}?${params.toString()}${location.hash}`);
    } catch (_) { /* El estado sigue funcionando aunque el navegador no permita modificar file://. */ }
  }

  function setMode(mode) {
    state.mode = mode === 'multi' ? 'multi' : 'single';
    if (state.mode === 'single' && state.municipalities.length > 1) state.municipalities = state.municipalities.slice(0, 1);
    state.indicators = state.indicators.filter(id => allowedInMode(indicatorById.get(id)));
    renderEditor();
    clearReport();
    updateUrl();
  }

  function selectMunicipality(code, checked = true) {
    code = String(code);
    if (!municipalityByCode.has(code)) return;
    if (!checked) state.municipalities = state.municipalities.filter(item => item !== code);
    else if (state.mode === 'single') state.municipalities = [code];
    else if (!state.municipalities.includes(code)) state.municipalities.push(code);
    renderMunicipalities();
    renderSummary();
    clearReport();
    updateUrl();
  }

  function selectIndicator(id, checked = true) {
    id = String(id);
    const indicator = indicatorById.get(id);
    if (!indicator || (checked && !allowedInMode(indicator))) return;
    if (!checked) state.indicators = state.indicators.filter(item => item !== id);
    else if (!state.indicators.includes(id)) state.indicators.push(id);
    syncIndicatorChecks();
    renderSelected();
    renderSummary();
    clearReport();
    updateUrl();
  }

  function syncIndicatorChecks() {
    $('report-area-list')?.querySelectorAll('input[data-indicator-id]').forEach(input => {
      input.checked = state.indicators.includes(input.dataset.indicatorId);
    });
  }

  function selectAreaIndicators(area, checked = true) {
    const areaIndicators = DATA.indicators.filter(indicator => indicator.area === area);
    if (!areaIndicators.length) return;
    const areaIds = new Set(areaIndicators.map(indicator => indicator.id));
    if (!checked) state.indicators = state.indicators.filter(id => !areaIds.has(id));
    else areaIndicators.filter(indicator => allowedInMode(indicator)).forEach(indicator => {
      if (!state.indicators.includes(indicator.id)) state.indicators.push(indicator.id);
    });
    syncIndicatorChecks();
    renderSelected();
    renderSummary();
    clearReport();
    updateUrl();
  }

  function renderMunicipalities() {
    const container = $('report-municipalities');
    if (!container || !DATA) return;
    const query = ($('report-municipality-search')?.value || '').trim().toLocaleLowerCase('es');
    container.innerHTML = DATA.municipalities.map(item => {
      const hidden = query && !item.name.toLocaleLowerCase('es').includes(query);
      return `<label class="report-option" data-name="${esc(item.name.toLocaleLowerCase('es'))}" ${hidden ? 'hidden' : ''}>
        <input type="${state.mode === 'single' ? 'radio' : 'checkbox'}" name="report-municipality" value="${esc(item.code)}" ${state.municipalities.includes(item.code) ? 'checked' : ''} data-testid="municipality-option" data-code="${esc(item.code)}">
        <span>${esc(item.name)}</span>
      </label>`;
    }).join('');
  }

  function renderIndicators() {
    const container = $('report-area-list');
    if (!container || !DATA) return;
    const previousOpen = new Set([...container.querySelectorAll('details[open][data-area]')].map(details => details.dataset.area));
    const hadAccordions = container.querySelector('details[data-area]') !== null;
    const query = ($('report-indicator-search')?.value || '').trim().toLocaleLowerCase('es');
    container.innerHTML = areas.map((area, index) => {
      const indicators = DATA.indicators.filter(indicator => indicator.area === area && (!query || `${indicator.label} ${indicator.unit} ${indicator.period}`.toLocaleLowerCase('es').includes(query)));
      if (!indicators.length) return '';
      const available = DATA.indicators.filter(indicator => indicator.area === area && allowedInMode(indicator));
      const options = indicators.map(indicator => {
        const allowed = allowedInMode(indicator);
        const checked = state.indicators.includes(indicator.id);
        const hint = !allowed && state.mode === 'multi' ? 'No se puede sumar correctamente para varios municipios' : `${indicator.period || 'Periodo no indicado'} · ${indicator.unit || 'Sin unidad'}`;
        return `<label class="report-indicator-option${allowed ? '' : ' is-disabled'}" title="${esc(hint)}">
          <input type="checkbox" value="${esc(indicator.id)}" ${checked ? 'checked' : ''} ${allowed ? '' : 'disabled'} data-testid="indicator-option" data-indicator-id="${esc(indicator.id)}">
          <span><strong>${esc(indicator.label)}</strong><small>${esc(hint)}</small></span>
        </label>`;
      }).join('');
      const open = query || previousOpen.has(area) || (!hadAccordions && index < 2);
      return `<details class="report-area report-area-accordion" ${open ? 'open' : ''} data-testid="area-accordion" data-area="${esc(area)}">
        <summary><span>${esc(area)}</span><small class="report-area-count">${available.length} disponibles</small></summary>
        <div class="report-area-actions" role="group" aria-label="Selección de indicadores de ${esc(area)}">
          <button type="button" data-area-action="all" data-area="${esc(area)}" ${available.length ? '' : 'disabled'} aria-label="Seleccionar todos los indicadores disponibles de ${esc(area)}">Seleccionar todos</button>
          <button type="button" data-area-action="none" data-area="${esc(area)}" aria-label="Limpiar los indicadores seleccionados de ${esc(area)}">Limpiar</button>
        </div>
        <div class="report-area-options">${options}</div>
      </details>`;
    }).join('');
  }

  function renderSelected() {
    const container = $('report-selected-list');
    if (!container) return;
    const empty = $('report-selected-empty');
    if (empty) empty.hidden = state.indicators.length > 0;
    container.innerHTML = state.indicators.map((id, index) => {
      const indicator = indicatorById.get(id);
      if (!indicator) return '';
      return `<li class="report-index-item" data-testid="report-index-item" data-indicator-id="${esc(id)}">
        <span class="report-index-copy"><strong>${esc(indicator.label)}</strong><small>${esc(indicator.area)} · ${esc(indicator.period)}</small></span>
        <span class="report-index-controls">
          <button type="button" data-action="up" aria-label="Subir ${esc(indicator.label)}" ${index === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" data-action="down" aria-label="Bajar ${esc(indicator.label)}" ${index === state.indicators.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" data-action="remove" aria-label="Quitar ${esc(indicator.label)}">×</button>
        </span>
      </li>`;
    }).join('');
  }

  function renderSummary() {
    const summary = $('report-summary');
    const warning = $('report-warning');
    const municipalityText = state.municipalities.length === 1 ? municipalName(state.municipalities[0]) : `${state.municipalities.length} municipios`;
    if (summary) summary.textContent = `${state.municipalities.length ? municipalityText : 'Ningún municipio'} · ${state.indicators.length} indicador${state.indicators.length === 1 ? '' : 'es'}`;
    if (warning) {
      warning.hidden = state.mode !== 'multi';
      warning.textContent = 'En un informe de varios municipios solo se ofrecen indicadores que pueden sumarse sin alterar su significado. Si falta un dato, no se calculará un total incompleto.';
    }
    const generate = $('report-generate');
    if (generate) generate.disabled = !state.municipalities.length || !state.indicators.length;
    const all = $('report-municipalities-all');
    if (all) all.hidden = state.mode !== 'multi';
    const multiHelp = $('report-multi-help');
    if (multiHelp) multiHelp.hidden = state.mode !== 'multi';
  }

  function renderEditor() {
    const single = $('report-mode-single');
    const multi = $('report-mode-multi');
    if (single) single.checked = state.mode === 'single';
    if (multi) multi.checked = state.mode === 'multi';
    renderMunicipalities();
    renderIndicators();
    renderSelected();
    renderSummary();
  }

  function donut(value, total, label) {
    if (!finite(value) || !finite(total) || Number(total) <= 0 || Number(value) < 0 || Number(value) > Number(total)) return '';
    const share = Number(value) / Number(total) * 100;
    const circumference = 2 * Math.PI * 47;
    const dash = circumference * share / 100;
    return `<figure class="report-chart report-visual report-donut" data-testid="report-chart" data-chart-kind="donut" data-series-count="2" data-point-count="2">
      <svg viewBox="0 0 120 120" role="img" aria-label="${esc(label)}: ${esc(formatValue(value, ''))} de ${esc(formatValue(total, ''))}">
        <circle cx="60" cy="60" r="47" fill="none" stroke="#e5ece7" stroke-width="14"></circle>
        <circle cx="60" cy="60" r="47" fill="none" stroke="#0b5a38" stroke-width="14" stroke-linecap="round" transform="rotate(-90 60 60)" stroke-dasharray="${dash} ${circumference - dash}"></circle>
        <text x="60" y="57" text-anchor="middle" class="report-donut-value">${esc(NUMBER_2.format(share))} %</text>
        <text x="60" y="75" text-anchor="middle" class="report-donut-label">de Asturias</text>
      </svg>
      <figcaption>${esc(label)}</figcaption>
    </figure>`;
  }

  function bars(points, unit, kind = 'bars') {
    const valid = points.filter(point => finite(point.value));
    if (valid.length < 2) return '';
    const max = Math.max(...valid.map(point => Math.abs(Number(point.value))), 1);
    return `<figure class="report-chart report-visual report-bars" data-testid="report-chart" data-chart-kind="${esc(kind)}" data-series-count="1" data-point-count="${valid.length}">
      <div class="report-bars-list">${valid.map((point, index) => `<div class="report-bar-row">
        <span>${esc(point.label)}</span><i><b style="width:${Math.abs(Number(point.value)) / max * 100}%;background:${COLORS[index % COLORS.length]}"></b></i><strong>${esc(formatValue(point.value, unit))}</strong>
      </div>`).join('')}</div>
      ${points.length > valid.length ? `<figcaption>${points.length - valid.length} valor${points.length - valid.length === 1 ? '' : 'es'} sin dato no se representa${points.length - valid.length === 1 ? '' : 'n'} en el gráfico.</figcaption>` : ''}
    </figure>`;
  }

  function visualFor(indicator) {
    const region = regionValue(indicator);
    if (state.mode === 'single') {
      const code = state.municipalities[0];
      const value = indicator.values?.[code];
      if (isAdditive(indicator)) return donut(value, region, 'Peso del municipio sobre el total de Asturias');
      if (finite(value) && finite(region)) return bars([{ label: municipalName(code), value }, { label: 'Asturias', value: region }], indicator.unit, 'benchmark');
      return '';
    }
    const result = aggregate(indicator);
    const share = result.complete ? donut(result.value, region, 'Peso de la selección sobre el total de Asturias') : '';
    const points = state.municipalities.map(code => ({ label: municipalName(code), value: indicator.values?.[code] }));
    const ordered = points.filter(point => finite(point.value)).sort((a, b) => Math.abs(Number(b.value)) - Math.abs(Number(a.value)));
    const trimmed = ordered.length > 12 ? ordered.slice(0, 12) : ordered;
    const breakdown = bars(trimmed, indicator.unit, 'municipal-breakdown');
    const note = ordered.length > 12 ? `<p class="report-chart-note">El gráfico muestra los 12 valores más altos. La tabla conserva todos los municipios.</p>` : '';
    return `${share}${breakdown}${note}`;
  }

  function tableFor(indicator) {
    const rows = state.municipalities.map(code => {
      const value = indicator.values?.[code];
      return `<tr><th scope="row">${esc(municipalName(code))}</th><td>${esc(formatValue(value, indicator.unit))}</td><td>${esc(valueStatus(indicator, code) === 'disponible' ? 'Dato disponible' : valueStatus(indicator, code))}</td></tr>`;
    });
    if (state.mode === 'multi' && isAdditive(indicator)) {
      const result = aggregate(indicator);
      rows.unshift(`<tr class="report-total-row"><th scope="row">Total de la selección</th><td>${esc(formatValue(result.value, indicator.unit))}</td><td>${result.complete ? 'Total completo' : 'No calculado: falta al menos un dato'}</td></tr>`);
    }
    return `<div class="report-table-wrap" data-testid="report-table"><table class="report-table"><thead><tr><th>Territorio</th><th>Valor</th><th>Estado</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  }

  function cardFor(indicator, index) {
    const sources = sourcesFor(indicator);
    const result = state.mode === 'multi' ? aggregate(indicator) : null;
    const warning = result && !result.complete ? `<p class="report-data-warning report-warning" data-testid="report-warning"><strong>Total no calculado.</strong> Falta información para ${result.missing.length} de ${state.municipalities.length} municipios: ${esc(result.missing.map(municipalName).join(', '))}. No se sustituyen las ausencias por cero.</p>` : '';
    const singleValue = state.mode === 'single' ? indicator.values?.[state.municipalities[0]] : result?.value;
    const keyLabel = state.mode === 'single' ? municipalName(state.municipalities[0]) : 'Total de la selección';
    return `<article class="report-section" id="report-item-${index + 1}" data-testid="report-section" data-indicator-id="${esc(indicator.id)}">
      <header class="report-section-header"><p>${String(index + 1).padStart(2, '0')} · ${esc(indicator.area)}</p><h3>${esc(indicator.label)}</h3></header>
      <dl class="report-section-meta"><div><dt>Periodo</dt><dd>${esc(indicator.period || '—')}</dd></div><div><dt>Unidad</dt><dd>${esc(indicator.unit || '—')}</dd></div><div><dt>Fuente</dt><dd>${esc(indicator.source || '—')}</dd></div></dl>
      <div class="report-kpi-row"><div class="report-kpi"><span>${esc(keyLabel)}</span><strong>${esc(formatValue(singleValue, indicator.unit))}</strong></div></div>
      ${warning}
      <div class="report-visuals">${visualFor(indicator)}</div>
      ${tableFor(indicator)}
      ${sources.length ? `<div>${sources.map(source => `<a class="report-source" href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.label)}</a>`).join(' ')}</div>` : `<p class="report-source-pending report-note">Enlace concreto a la fuente pendiente de verificación.</p>`}
    </article>`;
  }

  function reportSections(indicators) {
    return indicators.map((indicator, index) => {
      const previous = indicators[index - 1];
      const heading = !previous || previous.area !== indicator.area ? `<h2 class="report-area-heading">${esc(indicator.area)}</h2>` : '';
      return `${heading}${cardFor(indicator, index)}`;
    }).join('');
  }

  function makeCsvRows() {
    const rows = [['area', 'indicador', 'configuracion', 'codigo_municipio', 'municipio', 'periodo', 'valor', 'unidad', 'estado', 'fuente']];
    state.indicators.forEach(id => {
      const indicator = indicatorById.get(id);
      if (!indicator) return;
      if (state.mode === 'multi' && isAdditive(indicator)) {
        const result = aggregate(indicator);
        rows.push([indicator.area, indicator.label, 'Configuración general', 'SELECCION', 'Total de la selección', indicator.period, result.complete ? result.value : '', indicator.unit, result.complete ? 'total completo' : `no calculado: ${result.missing.length} municipio(s) sin dato`, indicator.source]);
      }
      state.municipalities.forEach(code => {
        const value = indicator.values?.[code];
        rows.push([indicator.area, indicator.label, 'Configuración general', code, municipalName(code), indicator.period, finite(value) ? value : '', indicator.unit, valueStatus(indicator, code), indicator.source]);
      });
    });
    return rows;
  }

  function renderReport() {
    const output = $('report-output');
    if (!output || !state.municipalities.length || !state.indicators.length) return false;
    const selectedIndicators = state.indicators.map(id => indicatorById.get(id)).filter(Boolean);
    const municipalityLabel = state.municipalities.length === 1 ? municipalName(state.municipalities[0]) : `${state.municipalities.length} municipios seleccionados`;
    const title = $('report-title');
    if (title) title.textContent = `Informe territorial: ${municipalityLabel}`;
    const contents = $('report-contents');
    if (contents) contents.innerHTML = selectedIndicators.map((indicator, index) => `<li><a href="#report-item-${index + 1}"><span>${esc(indicator.label)}</span><small>${esc(indicator.area)}</small></a></li>`).join('');
    const sections = $('report-sections');
    if (sections) sections.innerHTML = reportSections(selectedIndicators);
    const municipalities = $('report-document-municipalities') || $('report-cover-territory');
    if (municipalities) municipalities.textContent = state.municipalities.map(municipalName).join(', ');
    const date = $('report-document-date') || $('report-cover-date');
    if (date) date.textContent = DATE.format(new Date());
    const count = $('report-cover-count');
    if (count) count.textContent = `${selectedIndicators.length} indicador${selectedIndicators.length === 1 ? '' : 'es'}`;
    output.hidden = false;
    $('report-empty')?.setAttribute('hidden', '');
    lastRows = makeCsvRows();
    output.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    return true;
  }

  function clearReport() {
    const output = $('report-output');
    if (output) output.hidden = true;
    const empty = $('report-empty');
    if (empty) empty.hidden = false;
    lastRows = [];
  }

  function resetAll() {
    state.mode = 'single';
    state.municipalities = [];
    state.indicators = [];
    if ($('report-municipality-search')) $('report-municipality-search').value = '';
    if ($('report-indicator-search')) $('report-indicator-search').value = '';
    renderEditor();
    clearReport();
    updateUrl();
  }

  function moveIndicator(id, direction) {
    const index = state.indicators.indexOf(id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= state.indicators.length) return;
    [state.indicators[index], state.indicators[target]] = [state.indicators[target], state.indicators[index]];
    renderSelected();
    clearReport();
    updateUrl();
  }

  function csvCell(value) { return `"${String(value ?? '').replace(/"/g, '""')}"`; }

  function exportCsv() {
    const rows = lastRows.length ? lastRows : makeCsvRows();
    if (rows.length < 2) return false;
    const blob = new Blob(['\ufeff' + rows.map(row => row.map(csvCell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `informe_municipal_${state.municipalities.join('_') || 'asturias'}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }

  function bind() {
    $('report-mode-single')?.addEventListener('change', event => { if (event.target.checked) setMode('single'); });
    $('report-mode-multi')?.addEventListener('change', event => { if (event.target.checked) setMode('multi'); });
    $('report-municipality-search')?.addEventListener('input', renderMunicipalities);
    $('report-indicator-search')?.addEventListener('input', renderIndicators);
    $('report-municipalities')?.addEventListener('change', event => {
      const input = event.target.closest('input[data-code]');
      if (input) selectMunicipality(input.dataset.code, input.checked);
    });
    $('report-area-list')?.addEventListener('change', event => {
      const input = event.target.closest('input[data-indicator-id]');
      if (input) selectIndicator(input.dataset.indicatorId, input.checked);
    });
    $('report-area-list')?.addEventListener('click', event => {
      const button = event.target.closest('button[data-area-action][data-area]');
      if (!button) return;
      selectAreaIndicators(button.dataset.area, button.dataset.areaAction === 'all');
    });
    $('report-selected-list')?.addEventListener('click', event => {
      const button = event.target.closest('button[data-action]');
      const item = button?.closest('[data-indicator-id]');
      if (!button || !item) return;
      const id = item.dataset.indicatorId;
      if (button.dataset.action === 'remove') selectIndicator(id, false);
      if (button.dataset.action === 'up') moveIndicator(id, -1);
      if (button.dataset.action === 'down') moveIndicator(id, 1);
    });
    $('report-generate')?.addEventListener('click', renderReport);
    $('report-clear')?.addEventListener('click', resetAll);
    $('report-municipalities-none')?.addEventListener('click', () => {
      state.municipalities = [];
      renderMunicipalities();
      renderSummary();
      clearReport();
      updateUrl();
    });
    $('report-municipalities-all')?.addEventListener('click', () => {
      if (state.mode !== 'multi') return;
      state.municipalities = DATA.municipalities.map(item => item.code);
      renderMunicipalities();
      renderSummary();
      clearReport();
      updateUrl();
    });
    $('report-csv')?.addEventListener('click', exportCsv);
    $('report-print')?.addEventListener('click', () => { if (lastRows.length || renderReport()) window.print(); });
  }

  function init() {
    const error = $('report-load-error');
    if (!DATA || !Array.isArray(DATA.municipalities) || !Array.isArray(DATA.indicators)) {
      if (error) { error.hidden = false; error.textContent = 'No se han podido cargar los datos del generador de informes.'; }
      return;
    }
    readUrl();
    bind();
    renderEditor();
    clearReport();
    updateUrl();
  }

  window.OBS_REPORTS = {
    data: DATA,
    state,
    isAdditive,
    allowedInMode,
    regionValue,
    aggregate,
    sourcesFor,
    csvRows: makeCsvRows,
    formatValue,
    selectMunicipality,
    selectIndicator,
    selectAreaIndicators,
    setMode,
    renderReport,
    exportCsv,
    reset: resetAll
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
