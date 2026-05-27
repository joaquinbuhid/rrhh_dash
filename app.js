// ==========================================================================
// APP CORE - DATABASE API INTEGRATION
// ==========================================================================

// Global State
let applicantsList = [];
let filteredList = [];
let selectedApplicant = null;

// Connection State
let dbConnected = false;

// Pagination State
let currentPage = 1;
const rowsPerPage = 7;

// Sorting State
let currentSortColumn = 'fecha_registro';
let currentSortDirection = 'desc'; // Newer first by default

// ==========================================================================
// API CLIENT IMPLEMENTATION
// ==========================================================================

// Check Backend Database Connection Status
async function checkDBStatus() {
  const badge = document.getElementById('db-status-badge');
  const text = document.getElementById('db-status-text');
  
  try {
    const res = await fetch('/api/status');
    if (!res.ok) throw new Error('API offline');
    
    const status = await res.json();
    dbConnected = status.connected;
    
    if (dbConnected) {
      badge.className = 'db-status-badge connected';
      text.textContent = `MySQL: ${status.database}`;
      badge.title = `Conectado exitosamente al esquema ${status.database}`;
    } else {
      badge.className = 'db-status-badge simulation';
      text.textContent = 'Simulación';
      badge.title = 'Corriendo en modo simulación (almacenamiento en memoria del servidor)';
    }
  } catch (err) {
    console.error('Error al consultar estado de la API:', err);
    badge.className = 'db-status-badge simulation';
    text.textContent = 'Sin Servidor';
    badge.title = 'No se pudo contactar al servidor local de desarrollo';
  }
}

// Fetch all applicants from backend API
async function loadApplicantsFromServer() {
  try {
    const res = await fetch('/api/applicants');
    if (!res.ok) throw new Error('No se pudo obtener la lista de postulantes');
    
    applicantsList = await res.json();
    filteredList = [...applicantsList];
    
    // Refresh filter list options dynamically
    initFilterOptions();
    
    // Re-apply filters to table
    applyFilters();
    
    // Refresh metrics & SVG charts
    refreshDashboardVisuals();
    
  } catch (err) {
    console.error('Error cargando postulantes:', err);
    showToast('Error de comunicación con el servidor', 'danger');
  }
}

// Save notes for a specific applicant via backend API
async function saveNotesToServer(id, notesText) {
  try {
    const res = await fetch(`/api/applicants/${id}/notes`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ notas: notesText })
    });
    
    if (!res.ok) throw new Error('Error al actualizar las notas en el servidor');
    
    // Success - updates locally as well
    const app = applicantsList.find(a => a.id_postulante === id);
    if (app) app.notas = notesText;
    
  } catch (err) {
    console.error(err);
    showToast('No se pudieron guardar las notas en el servidor', 'danger');
  }
}

// Submit a new applicant to backend API
async function submitApplicantToServer(newApplicantData) {
  try {
    const res = await fetch('/api/applicants', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(newApplicantData)
    });
    
    if (!res.ok) throw new Error('Error al registrar postulante');
    
    const result = await res.json();
    showToast(`Postulante ${newApplicantData.nombre_apellido} registrado con éxito!`);
    
    // Reload database from server to keep sync
    await loadApplicantsFromServer();
    
    // Redirect to Table View
    navigateToView('applicants-view');
    
  } catch (err) {
    console.error(err);
    showToast('Fallo al subir registro al servidor', 'danger');
  }
}

// ==========================================================================
// HELPERS
// ==========================================================================

