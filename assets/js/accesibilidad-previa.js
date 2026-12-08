(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const tabs = byId('access-tabs');
  const territory = byId('access-town');
  const townList = byId('access-town-list');
  const townSearch = byId('access-town-search');
  const parishSelect = byId('access-parish');
  const indicator = byId('access-indicator');
  const map = byId('access-map');
  const method = byId('access-method');
  const output = byId('access-results');
  const loading = byId('access-loading');
  const areas = window.OBS_ACCESS_INDEX ?? [];
  const bundles = new Map();
  const fuelModel = window.OBS_ACCESS_FUEL;
  const fuelSelect = byId('access-fuel');
  const measureButtons = byId('access-measure-controls').querySelectorAll('button[data-access-measure]');
  const costColors = ['#087f78', '#42b78d', '#a9d961', '#ffdf65', '#fc9753', '#ea6b72'];
  const currency = new Intl.NumberFormat('es-ES', {style: 'currency', currency: 'EUR', minimumFractionDigits: 2});
  const unitPrice = new Intl.NumberFormat('es-ES', {minimumFractionDigits: 4, maximumFractionDigits: 4});
  const consumption = new Intl.NumberFormat('es-ES', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const integer = new Intl.NumberFormat('es-ES', {minimumGroupingDigits: 1});
  const decimal = new Intl.NumberFormat('es-ES', {minimumFractionDigits: 1, maximumFractionDigits: 1});
  const percent = (numerator, population) => population ? decimal.format(numerator / population * 100) + ' %' : 'Sin dato';
  const time = value => value == null ? 'Sin ruta' : decimal.format(value) + ' min';
  const write = (id, text) => { byId(id).textContent = text; };
  const labels = {
    'resultados-por-concejo.csv': 'CSV por concejo · Asturias',
    'tiempos-por-origen-regional.csv': 'CSV por unidad de población · Asturias',
    'resultados-piloto-rural.csv': 'CSV por concejo · Piloto rural',
    'tiempos-piloto-rural.csv': 'CSV por unidad de población · Piloto rural',
    'cobertura-piloto-rural.csv': 'CSV de cobertura rural',
    'inventario-piloto-rural.csv': 'CSV de establecimientos y fuentes',
    'cobertura-oficinas-bancarias.csv': 'CSV de cobertura bancaria',
    'inventario-oficinas-bancarias.csv': 'CSV de oficinas y fuentes',
    'inventario-cines.csv': 'CSV de salas y fuentes de Asturias',
    'inventario-cines-limitrofes.csv': 'CSV de cines limítrofes y fuentes',
    'inventario-autobus.csv': 'CSV de estaciones de autobús y coordenadas',
    'inventario-universidad.csv': 'CSV de sedes universitarias y fuentes',
    'inventario-fp.csv': 'CSV de centros de FP y fuentes',
    'resultados-sanidad.csv': 'CSV de Sanidad por concejo',
    'tiempos-sanidad.csv': 'CSV de Sanidad por unidad de población',
    'resultados-educacion.csv': 'CSV de Educación por concejo',
    'tiempos-educacion.csv': 'CSV de Educación por unidad de población',
    'resultados-otros.csv': 'CSV de Otros servicios por concejo',
    'tiempos-otros.csv': 'CSV de Otros servicios por unidad de población',
    'resultados-ocio.csv': 'CSV de ocio por concejo',
    'tiempos-ocio.csv': 'CSV de ocio por unidad de población',
    'cobertura-ocio.csv': 'CSV de cobertura de restauración',
    'inventario-ocio.csv': 'CSV de establecimientos de ocio y fuentes',
    'resultados-alimentacion.csv': 'CSV de alimentación por concejo',
    'tiempos-alimentacion.csv': 'CSV de alimentación por unidad de población',
    'cobertura-alimentacion.csv': 'CSV de cobertura de tiendas',
    'inventario-alimentacion.csv': 'CSV de tiendas y fuentes',
  };
  const dataBase = 'assets/data/accesibilidad/';
  let area, data, costData, measure = 'tiempo', fuel = 'gasolina', request = 0, requestedParish = '';
  let townCodes = [], selectedTowns = new Set(), mapOverview = false;

  function makeLink(label, url, external = false) {
    const link = document.createElement('a');
    link.textContent = label;
    link.href = url;
    if (external) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    } else {
      link.download = '';
    }
    return link;
  }

  function loadBundle(id, cost = false) {
    const asset = cost ? 'costes/' + id : id;
    if (bundles.has(asset)) return bundles.get(asset);
    const pending = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = dataBase + asset + '.js?v=30.7';
      script.onload = () => {
        const bundle = (cost ? window.OBS_ACCESS_COST_DATA : window.OBS_ACCESS_DATA)?.[id];
        if (bundle) resolve(bundle);
        else reject(new Error('Faltan los resultados de ' + id));
      };
      script.onerror = () => {
        script.remove();
        reject(new Error('No se ha podido cargar ' + id));
      };
      document.head.append(script);
    }).catch(error => {
      bundles.delete(asset);
      throw error;
    });
    bundles.set(asset, pending);
    return pending;
  }

  function setURL() {
    const url = new URL(location.href);
    if (selectedTowns.size) url.searchParams.set('concejo', townCodes.filter(code => selectedTowns.has(code)).join(','));
    else url.searchParams.delete('concejo');
    if (requestedParish) url.searchParams.set('parroquia', requestedParish);
    else url.searchParams.delete('parroquia');
    if (measure === 'coste') {
      url.searchParams.set('medida', measure);
      url.searchParams.set('combustible', fuel);
    } else {
      url.searchParams.delete('medida');
      url.searchParams.delete('combustible');
    }
    url.hash = area.id + '/' + indicator.value;
    history.replaceState(history.state, '', url);
  }

  function options(select, entries, preferred) {
    select.replaceChildren(...entries.map(([value, label]) => new Option(label, value)));
    if (entries.some(([value]) => value === preferred)) select.value = preferred;
  }

  function createRow(values, headings = false) {
    const row = document.createElement('tr');
    values.forEach((value, index) => {
      const head = headings || !index;
      const cell = document.createElement(head ? 'th' : 'td');
      if (head) cell.scope = headings ? 'col' : 'row';
      if (!headings && head) cell.dataset.noSort = 'true';
      cell.textContent = value;
      row.append(cell);
    });
    return row;
  }

  function normalizeTownName(text) {
    return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es').trim();
  }

  function filterTownNames() {
    const query = normalizeTownName(townSearch.value);
    let found = false;
    for (const label of townList.children) {
      label.hidden = !label.dataset.name.includes(query);
      found ||= !label.hidden;
    }
    byId('access-town-empty').hidden = found;
  }

  function loadTownChoices() {
    townCodes = Object.keys(data.towns).sort((a, b) => data.towns[a].name.localeCompare(data.towns[b].name, 'es'));
    selectedTowns = new Set([...selectedTowns].filter(code => Object.hasOwn(data.towns, code)));
    if (!townList.children.length) {
      townList.replaceChildren(...townCodes.map(code => {
        const name = data.towns[code].name;
        const label = document.createElement('label');
        label.dataset.name = normalizeTownName(name);
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.value = code;
        label.append(box, document.createTextNode(name));
        return label;
      }));
    }
  }

  function selectedTown() {
    return selectedTowns.size === 1 ? selectedTowns.values().next().value : '';
  }

  function selectionLabel(town) {
    if (town) return data.towns[town].name;
    return selectedTowns.size ? selectedTowns.size + ' concejos seleccionados' : data.scope;
  }

  function syncSelection() {
    for (const box of townList.querySelectorAll('input')) box.checked = selectedTowns.has(box.value);
    const town = selectedTown();
    write('access-town-summary', selectionLabel(town));
    const entries = Object.entries(data.parishes[town] || {}).map(([code, item]) => [code, item.name])
      .sort((a, b) => a[1].localeCompare(b[1], 'es'));
    options(parishSelect, [['', 'Todo el concejo'], ...entries], requestedParish);
    requestedParish = parishSelect.value;
    byId('access-parish-filter').hidden = !entries.length;
  }

  function reading(key) {
    const cost = measure === 'coste';
    const thresholds = cost ? fuelModel.thresholds : data.thresholds;
    return {
      cost, values: cost ? costData.summary[key][fuel] : data.summary[key],
      thresholds, reference: thresholds.indexOf(cost ? 3 : 30),
      colors: cost ? costColors : data.colors,
      unit: cost ? '€' : 'min',
      format: cost ? value => value == null ? 'Sin ruta' : currency.format(value) : time,
    };
  }

  function groupSummary(metric, codes) {
    const summary = [0, 0, null, metric.thresholds.map(() => 0), 0];
    let weightedMean = 0;
    for (const code of codes) {
      const [population, known, mean, covered, external] = metric.values[code];
      summary[0] += population;
      summary[1] += known;
      summary[4] += external;
      if (known) weightedMean += mean * known;
      covered.forEach((count, index) => { summary[3][index] += count; });
    }
    if (summary[1]) summary[2] = weightedMean / summary[1];
    return summary;
  }

  function renderBands(metric, [population, known, , within]) {
    const {thresholds, unit} = metric;
    const cuts = [0, ...within, known, population];
    const names = ['Hasta ' + thresholds[0] + ' ' + unit,
      ...thresholds.slice(1).map((upper, i) => 'Más de ' + thresholds[i] + ' y hasta ' + upper + ' ' + unit),
      'Más de ' + thresholds.at(-1) + ' ' + unit, 'Sin ruta calculada'];
    const rows = [];
    const bars = names.map((name, index) => {
      const count = cuts[index + 1] - cuts[index];
      const share = percent(count, population);
      const item = document.createElement('li');
      item.dataset.count = count;
      item.setAttribute('aria-label', name + ', ' + integer.format(count) + ' habitantes, ' + share);
      const number = document.createElement('span');
      number.className = 'access-band-number';
      number.textContent = integer.format(count);
      const pct = document.createElement('strong');
      pct.className = 'access-band-percent';
      pct.textContent = share;
      const figures = document.createElement('span');
      figures.className = 'access-band-figures';
      figures.append(pct, number);
      const track = document.createElement('span');
      track.className = 'access-band-track';
      track.setAttribute('aria-hidden', 'true');
      const bar = document.createElement('span');
      bar.style.height = population ? (count / population * 100) + '%' : '0%';
      bar.style.backgroundColor = metric.colors[index] || '#a6b4b4';
      track.append(bar);
      const label = document.createElement('span');
      label.className = 'access-band-label';
      label.textContent = index === names.length - 1 ? 'Sin ruta' : index === 0 ? '≤ ' + thresholds[0] + ' ' + unit :
        index === names.length - 2 ? '> ' + thresholds.at(-1) + ' ' + unit :
          thresholds[index - 1] + '–' + thresholds[index] + ' ' + unit;
      label.title = name;
      item.append(figures, track, label);
      rows.push(createRow([name, integer.format(count), share]));
      return item;
    });
    const chart = byId('access-bands');
    chart.style.setProperty('--access-band-count', bars.length);
    chart.replaceChildren(...bars);
    return rows;
  }

  function renderOriginTable(cost, key, scope, timePlaces) {
    const headings = ['Unidad de población', 'Habitantes', ...(cost ? ['Distancia', 'Coste de ida', 'Tiempo'] : ['Tiempo']), 'Destino'];
    byId('access-origin-header').replaceChildren(createRow(headings, true));
    write('access-origin-title', cost ? 'Ver coste, distancia y destino por unidad de población' : 'Ver tiempos y destinos por unidad de población');
    const rows = cost
      ? costData.groups[scope].map(index => {
        const [name, people] = costData.origins[index];
        const trip = costData.trips[key][index];
        const distance = trip ? trip[0] / 1000 : null;
        const fare = trip ? currency.format(distance * fuelModel.fuels[fuel].eurosPerKm) : 'Sin ruta';
        return createRow([name, integer.format(people), trip ? decimal.format(distance) + ' km' : '—',
          fare, time(trip ? trip[1] / 60 : null), trip ? trip[2] + ' · ' + trip[3] : '—']);
      })
      : timePlaces.map(item => {
        const trip = item[data.keys.indexOf(key) + 2];
        return createRow([item[0], integer.format(item[1]), time(trip ? trip[0] / 60 : null),
          trip ? trip[1] + ' · ' + trip[2] : '—']);
      });
    byId('access-origin-rows').replaceChildren(...rows);
  }

  function renderTable(metric, codes, town, parish, summary) {
    const {cost, values, unit, thresholds, format, reference} = metric;
    const bands = renderBands(metric, summary);
    const total = byId('access-total');
    total.replaceChildren();
    write('access-table-title', cost ? 'Población por tramo de coste' : 'Población por intervalo de viaje');
    byId('access-bands').hidden = false;
    byId('access-summary-scroll').hidden = Boolean(town);
    byId('access-regional-title').hidden = Boolean(town);
    if (town) {
      byId('access-headers').replaceChildren(createRow([cost ? 'Coste (EUR por trayecto)' : 'Tiempo', 'Habitantes', '% de la población del ámbito'], true));
      byId('access-rows').replaceChildren(...bands);
      renderOriginTable(cost, indicator.value, parishSelect.value || town, parish?.places ?? data.places[town]);
    } else {
      const columns = cost ? [0, reference] : [0, thresholds.indexOf(10), reference];
      const row = (label, [pop, routed, mean, covered]) => createRow([
        label, integer.format(pop), format(mean), ...columns.map(index => percent(covered[index], pop)),
        integer.format(pop - routed),
      ]);
      const rows = (codes.length ? codes : townCodes).map(code => row(data.towns[code].name, values[code]));
      write('access-regional-title', codes.length ? 'Concejos seleccionados' : 'Resultados por concejo');
      if (codes.length) total.append(row('Total de la selección', summary));
      byId('access-headers').replaceChildren(createRow(['Concejo', 'Habitantes', cost ? 'Coste medio de ida' : 'Tiempo medio',
        ...columns.map(index => 'Hasta ' + thresholds[index] + ' ' + unit), 'Sin ruta'], true));
      byId('access-rows').replaceChildren(...rows);
      byId('access-origin-rows').replaceChildren();
    }
    byId('access-summary-scroll').querySelector('table').setAttribute('aria-labelledby',
      town ? 'access-table-title' : 'access-regional-title');
    byId('access-origins').hidden = !town;
  }

  function renderLegend(metric, hasDestinations) {
    const legend = byId('access-legend');
    const {thresholds, unit, cost, colors} = metric;
    legend.setAttribute('aria-label', cost ? 'Bandas de coste en euros' : 'Bandas de tiempo en minutos');
    const labels = ['≤ ' + thresholds[0] + ' ' + unit,
      ...thresholds.slice(1).map((n, i) => thresholds[i] + '–' + n + ' ' + unit),
      '> ' + thresholds.at(-1) + ' ' + unit];
    const entries = labels.map((label, index) => {
      const entry = document.createElement('span');
      const swatch = document.createElement('i');
      swatch.style.setProperty('--tone', colors[index]);
      entry.append(swatch, label);
      return entry;
    });
    if (hasDestinations) {
      const entry = document.createElement('span');
      const swatch = document.createElement('i');
      swatch.className = 'destination-chip';
      entry.append(swatch, 'Destino incluido');
      entries.push(entry);
    }
    const blank = document.createElement('span');
    const mark = document.createElement('i');
    mark.style.setProperty('--tone', '#fff');
    blank.append(mark, 'Fuera del área con estimación');
    legend.replaceChildren(...entries, blank);
  }

  function renderMap(metric, town, title, parish) {
    const key = indicator.value;
    const svg = map.querySelector('svg');
    let hasDestinations = false;
    const frame = mapOverview ? data.frames[''] : parish?.frame ?? data.frames[town];
    svg.setAttribute('viewBox', frame.join(' '));
    svg.classList.toggle('access-map-group', selectedTowns.size > 1);
    svg.setAttribute('aria-label', (metric.cost ? 'Coste de combustible por trayecto' : 'Isocronas estimadas') + ' · ' + title);
    svg.classList.toggle('access-map-cost', metric.cost);
    const tag = metric.cost ? key + '/' + fuel : '';
    const existing = svg.querySelector('#access-cost-layer');
    if (!tag || existing?.dataset.measure !== tag) {
      existing?.remove();
      if (tag) {
        const ns = 'http://www.w3.org/2000/svg';
        const layer = document.createElementNS(ns, 'g');
        layer.id = 'access-cost-layer';
        layer.dataset.measure = tag;
        layer.setAttribute('clip-path', 'url(#asturias-mask)');
        costData.layers[key][fuel].forEach((path, index) => {
          const band = document.createElementNS(ns, 'path');
          band.setAttribute('class', 'zone');
          band.setAttribute('fill', metric.colors[index]);
          band.setAttribute('d', path);
          layer.append(band);
        });
        svg.querySelector('.land').after(layer);
      }
    }
    for (const layer of svg.querySelectorAll('[data-layer]')) {
      const active = layer.dataset.layer === key;
      layer.style.display = active ? '' : 'none';
      if (active) {
        const markers = layer.querySelector('.destinations');
        hasDestinations = Boolean(markers && (!data.evidence?.coverage?.[key] || selectedTowns.size));
        if (markers) markers.style.display = hasDestinations ? '' : 'none';
      }
    }
    renderLegend(metric, hasDestinations);
    byId('access-reset').hidden = !selectedTowns.size;
    byId('access-map-overview').hidden = !town;
    write('access-map-overview', mapOverview ? 'Acercar a la selección' : 'Ver mapa completo');
    write('access-reset', parish ? 'Ver concejo completo' : 'Ver Asturias');
    for (const path of svg.querySelectorAll('[data-town]')) {
      const code = path.dataset.town;
      const selectedParish = code === town ? parish : null;
      const [pop, , mean, covered] = selectedParish && !metric.cost
        ? parish.summary[key] : metric.values[selectedParish ? parishSelect.value : code];
      const label = (selectedParish?.name ?? data.towns[code].name) + ' · ' + metric.format(mean) + ' de media' +
        ' · ' + percent(covered[metric.reference], pop) + ' hasta ' + metric.thresholds[metric.reference] + ' ' + metric.unit;
      path.classList.toggle('active', selectedTowns.has(code));
      path.setAttribute('aria-pressed', String(selectedTowns.has(code)));
      path.setAttribute('aria-label', label);
      path.querySelector('title').textContent = label;
    }
  }

  function renderSources(key) {
    const findURL = fragment => data.sources.find(([, url]) => url.includes(fragment))?.[1];
    const patterns = {
      sanidad: ['Datos SITPA', key.startsWith('farmacias') ? 'Farmacias_Botiquines/MapServer' :
        key === 'botiquines' ? 'Farmacias_Botiquines/MapServer/0' : 'Edificios_Sanitarios/MapServer'],
      educacion: ['Datos SITPA', 'Visor/Educacion/MapServer/0'],
      finanzas: ['Registro Banco de España', 'registro-oficinas-entidades-supervisadas'],
      transporte: ['Datos Renfe', 'estaciones-listado-completo'],
    };
    const mapLinks = [];
    const provider = data.services?.[key]?.provider;
    if (key === 'oficinas') mapLinks.push(patterns.finanzas);
    else if (key === 'tren') mapLinks.push(patterns.transporte);
    else if (!provider && patterns[area.id]) mapLinks.push(patterns[area.id]);
    if (key === 'cine') mapLinks.push(['Censo ICAA', '6-9-censo-salas.pdf']);
    if (data.services?.[key]?.includesBorder) {
      mapLinks.push(key === 'cine' ? ['Filmoteca Regional de Cantabria', 'nueva-edicion-de-la-filmoteca-regional'] :
        ['Universidade de Santiago de Compostela', 'usc.gal/gl/campusterra']);
    }
    if (key === 'autobus') mapLinks.push(['Consorcio de Transportes de Asturias', 'Lanzaderas-ALTA-VELOCIDAD']);
    mapLinks.push(['© OpenStreetMap', 'openstreetmap.org/copyright']);
    if (data.evidence?.records && key !== 'cine') {
      if (selectedTowns.has('33028')) mapLinks.push(['Directorio de Ibias', key === 'alimentacion' ? 'ibias.es/comercios' :
        key === 'bares' ? 'ibias.es/donde-tomar-algo' : 'ibias.es/donde-comer']);
      if (selectedTowns.has('33071')) mapLinks.push(['Directorio de Taramundi', key === 'alimentacion' ? 'taramundi.es/comercio' :
        'taramundi.es/restauracion']);
    }
    const tableLinks = [['Datos de población INE', '/nomen2/'], ...mapLinks];
    if (key === 'restauracion') tableLinks.push(['Registro de restauración SADEI', '11020204.px']);
    for (const [id, links] of [['access-map-sources', mapLinks], ['access-table-sources', tableLinks]]) {
      const anchors = links.flatMap(([label, pattern]) => {
        const url = findURL(pattern);
        return url ? [makeLink(label + ' ↗', url, true)] : [];
      });
      if (provider && !provider[1].endsWith('openstreetmap.org/copyright')) {
        anchors.unshift(makeLink(provider[0] + ' ↗', provider[1], true));
      }
      if (measure === 'coste') anchors.push(makeLink('Precios del MITECO ↗', fuelModel.priceSource.url, true));
      byId(id).replaceChildren(...anchors);
    }
  }

  function evidenceTable(title, headers, rows, kind, wasOpen) {
    const details = document.createElement('details');
    details.className = 'definitions access-extra-card';
    details.dataset.evidence = kind;
    details.open = wasOpen;
    const summary = document.createElement('summary');
    summary.textContent = title;
    const scroll = document.createElement('div');
    scroll.className = 'table-scroll';
    const table = document.createElement('table');
    table.setAttribute('aria-label', title);
    table.createTHead().append(createRow(headers, true));
    table.createTBody().append(...rows);
    scroll.append(table);
    details.append(summary, scroll);
    return details;
  }

  function renderEvidence(codes, key) {
    if (!data.evidence?.records) return;
    const host = byId('access-inventory');
    const opened = kind => Boolean(host.querySelector('[data-evidence="' + kind + '"][open]'));
    const {coverage, records, year} = data.evidence;
    const blocks = [];
    if (coverage[key]) {
      const headers = ['Concejo', 'Destinos enlazados', 'Con contraste documental', 'Actividad comprobada'];
      if (key === 'restauracion') headers.push('Registro SADEI · ' + year);
      const rows = (codes.length ? codes : townCodes).map(code => {
        const [mapped, checked, verified, registered] = coverage[key][code];
        const cells = [data.towns[code].name, integer.format(mapped), integer.format(checked), integer.format(verified)];
        if (key === 'restauracion') cells.push(registered == null ? 'Sin dato' : integer.format(registered));
        return createRow(cells);
      });
      const details = evidenceTable('Cobertura del inventario', headers, rows, 'coverage', opened('coverage'));
      const description = document.createElement('p');
      description.className = 'map-note';
      description.textContent = 'El inventario es parcial. El recuento de destinos corresponde al concejo.';
      details.querySelector('summary').after(description);
      blocks.push(details);
    }
    const evidenceCodes = codes.length ? codes : key === 'cine' ? Object.keys(records) : [];
    const rows = evidenceCodes.flatMap(code => (records[code] || []).flatMap(record => {
      const [type, name, status, connected, source, municipal, note] = record;
      const matches = key === 'restauracion' ? ['restaurantes', 'bares'].includes(type) : key === type;
      if (!matches) return [];
      const row = createRow([data.towns[code].name, name, area.indicators[type] || area.indicators[key],
        status, connected ? 'Sí' : 'No', note, '']);
      if (source && source.startsWith('https://')) row.lastElementChild.append(makeLink('Fuente ↗', source, true));
      if (municipal && municipal !== source && municipal.startsWith('https://')) {
        row.lastElementChild.append(document.createElement('br'), makeLink('Ayuntamiento ↗', municipal, true));
      }
      return [row];
    }));
    if (rows.length) {
      blocks.push(evidenceTable('Establecimientos y fuentes',
        ['Concejo', 'Establecimiento', 'Servicio', 'Evidencia', 'En la red', 'Observación', 'Fuente'],
        rows, 'inventory', opened('inventory')));
    } else {
      const message = document.createElement('p');
      message.className = 'map-note';
      message.textContent = codes.length ? 'El inventario no contiene destinos de esta categoría en la selección.'
        : 'Elige uno o varios concejos para consultar sus establecimientos o descarga el inventario de Asturias.';
      blocks.push(message);
    }
    host.replaceChildren(...blocks);
  }

  function explanatoryNote(key, town, parish, external) {
    let text = data.services?.[key]?.note || 'Escenario con establecimientos situados en Asturias.';
    if (key.endsWith('-frontera') || data.services?.[key]?.includesBorder) {
      text += ' ' + integer.format(external) + ' habitantes tienen un destino modelado más rápido fuera de Asturias.';
    }
    if (parish) return text + ' Ámbito de población: parroquia estadística del INE.';
    if (town) return text + ' Unidad de partida: ' + data.towns[town].unit + '.';
    return text;
  }

  function render() {
    const codes = townCodes.filter(code => selectedTowns.has(code));
    const town = selectedTown();
    const townScope = selectionLabel(town);
    const parish = data.parishes[town]?.[parishSelect.value];
    const scope = parish ? parish.name + ' · ' + townScope : townScope;
    const key = indicator.value;
    const metric = reading(key);
    const summary = codes.length > 1 ? groupSummary(metric, codes) :
      parish && !metric.cost ? parish.summary[key] : metric.values[parishSelect.value || town];
    const [population, known, mean, covered, external] = summary;
    const title = (data.services?.[key]?.label ?? area.indicators[key]) + ' · ' + scope;
    write('access-scope', scope);
    write('access-map-title', title + (metric.cost ? ' · Coste de combustible' : ''));
    byId('access-fuel-note').hidden = !metric.cost;
    if (metric.cost) {
      const current = fuelModel.fuels[fuel];
      write('access-fuel-note', current.label + ' · ' + unitPrice.format(current.price) + ' €/l en Asturias · ' +
        fuelModel.monthLabel + ' · Consumo de referencia ' + consumption.format(current.litres) +
        ' l/100 km. Estimación en vehículo propio por trayecto de ida.');
    }
    write('access-mean-label', metric.cost ? 'Coste medio de ida' : 'Tiempo medio con ruta');
    write('access-covered-label', 'Hasta ' + metric.thresholds[metric.reference] + ' ' + metric.unit);
    write('access-population', integer.format(population));
    write('access-known', percent(known, population));
    write('access-mean', metric.format(mean));
    write('access-covered', percent(covered[metric.reference], population));
    write('access-note', explanatoryNote(key, town, parish, external));
    const coverageByTown = data.services?.[key]?.coverage;
    const coverage = codes.length > 1 && coverageByTown
      ? Object.fromEntries(['accepted', 'verified', 'registered'].map(field =>
        [field, codes.reduce((sum, code) => sum + coverageByTown[code][field], 0)]))
      : coverageByTown?.[town];
    byId('access-coverage').hidden = !coverage;
    if (coverage) {
      write('access-coverage', 'Oficinas en el mapa: ' + integer.format(coverage.accepted) +
        '. Contrastadas en los localizadores de los bancos: ' + integer.format(coverage.verified) +
        '. Registro del Banco de España a 30 de junio de 2026: ' + integer.format(coverage.registered) + '.' +
        (codes.length ? ' El recorrido puede terminar en otro concejo.' : ''));
    }
    const local = town && data.evidence?.coverage?.[key]?.[town];
    if (local && !parish) {
      write('access-coverage', local[0] === 0
        ? 'El inventario no contiene destinos conectados en este concejo. Los tiempos sí pueden corresponder a destinos de otros concejos.'
        : 'Destinos enlazados en el concejo: ' + integer.format(local[0]) + '. El recorrido puede terminar en otro concejo.');
      byId('access-coverage').hidden = false;
    }
    renderMap(metric, town, title, parish);
    renderTable(metric, codes, town, parish, summary);
    renderSources(key);
    renderEvidence(codes, key);
    if (byId('access-inventory').firstElementChild && parish) {
      const label = document.createElement('p');
      label.textContent = 'Inventario del concejo de ' + data.towns[town].name;
      label.className = 'map-note';
      byId('access-inventory').prepend(label);
    }
    setURL();
    const cardScope = codes.length > 1 && codes.length <= 3
      ? new Intl.ListFormat('es-ES',{style:'long',type:'conjunction'}).format(codes.map(code => data.towns[code].name))
      : scope;
    document.dispatchEvent(new CustomEvent('obs:access-reading', {detail:{
      cost: metric.cost, scope: cardScope, service: indicator.selectedOptions[0]?.textContent || key,
      summary, thresholds: metric.thresholds,
    }}));
  }

  function updateMeasures() {
    for (const button of measureButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.accessMeasure === measure));
      if (button.dataset.accessMeasure === 'coste') button.disabled = !fuelModel;
    }
    byId('access-fuel-filter').hidden = measure !== 'coste';
    fuelSelect.value = fuel;
  }

  function showMethods() {
    const content = byId('access-method-content');
    content.innerHTML = data.method;
    const aggregation = document.createElement('p');
    aggregation.textContent = 'Los intervalos de tiempo terminan a los ' + data.thresholds.slice(0, -1).join(', ') +
      ' y ' + data.thresholds.at(-1) + ' minutos. Se contabilizan por separado los trayectos de más de ' +
      data.thresholds.at(-1) + ' minutos y la población sin ruta. En selecciones de varios concejos se suman los habitantes de cada intervalo y la población sin ruta. ' +
      'El tiempo o coste medio se pondera por población con ruta. La selección agrupa los orígenes y conserva los destinos del inventario completo.';
    content.append(aggregation);
    if (!fuelModel) return;
    const heading = document.createElement('h3');
    heading.textContent = 'Coste de combustible por trayecto';
    const procedure = document.createElement('p');
    procedure.textContent = 'Se suman las longitudes de las vías de la ruta más rápida en la red del estudio. ' +
      'El coste de ida por vehículo se obtiene multiplicando kilómetros × consumo (l/100 km) × precio medio (€/l) ÷ 100. ' +
      'Se valora el combustible, con un único precio de Asturias para todo el recorrido, también si el destino está fuera de la comunidad.';
    const scope = document.createElement('p');
    scope.textContent = 'Los consumos son referencias de conducción real de turismos de gasolina y gasóleo matriculados en la Unión Europea en 2021. ' +
      'Se usan como supuestos del cálculo. El resultado excluye peajes, aparcamiento, mantenimiento y demás gastos del vehículo. ' +
      'Los indicadores de población se ponderan por habitantes y separan las unidades sin ruta. ' +
      'Los colores del mapa estiman el coste a partir de distancias muestreadas sobre la red.';
    const refs = document.createElement('p');
    refs.append(makeLink('Precios del MITECO · ' + fuelModel.monthLabel + ' ↗', fuelModel.priceSource.url, true),
      document.createTextNode(' · '),
      makeLink('Consumo real · Comisión Europea ↗', fuelModel.consumptionSource.url, true));
    content.append(heading, procedure, scope, refs);
  }

  async function openArea(nextArea, key) {
    area = nextArea;
    data = null;
    const token = ++request;
    updateMeasures();
    for (const button of tabs.children) {
      const active = button.dataset.area === nextArea.id;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    write('access-title', nextArea.name);
    write('access-scope', '');
    write('access-loading', 'Cargando resultados…');
    output.hidden = true;
    loading.hidden = false;
    byId('access-town-picker').disabled = true;
    parishSelect.disabled = true;
    byId('access-method-button').disabled = true;
    options(indicator, Object.entries(nextArea.indicators), key);
    indicator.disabled = true;
    try {
      const [loaded, estimates] = await Promise.all([
        loadBundle(nextArea.id), measure === 'coste' ? loadBundle(nextArea.id, true) : null,
      ]);
      if (token !== request) return;
      data = loaded;
      costData = estimates;
      loadTownChoices();
      syncSelection();
      byId('access-town-picker').disabled = false;
      parishSelect.disabled = false;
      indicator.disabled = false;
      byId('access-method-button').disabled = false;
      map.innerHTML = data.map;
      showMethods();
      byId('access-inventory').innerHTML = data.inventory;
      const exports = costData ? [...costData.exports, ...data.exports.filter(file => /^(inventario|cobertura)-/.test(file))] : data.exports;
      byId('access-downloads').replaceChildren(...exports.map(file => {
        const label = file.startsWith('resultados-coste-') ? 'CSV de coste por concejo y parroquia' :
          file.startsWith('trayectos-coste-') ? 'CSV de distancias y coste por origen' :
          file.startsWith('resultados-parroquias-') ? 'CSV por parroquia' : labels[file] ?? file;
        return makeLink(label, 'datos/accesibilidad/' + file);
      }));
      render();
      loading.hidden = true;
      output.hidden = false;
    } catch (error) {
      if (token !== request) return;
      write('access-loading', 'No se pudieron cargar los resultados. Vuelve a seleccionar el apartado para reintentar.');
      console.error(error);
    }
  }

  function changeTown(code, checked, overview = false) {
    if (!data) return;
    if (code && checked) selectedTowns.add(code);
    else if (code) selectedTowns.delete(code);
    else selectedTowns.clear();
    requestedParish = '';
    mapOverview = overview;
    syncSelection();
    render();
  }

  function chooseOnMap(event) {
    if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
    const hit = event.target.closest('[data-town]');
    if (!hit) return;
    event.preventDefault();
    changeTown(hit.dataset.town, !selectedTowns.has(hit.dataset.town), true);
  }

  function restoreLocation() {
    let [id, key] = location.hash.slice(1).split('/');
    if (id === 'cine') id = 'ocio';
    if (id === 'rural') id = key === 'alimentacion' ? 'alimentacion' : 'ocio';
    if (location.hash === '#rural') key = 'restauracion';
    if (id === 'finanzas' || id === 'transporte') {
      key = key || (id === 'finanzas' ? 'oficinas' : 'tren');
      id = 'otros';
    }
    const aliases = {'farmacias-ejemplo': 'farmacias-frontera', 'farmacias-asturias': 'farmacias-frontera',
      'primaria-asturias': 'primaria-frontera'};
    key = aliases[key] || key;
    const query = new URL(location.href).searchParams;
    selectedTowns = new Set((query.get('concejo') || '').split(',').filter(Boolean));
    mapOverview = false;
    requestedParish = query.get('parroquia') || '';
    const requestedFuel = query.get('combustible');
    fuel = fuelModel && Object.hasOwn(fuelModel.fuels, requestedFuel) ? requestedFuel : 'gasolina';
    measure = fuelModel && query.get('medida') === 'coste' ? 'coste' : 'tiempo';
    openArea(areas.find(item => item.id === id) || areas[0], key);
  }

  if (!areas.length) {
    write('access-loading', 'No se ha encontrado el índice de datos de accesibilidad.');
    return;
  }

  for (const item of areas) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.area = item.id;
    button.textContent = item.name;
    button.addEventListener('click', () => openArea(item));
    tabs.append(button);
  }
  if (fuelModel) options(fuelSelect, Object.entries(fuelModel.fuels).map(([key, item]) => [key, item.label]), fuel);
  for (const button of measureButtons) {
    button.addEventListener('click', () => {
      const selection = button.dataset.accessMeasure;
      if (selection === measure && data) return;
      measure = selection;
      openArea(area, indicator.value);
    });
  }
  fuelSelect.addEventListener('change', () => {
    fuel = fuelSelect.value;
    if (data) render();
  });
  indicator.addEventListener('change', render);
  parishSelect.addEventListener('change', () => {
    requestedParish = parishSelect.value;
    mapOverview = false;
    render();
  });
  townList.addEventListener('change', event => changeTown(event.target.value, event.target.checked));
  townSearch.addEventListener('input', filterTownNames);
  byId('access-town-clear').addEventListener('click', () => {
    townSearch.value = '';
    filterTownNames();
    changeTown('');
  });
  byId('access-town-done').addEventListener('click', () => {
    territory.open = false;
    territory.querySelector('summary').focus();
  });
  byId('access-map-overview').addEventListener('click', () => {
    mapOverview = !mapOverview;
    render();
  });
  byId('access-reset').addEventListener('click', () => changeTown(parishSelect.value ? selectedTown() : '', true));
  byId('access-method-button').addEventListener('click', () => method.showModal());
  map.addEventListener('click', chooseOnMap);
  map.addEventListener('keydown', chooseOnMap);
  window.addEventListener('hashchange', restoreLocation);
  restoreLocation();
})();