// Calculate Age from date string YYYY-MM-DD
function calculateAge(birthdateStr) {
  if (!birthdateStr) return 0;
  const birthDate = new Date(birthdateStr);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

// Format Date YYYY-MM-DD to DD/MM/YYYY
function formatLocalDate(dateStr) {
  if (!dateStr) return '-';
  const cleanDate = dateStr.split('T')[0];
  const parts = cleanDate.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

// Format ISO timestamp to reader-friendly date and time
function formatDateTime(isoString) {
  if (!isoString) return '-';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return formatLocalDate(isoString);
  const dateStr = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${dateStr} a las ${timeStr} hs`;
}

// Check if applicant is fully qualified (Course + Credential active)
function isFullyQualified(app) {
  return app.curso_habilitante_vigente === 'Sí' && app.credencial_vigente === 'Sí';
}

// Toast Notification System
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  let icon = 'fa-check-circle';
  if (type === 'info') icon = 'fa-info-circle';
  if (type === 'danger') icon = 'fa-circle-exclamation';
  if (type === 'warning') icon = 'fa-triangle-exclamation';
  
  toast.innerHTML = `
    <i class="fa-solid ${icon}"></i>
    <span>${message}</span>
  `;
  container.appendChild(toast);
  
  // Slide out after 3.5 seconds
  setTimeout(() => {
    toast.classList.add('out');
    toast.addEventListener('animationend', () => {
      toast.remove();
    });
  }, 3500);
}

// ==========================================================================
// METRICS & SVG CHARTS RENDERERS
// ==========================================================================

function updateKPIs() {
  const total = applicantsList.length;
  
  // KPI 1: Total
  document.getElementById('kpi-total-val').textContent = total;
  
  // KPI 2: Ready for Deployment (Fully qualified)
  const readyApps = applicantsList.filter(isFullyQualified).length;
  document.getElementById('kpi-ready-val').textContent = readyApps;
  const readyPct = total > 0 ? Math.round((readyApps / total) * 100) : 0;
  document.getElementById('kpi-ready-pct').textContent = `${readyPct}% del total`;
  
  // KPI 3: Experience
  const expApps = applicantsList.filter(app => app.exp_seg_privada !== 'Sin experiencia').length;
  document.getElementById('kpi-experience-val').textContent = expApps;
  const expPct = total > 0 ? Math.round((expApps / total) * 100) : 0;
  document.getElementById('kpi-experience-pct').textContent = `${expPct}% con experiencia previa`;
  
  // KPI 4: Monthly Registrations (Last 30 days)
  const currentSimulatedTime = new Date("2026-05-27T17:00:00Z").getTime();
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  const recentApps = applicantsList.filter(app => {
    const regTime = new Date(app.fecha_registro).getTime();
    return (currentSimulatedTime - regTime) < thirtyDaysMs;
  }).length;
  
  document.getElementById('kpi-monthly-val').textContent = recentApps;
}

// Render Residency Bar Chart (Horizontal using SVG)
function renderResidencyChart() {
  const container = document.getElementById('residency-chart-container');
  
  // Calculate frequency
  const counts = {};
  applicantsList.forEach(app => {
    const zone = app.residencia || 'No especificada';
    counts[zone] = (counts[zone] || 0) + 1;
  });
  
  // Sort and take top 5
  const topZones = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
    
  if (topZones.length === 0) {
    container.innerHTML = '<p class="text-muted text-center">Sin datos de residencia disponibles.</p>';
    return;
  }
  
  const maxCount = Math.max(...topZones.map(z => z[1]));
  
  // SVG Config
  const svgWidth = 500;
  const svgHeight = 210;
  const paddingLeft = 140;
  const paddingRight = 40;
  const paddingTop = 10;
  const paddingBottom = 20;
  
  const chartWidth = svgWidth - paddingLeft - paddingRight;
  const chartHeight = svgHeight - paddingTop - paddingBottom;
  const barHeight = 24;
  const barGap = 12;
  
  let barsHTML = '';
  let yLinesHTML = '';
  
  // Gridlines for counts
  const ticks = Math.min(5, maxCount);
  for (let i = 0; i <= ticks; i++) {
    const val = Math.round((i / ticks) * maxCount);
    const x = paddingLeft + (val / maxCount) * chartWidth;
    yLinesHTML += `
      <line x1="${x}" y1="${paddingTop}" x2="${x}" y2="${svgHeight - paddingBottom}" class="svg-grid-line" />
      <text x="${x}" y="${svgHeight - 4}" class="svg-label" text-anchor="middle">${val}</text>
    `;
  }
  
  topZones.forEach((zone, idx) => {
    const name = zone[0];
    const val = zone[1];
    const barWidth = maxCount > 0 ? (val / maxCount) * chartWidth : 0;
    const y = paddingTop + idx * (barHeight + barGap) + 5;
    
    barsHTML += `
      <g class="svg-bar-group">
        <text x="${paddingLeft - 12}" y="${y + barHeight/2 + 4}" class="svg-label" text-anchor="end" font-weight="600">${name}</text>
        <rect x="${paddingLeft}" y="${y}" width="${chartWidth}" height="${barHeight}" class="svg-horizontal-bar-bg" />
        <rect x="${paddingLeft}" y="${y}" width="0" height="${barHeight}" fill="url(#primaryGrad)" class="svg-horizontal-bar">
          <animate attributeName="width" from="0" to="${barWidth}" dur="0.8s" fill="freeze" calcMode="spline" keySplines="0.4 0 0.2 1" keyTimes="0 1" />
        </rect>
        <text x="${paddingLeft + barWidth + 8}" y="${y + barHeight/2 + 4}" class="svg-label" font-weight="bold" fill="white">${val}</text>
      </g>
    `;
  });
  
  container.innerHTML = `
    <svg viewBox="0 0 ${svgWidth} ${svgHeight}" class="svg-chart">
      <defs>
        <linearGradient id="primaryGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#4f46e5" />
          <stop offset="100%" stop-color="#06b6d4" />
        </linearGradient>
      </defs>
      ${yLinesHTML}
      <line x1="${paddingLeft}" y1="${paddingTop}" x2="${paddingLeft}" y2="${svgHeight - paddingBottom}" class="svg-axis-line" />
      ${barsHTML}
    </svg>
  `;
}

// Render Status Donut Chart (Habilitación status)
function renderStatusChart() {
  const container = document.getElementById('status-chart-container');
  const legendContainer = document.getElementById('status-legend');
  
  let fullCount = 0;      // Curso = Sí && Credencial = Sí
  let partialCount = 0;   // Curso = Sí || Credencial = Sí (but not both)
  let noneCount = 0;      // Curso = No && Credencial = No
  
  applicantsList.forEach(app => {
    const curso = app.curso_habilitante_vigente === 'Sí';
    const credencial = app.credencial_vigente === 'Sí';
    
    if (curso && credencial) {
      fullCount++;
    } else if (curso || credencial) {
      partialCount++;
    } else {
      noneCount++;
    }
  });
  
  const total = applicantsList.length;
  
  if (total === 0) {
    container.innerHTML = '<p class="text-muted text-center">Sin datos de habilitación.</p>';
    legendContainer.innerHTML = '';
    return;
  }
  
  const fullPct = Math.round((fullCount / total) * 100);
  const partialPct = Math.round((partialCount / total) * 100);
  const nonePct = Math.round((noneCount / total) * 100);
  
  const radius = 60;
  const circ = 2 * Math.PI * radius;
  
  const fullDash = (fullCount / total) * circ;
  const partialDash = (partialCount / total) * circ;
  const noneDash = (noneCount / total) * circ;
  
  const fullOffset = circ;
  const partialOffset = circ - fullDash;
  const noneOffset = circ - fullDash - partialDash;
  
  container.innerHTML = `
    <svg viewBox="0 0 200 200" class="svg-chart" style="max-width: 200px;">
      <circle cx="100" cy="100" r="${radius}" class="donut-ring" fill="none" />
      
      ${fullCount > 0 ? `
        <circle cx="100" cy="100" r="${radius}" class="donut-segment" 
                stroke="#10b981" 
                stroke-dasharray="${fullDash} ${circ - fullDash}" 
                stroke-dashoffset="${fullOffset}"
                transform="rotate(-90 100 100)">
          <animate attributeName="stroke-dashoffset" from="${circ}" to="${fullOffset}" dur="0.8s" fill="freeze" />
        </circle>
      ` : ''}
      
      ${partialCount > 0 ? `
        <circle cx="100" cy="100" r="${radius}" class="donut-segment" 
                stroke="#f59e0b" 
                stroke-dasharray="${partialDash} ${circ - partialDash}" 
                stroke-dashoffset="${partialOffset}"
                transform="rotate(-90 100 100)">
          <animate attributeName="stroke-dashoffset" from="${circ}" to="${partialOffset}" dur="0.8s" fill="freeze" />
        </circle>
      ` : ''}
      
      ${noneCount > 0 ? `
        <circle cx="100" cy="100" r="${radius}" class="donut-segment" 
                stroke="#ef4444" 
                stroke-dasharray="${noneDash} ${circ - noneDash}" 
                stroke-dashoffset="${noneOffset}"
                transform="rotate(-90 100 100)">
          <animate attributeName="stroke-dashoffset" from="${circ}" to="${noneOffset}" dur="0.8s" fill="freeze" />
        </circle>
      ` : ''}
      
      <g class="donut-center-text">
        <text x="100" y="94" class="donut-center-num">${fullCount}</text>
        <text x="100" y="118" class="donut-center-label">Habilitados</text>
      </g>
    </svg>
  `;
  
  legendContainer.innerHTML = `
    <div class="legend-item">
      <div class="legend-color" style="background-color: var(--success);"></div>
      <span>Habilitado (${fullCount} - ${fullPct}%)</span>
    </div>
    <div class="legend-item">
      <div class="legend-color" style="background-color: var(--warning);"></div>
      <span>Curso o Cred. Pendiente (${partialCount} - ${partialPct}%)</span>
    </div>
    <div class="legend-item">
      <div class="legend-color" style="background-color: var(--danger);"></div>
      <span>Inactivo (${noneCount} - ${nonePct}%)</span>
    </div>
  `;
}

// Render Puestos Postulados Chart
function renderPuestosChart() {
  const container = document.getElementById('puestos-chart-container');
  
  const counts = {
    "Vigilador General": 0,
    "Vigilador de Eventos": 0,
    "Custodio Personal": 0,
    "Custodio Mercadería en Tránsito": 0,
    "Supervisor de Seguridad": 0
  };
  
  applicantsList.forEach(app => {
    const p = app.puesto_postulado;
    if (counts[p] !== undefined) {
      counts[p]++;
    }
  });
  
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const maxVal = Math.max(...entries.map(e => e[1]));
  
  const svgWidth = 600;
  const svgHeight = 180;
  const paddingLeft = 190;
  const paddingRight = 40;
  const chartWidth = svgWidth - paddingLeft - paddingRight;
  
  const barHeight = 18;
  const barGap = 12;
  const startY = 12;
  
  let content = '';
  entries.forEach((item, index) => {
    const puesto = item[0];
    const count = item[1];
    const targetWidth = maxVal > 0 ? (count / maxVal) * chartWidth : 0;
    const y = startY + index * (barHeight + barGap);
    
    const barColor = index === 0 ? '#4f46e5' : index === 1 ? '#3b82f6' : '#64748b';
    
    content += `
      <g>
        <text x="${paddingLeft - 12}" y="${y + barHeight/2 + 4}" class="svg-label" text-anchor="end" font-weight="600">${puesto}</text>
        <rect x="${paddingLeft}" y="${y}" width="${chartWidth}" height="${barHeight}" class="svg-horizontal-bar-bg" />
        <rect x="${paddingLeft}" y="${y}" width="0" height="${barHeight}" fill="${barColor}" rx="3" class="svg-horizontal-bar">
          <animate attributeName="width" from="0" to="${targetWidth}" dur="0.8s" fill="freeze" calcMode="spline" keySplines="0.4 0 0.2 1" keyTimes="0 1" />
        </rect>
        <text x="${paddingLeft + targetWidth + 8}" y="${y + barHeight/2 + 4}" class="svg-label" font-weight="bold" fill="white">${count}</text>
      </g>
    `;
  });
  
  container.innerHTML = `
    <svg viewBox="0 0 ${svgWidth} ${svgHeight}" class="svg-chart">
      ${content}
    </svg>
  `;
}

// Refresh all visualizations
function refreshDashboardVisuals() {
  updateKPIs();
  renderResidencyChart();
  renderStatusChart();
  renderPuestosChart();
  renderRecentApplicants();
}

// Render the 5 most recent applicants in the Dashboard
function renderRecentApplicants() {
  const tbody = document.getElementById('recent-applicants-tbody');
  
  const sorted = [...applicantsList]
    .sort((a, b) => new Date(b.fecha_registro) - new Date(a.fecha_registro))
    .slice(0, 5);
    
  if (sorted.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No hay postulantes registrados en el sistema.</td></tr>';
    return;
  }
  
  tbody.innerHTML = sorted.map(app => {
    const age = calculateAge(app.fecha_nacimiento);
    
    let badgeHTML = '';
    if (isFullyQualified(app)) {
      badgeHTML = `<span class="badge badge-success">Habilitado</span>`;
    } else if (app.curso_habilitante_vigente === 'No' && app.credencial_vigente === 'No') {
      badgeHTML = `<span class="badge badge-danger">Inactivo</span>`;
    } else {
      badgeHTML = `<span class="badge badge-warning">Pendiente</span>`;
    }
    
    return `
      <tr class="clickable-row" data-id="${app.id_postulante}">
        <td>
          <div class="candidate-cell">
            <span class="candidate-name">${app.nombre_apellido}</span>
            <span class="candidate-dni">DNI: ${app.dni}</span>
          </div>
        </td>
        <td>${age} años</td>
        <td>${app.residencia}</td>
        <td><span class="text-muted" style="font-size:12px; font-weight:600;">${app.puesto_postulado}</span></td>
        <td>${badgeHTML}</td>
        <td>
          <button class="btn btn-secondary btn-sm action-view-details" data-id="${app.id_postulante}">
            <i class="fa-solid fa-eye"></i> Ver
          </button>
        </td>
      </tr>
    `;
  }).join('');
  
  tbody.querySelectorAll('.action-view-details').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = parseInt(btn.getAttribute('data-id'));
      openApplicantDrawer(id);
    });
  });
  
  tbody.querySelectorAll('.clickable-row').forEach(row => {
    row.addEventListener('click', () => {
      const id = parseInt(row.getAttribute('data-id'));
      openApplicantDrawer(id);
    });
  });
}

// ==========================================================================
// TABLE AND FILTERS LOGIC (APPLICANTS LIST)
// ==========================================================================

// Populate filter select options dynamically based on current DB
function initFilterOptions() {
  const selectPuesto = document.getElementById('filter-puesto');
  const selectResidencia = document.getElementById('filter-residencia');
  
  // Save selected values to restore them
  const currentPuestoVal = selectPuesto.value;
  const currentResidenciaVal = selectResidencia.value;
  
  selectPuesto.innerHTML = '<option value="ALL">Todos los puestos</option>';
  selectResidencia.innerHTML = '<option value="ALL">Todas las zonas</option>';
  
  const puestos = new Set();
  const residencias = new Set();
  
  applicantsList.forEach(app => {
    if (app.puesto_postulado) puestos.add(app.puesto_postulado);
    if (app.residencia) residencias.add(app.residencia);
  });
  
  Array.from(puestos).sort().forEach(p => {
    selectPuesto.innerHTML += `<option value="${p}">${p}</option>`;
  });
  Array.from(residencias).sort().forEach(r => {
    selectResidencia.innerHTML += `<option value="${r}">${r}</option>`;
  });
  
  // Restore selections
  if (Array.from(puestos).includes(currentPuestoVal)) {
    selectPuesto.value = currentPuestoVal;
  }
  if (Array.from(residencias).includes(currentResidenciaVal)) {
    selectResidencia.value = currentResidenciaVal;
  }
}

// Filter the master list based on filters block & search query
function applyFilters() {
  const searchQuery = document.getElementById('search-input').value.toLowerCase().trim();
  const selectPuesto = document.getElementById('filter-puesto').value;
  const selectResidencia = document.getElementById('filter-residencia').value;
  const selectHabilitacion = document.getElementById('filter-habilitacion').value;
  const selectExperiencia = document.getElementById('filter-experiencia').value;
  
  filteredList = applicantsList.filter(app => {
    const matchesSearch = 
      app.nombre_apellido.toLowerCase().includes(searchQuery) ||
      app.dni.includes(searchQuery) ||
      (app.residencia && app.residencia.toLowerCase().includes(searchQuery)) ||
      (app.email && app.email.toLowerCase().includes(searchQuery));
      
    const matchesPuesto = (selectPuesto === 'ALL') || (app.puesto_postulado === selectPuesto);
    const matchesResidencia = (selectResidencia === 'ALL') || (app.residencia === selectResidencia);
    
    const hasExp = app.exp_seg_privada !== 'Sin experiencia';
    const matchesExperiencia = 
      (selectExperiencia === 'ALL') ||
      (selectExperiencia === 'YES' && hasExp) ||
      (selectExperiencia === 'NO' && !hasExp);
      
    const cursoOk = app.curso_habilitante_vigente === 'Sí';
    const credencialOk = app.credencial_vigente === 'Sí';
    let matchesHabilitacion = true;
    
    if (selectHabilitacion === 'FULL') {
      matchesHabilitacion = cursoOk && credencialOk;
    } else if (selectHabilitacion === 'PARTIAL_CURSO') {
      matchesHabilitacion = cursoOk && !credencialOk;
    } else if (selectHabilitacion === 'PARTIAL_CREDENCIAL') {
      matchesHabilitacion = !cursoOk && credencialOk;
    } else if (selectHabilitacion === 'NONE') {
      matchesHabilitacion = !cursoOk && !credencialOk;
    }
    
    return matchesSearch && matchesPuesto && matchesResidencia && matchesExperiencia && matchesHabilitacion;
  });
  
  sortFilteredData();
  currentPage = 1;
  renderApplicantsTable();
}

// Sort the filtered data array
function sortFilteredData() {
  filteredList.sort((a, b) => {
    let valA = a[currentSortColumn];
    let valB = b[currentSortColumn];
    
    if (currentSortColumn === 'edad') {
      valA = calculateAge(a.fecha_nacimiento);
      valB = calculateAge(b.fecha_nacimiento);
    } else if (currentSortColumn === 'nombre_apellido' || currentSortColumn === 'residencia' || currentSortColumn === 'puesto_postulado') {
      valA = (valA || '').toLowerCase();
      valB = (valB || '').toLowerCase();
    } else if (currentSortColumn === 'exp_seg_privada') {
      const expMap = { 'Sin experiencia': 0, 'Menos de 1 año': 1, '1 a 3 años': 2, 'Más de 3 años': 3 };
      valA = expMap[valA] !== undefined ? expMap[valA] : -1;
      valB = expMap[valB] !== undefined ? expMap[valB] : -1;
    } else if (currentSortColumn === 'fecha_registro') {
      valA = new Date(valA).getTime();
      valB = new Date(valB).getTime();
    }
    
    if (valA < valB) return currentSortDirection === 'asc' ? -1 : 1;
    if (valA > valB) return currentSortDirection === 'asc' ? 1 : -1;
    return 0;
  });
}

// Render Master Data Table
function renderApplicantsTable() {
  const tbody = document.getElementById('applicants-tbody');
  const startEl = document.getElementById('pagination-start');
  const endEl = document.getElementById('pagination-end');
  const totalEl = document.getElementById('pagination-total');
  
  const totalCount = filteredList.length;
  totalEl.textContent = totalCount;
  
  if (totalCount === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted" style="padding: 40px 0;">No se encontraron postulantes con los filtros seleccionados.</td></tr>';
    startEl.textContent = 0;
    endEl.textContent = 0;
    document.getElementById('prev-page-btn').disabled = true;
    document.getElementById('next-page-btn').disabled = true;
    document.getElementById('page-numbers').innerHTML = '';
    return;
  }
  
  const startIdx = (currentPage - 1) * rowsPerPage;
  const endIdx = Math.min(startIdx + rowsPerPage, totalCount);
  
  startEl.textContent = startIdx + 1;
  endEl.textContent = endIdx;
  
  const pagedList = filteredList.slice(startIdx, endIdx);
  
  tbody.innerHTML = pagedList.map(app => {
    const age = calculateAge(app.fecha_nacimiento);
    
    const isExperienced = app.exp_seg_privada !== 'Sin experiencia';
    const expBadge = isExperienced 
      ? `<span class="text-primary-hover" style="font-weight:600;"><i class="fa-solid fa-briefcase text-muted"></i> ${app.exp_seg_privada}</span>`
      : `<span class="text-muted"><i class="fa-regular fa-circle"></i> S/ Exp.</span>`;
      
    let qualHTML = '';
    if (app.curso_habilitante_vigente === 'Sí' && app.credencial_vigente === 'Sí') {
      qualHTML = `<span class="badge badge-success"><i class="fa-solid fa-shield-check"></i> Habilitado</span>`;
    } else if (app.curso_habilitante_vigente === 'No' && app.credencial_vigente === 'No') {
      qualHTML = `<span class="badge badge-danger"><i class="fa-solid fa-shield-xmark"></i> Inactivo</span>`;
    } else {
      const items = [];
      if (app.curso_habilitante_vigente === 'Sí') items.push('Curso OK');
      if (app.credencial_vigente === 'Sí') items.push('Cred. OK');
      qualHTML = `
        <div class="status-badge-compact">
          <span class="badge badge-warning" style="font-size:10px;">${items.join(' / ')}</span>
        </div>
      `;
    }
    
    return `
      <tr class="clickable-row" data-id="${app.id_postulante}">
        <td>
          <div class="candidate-cell">
            <span class="candidate-name">${app.nombre_apellido}</span>
            <span class="candidate-dni">DNI: ${app.dni}</span>
          </div>
        </td>
        <td>${age} años</td>
        <td><i class="fa-solid fa-location-dot text-muted" style="font-size:12px; margin-right:4px;"></i> ${app.residencia}</td>
        <td><span style="font-weight: 500;">${app.puesto_postulado}</span></td>
        <td>${qualHTML}</td>
        <td>${expBadge}</td>
        <td class="text-right">
          <div style="display:flex; justify-content:flex-end; gap:8px;">
            <a href="tel:${app.tel_contacto.replace(/\s+/g, '')}" class="btn btn-secondary btn-icon btn-sm action-tel" title="Llamar" data-id="${app.id_postulante}">
              <i class="fa-solid fa-phone" style="font-size:12px;"></i>
            </a>
            <button class="btn btn-primary btn-sm action-table-view" data-id="${app.id_postulante}">
              <i class="fa-solid fa-folder-open"></i> Perfil
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
  
  tbody.querySelectorAll('.action-table-view').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = parseInt(btn.getAttribute('data-id'));
      openApplicantDrawer(id);
    });
  });
  
  tbody.querySelectorAll('.action-tel').forEach(link => {
    link.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  });
  
  tbody.querySelectorAll('.clickable-row').forEach(row => {
    row.addEventListener('click', () => {
      const id = parseInt(row.getAttribute('data-id'));
      openApplicantDrawer(id);
    });
  });
  
  const totalPages = Math.ceil(totalCount / rowsPerPage);
  document.getElementById('prev-page-btn').disabled = (currentPage === 1);
  document.getElementById('next-page-btn').disabled = (currentPage === totalPages);
  
  let pagesHTML = '';
  const maxPageButtons = 5;
  let startPage = Math.max(1, currentPage - 2);
  let endPage = Math.min(totalPages, startPage + maxPageButtons - 1);
  
  if (endPage - startPage < maxPageButtons - 1) {
    startPage = Math.max(1, endPage - maxPageButtons + 1);
  }
  
  for (let i = startPage; i <= endPage; i++) {
    pagesHTML += `
      <button class="btn-page-number ${i === currentPage ? 'active' : ''}" data-page="${i}">
        ${i}
      </button>
    `;
  }
  
  const pageContainer = document.getElementById('page-numbers');
  pageContainer.innerHTML = pagesHTML;
  
  pageContainer.querySelectorAll('.btn-page-number').forEach(btn => {
    btn.addEventListener('click', () => {
      currentPage = parseInt(btn.getAttribute('data-page'));
      renderApplicantsTable();
    });
  });
}

// Clear Search Input and Filter selectors
function clearFilters() {
  document.getElementById('search-input').value = '';
  document.getElementById('filter-puesto').value = 'ALL';
  document.getElementById('filter-residencia').value = 'ALL';
  document.getElementById('filter-habilitacion').value = 'ALL';
  document.getElementById('filter-experiencia').value = 'ALL';
  
  applyFilters();
  showToast('Filtros restablecidos', 'info');
}

// Handles table header sorting
function handleSort(colName) {
  const headers = document.querySelectorAll('#applicants-table th');
  headers.forEach(h => {
    const icon = h.querySelector('i');
    if (icon) icon.className = 'fa-solid fa-sort';
  });
  
  if (currentSortColumn === colName) {
    currentSortDirection = currentSortDirection === 'asc' ? 'desc' : 'asc';
  } else {
    currentSortColumn = colName;
    currentSortDirection = 'asc';
  }
  
  const sortedHeader = document.querySelector(`#applicants-table th[data-sort="${colName}"]`);
  if (sortedHeader) {
    const icon = sortedHeader.querySelector('i');
    icon.className = currentSortDirection === 'asc' ? 'fa-solid fa-sort-up' : 'fa-solid fa-sort-down';
  }
  
  sortFilteredData();
  currentPage = 1;
  renderApplicantsTable();
}

// ==========================================================================
// DRAWER DETAILS & LOGIC (VIEW APPLICANT DRAWER)
// ==========================================================================

function openApplicantDrawer(id) {
  const applicant = applicantsList.find(a => a.id_postulante === id);
  if (!applicant) return;
  
  selectedApplicant = applicant;
  
  document.getElementById('drawer-id-val').textContent = `#${applicant.id_postulante}`;
  document.getElementById('drawer-name').textContent = applicant.nombre_apellido;
  document.getElementById('drawer-job-title').textContent = applicant.puesto_postulado;
  document.getElementById('drawer-reg-date').textContent = formatDateTime(applicant.fecha_registro);
  
  const initials = applicant.nombre_apellido
    .split(' ')
    .slice(0, 2)
    .map(name => name[0])
    .join('')
    .toUpperCase();
  document.getElementById('drawer-avatar-initials').textContent = initials;
  
  const headerBadge = document.getElementById('drawer-header-badge');
  const courseOk = applicant.curso_habilitante_vigente === 'Sí';
  const credencialOk = applicant.credencial_vigente === 'Sí';
  
  if (courseOk && credencialOk) {
    headerBadge.textContent = 'HABILITADO COMPLETAMENTE';
    headerBadge.className = 'drawer-badge-indicator badge-success';
  } else if (!courseOk && !credencialOk) {
    headerBadge.textContent = 'SIN HABILITAR / INACTIVO';
    headerBadge.className = 'drawer-badge-indicator badge-danger';
  } else {
    headerBadge.textContent = 'HABILITACIÓN PENDIENTE';
    headerBadge.className = 'drawer-badge-indicator badge-warning';
  }
  
  const courseLabel = document.getElementById('drawer-status-curso');
  courseLabel.textContent = courseOk ? 'Vigente' : 'No Vigente / Inactivo';
  courseLabel.className = `status-val badge ${courseOk ? 'badge-success' : 'badge-danger'}`;
  
  const credLabel = document.getElementById('drawer-status-credencial');
  credLabel.textContent = credencialOk ? 'Vigente' : 'No Vigente / Inactiva';
  credLabel.className = `status-val badge ${credencialOk ? 'badge-success' : 'badge-danger'}`;
  
  document.getElementById('drawer-phone').textContent = applicant.tel_contacto;
  document.getElementById('drawer-email').textContent = applicant.email;
  
  const formattedPhone = applicant.tel_contacto.replace(/[^0-9+]/g, '');
  document.getElementById('action-call').href = `tel:${formattedPhone}`;
  document.getElementById('action-whatsapp').href = `https://wa.me/549${formattedPhone}`;
  document.getElementById('action-email').href = `mailto:${applicant.email}?subject=Postulación%20Vigilador%20Seguridad`;
  
  document.getElementById('drawer-dni').textContent = applicant.dni;
  document.getElementById('drawer-residencia').textContent = applicant.residencia;
  document.getElementById('drawer-birthdate').textContent = formatLocalDate(applicant.fecha_nacimiento);
  document.getElementById('drawer-age').textContent = `${calculateAge(applicant.fecha_nacimiento)} años`;
  
  document.getElementById('drawer-availability').textContent = applicant.dispon_horaria;
  document.getElementById('drawer-experience').textContent = applicant.exp_seg_privada;
  
  const cvLink = document.getElementById('drawer-cv-link');
  if (applicant.url_cv) {
    cvLink.href = applicant.url_cv;
    cvLink.innerHTML = '<i class="fa-solid fa-file-pdf"></i> Ver CV Digital';
    cvLink.classList.remove('disabled');
    cvLink.style.pointerEvents = 'auto';
    cvLink.style.opacity = '1';
  } else {
    cvLink.href = '#';
    cvLink.innerHTML = '<i class="fa-solid fa-file-excel"></i> Sin CV Adjunto';
    cvLink.style.pointerEvents = 'none';
    cvLink.style.opacity = '0.5';
  }
  
  document.getElementById('drawer-notes').value = applicant.notas || '';
  
  document.getElementById('details-drawer-overlay').classList.add('active');
  document.getElementById('details-drawer').classList.add('active');
}

function closeApplicantDrawer() {
  selectedApplicant = null;
  document.getElementById('details-drawer-overlay').classList.remove('active');
  document.getElementById('details-drawer').classList.remove('active');
}

// Debounce timer for auto-save notes
let notesSaveTimeout = null;

function handleNotesSave(e) {
  if (!selectedApplicant) return;
  
  const notesText = e.target.value;
  selectedApplicant.notas = notesText;
  
  // Local cache update in applicantsList
  const app = applicantsList.find(a => a.id_postulante === selectedApplicant.id_postulante);
  if (app) app.notas = notesText;
  
  // Debounce API call to prevent flooding the server on every keystroke
  clearTimeout(notesSaveTimeout);
  notesSaveTimeout = setTimeout(() => {
    saveNotesToServer(selectedApplicant.id_postulante, notesText);
  }, 600); // Wait 600ms of inactivity before pushing to server
}

// ==========================================================================
// FORM SUBMISSION (NEW RECORD CREATION)
// ==========================================================================

function handleFormSubmit(e) {
  e.preventDefault();
  
  const nombre = document.getElementById('form-nombre').value.trim();
  const dni = document.getElementById('form-dni').value.trim();
  const nacimiento = document.getElementById('form-nacimiento').value;
  const residencia = document.getElementById('form-residencia').value.trim();
  const tel = document.getElementById('form-tel').value.trim();
  const email = document.getElementById('form-email').value.trim();
  const puesto = document.getElementById('form-puesto').value;
  const experiencia = document.getElementById('form-experiencia').value;
  const curso = document.getElementById('form-curso').value;
  const credencial = document.getElementById('form-credencial').value;
  const disponibilidad = document.getElementById('form-disponibilidad').value;
  const cvUrl = document.getElementById('form-cv').value.trim();
  
  if (!nombre || !dni || !nacimiento || !residencia || !tel || !email || !puesto || !experiencia) {
    showToast('Por favor, rellene todos los campos obligatorios.', 'danger');
    return;
  }
  
  const newApplicant = {
    nombre_apellido: nombre,
    dni: dni,
    tel_contacto: tel,
    email: email,
    fecha_nacimiento: nacimiento,
    residencia: residencia,
    exp_seg_privada: experiencia,
    curso_habilitante_vigente: curso,
    dispon_horaria: disponibilidad,
    puesto_postulado: puesto,
    url_cv: cvUrl || "https://ejemplo-cv.pdf",
    credencial_vigente: credencial,
    notas: ""
  };
  
  // Submit to Server API
  submitApplicantToServer(newApplicant);
  
  // Reset Form
  document.getElementById('new-applicant-form').reset();
}

// ==========================================================================
// VIEWS & TABS SWITCHING
// ==========================================================================

function navigateToView(targetId) {
  const navLinks = document.querySelectorAll('.nav-link');
  navLinks.forEach(link => {
    if (link.getAttribute('data-target') === targetId) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });
  
  const pageViews = document.querySelectorAll('.page-view');
  pageViews.forEach(view => {
    if (view.id === targetId) {
      view.classList.add('active');
    } else {
      view.classList.remove('active');
    }
  });
  
  const title = document.getElementById('page-title-header');
  const subtitle = document.getElementById('page-subtitle-header');
  
  if (targetId === 'dashboard-view') {
    title.textContent = 'Panel de Estadísticas';
    subtitle.textContent = 'Resumen ejecutivo y control de postulaciones de vigiladores.';
    refreshDashboardVisuals();
  } else if (targetId === 'applicants-view') {
    title.textContent = 'Postulantes Activos';
    subtitle.textContent = 'Administración completa de los registros ingresados al sistema.';
    applyFilters();
  } else if (targetId === 'add-view') {
    title.textContent = 'Nuevo Registro';
    subtitle.textContent = 'Ingrese manualmente un nuevo postulante a la base de datos local.';
  }
}

// Set initial current date in top-header
function setHeaderDate() {
  const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  
  const now = new Date();
  const dayName = days[now.getDay()];
  const day = now.getDate();
  const monthName = months[now.getMonth()];
  const year = now.getFullYear();
  
  document.getElementById('current-date').innerHTML = `<i class="fa-regular fa-calendar-days"></i> ${dayName}, ${day} de ${monthName} de ${year}`;
}

// ==========================================================================
// INITIALIZATION / LISTENERS SETUP
// ==========================================================================

document.addEventListener('DOMContentLoaded', async () => {
  // Set initial Date
  setHeaderDate();
  
  // Verify Database Connection Status
  await checkDBStatus();
  
  // Load initial applicants from Server API
  await loadApplicantsFromServer();
  
  // --- Navigation Tab Bindings ---
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const target = link.getAttribute('data-target');
      navigateToView(target);
    });
  });
  
  // Quick redirect links
  document.getElementById('quick-add-btn').addEventListener('click', () => {
    navigateToView('add-view');
  });
  document.getElementById('view-all-from-dashboard').addEventListener('click', () => {
    navigateToView('applicants-view');
  });
  document.getElementById('form-cancel-btn').addEventListener('click', () => {
    navigateToView('applicants-view');
  });
  
  // --- Filters Event Bindings ---
  document.getElementById('search-input').addEventListener('input', applyFilters);
  document.getElementById('filter-puesto').addEventListener('change', applyFilters);
  document.getElementById('filter-residencia').addEventListener('change', applyFilters);
  document.getElementById('filter-habilitacion').addEventListener('change', applyFilters);
  document.getElementById('filter-experiencia').addEventListener('change', applyFilters);
  document.getElementById('clear-filters-btn').addEventListener('click', clearFilters);
  
  // --- Table Header Sorting Bindings ---
  document.querySelectorAll('#applicants-table th.sortable').forEach(th => {
    th.addEventListener('click', () => {
      const col = th.getAttribute('data-sort');
      handleSort(col);
    });
  });
  
  // --- Table Pagination Buttons ---
  document.getElementById('prev-page-btn').addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage--;
      renderApplicantsTable();
    }
  });
  document.getElementById('next-page-btn').addEventListener('click', () => {
    const totalPages = Math.ceil(filteredList.length / rowsPerPage);
    if (currentPage < totalPages) {
      currentPage++;
      renderApplicantsTable();
    }
  });
  
  // --- Form submission ---
  document.getElementById('new-applicant-form').addEventListener('submit', handleFormSubmit);
  
  // --- Drawer Detail Actions ---
  document.getElementById('close-drawer-btn').addEventListener('click', closeApplicantDrawer);
  document.getElementById('details-drawer-overlay').addEventListener('click', closeApplicantDrawer);
  
  // Debounced Notes Autosave
  document.getElementById('drawer-notes').addEventListener('input', handleNotesSave);
  
  // Periodically check server connection status (every 20 seconds)
  setInterval(checkDBStatus, 20000);
});
