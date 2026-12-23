// =========================================================================
// ARCHIVO: admin.js (PARTE 1: PARÁMETROS, VOLUNTARIOS Y FORMULARIO UNIFICADO)
// =========================================================================
import { db as supabase } from './supabase-config.js';
import './admin-closed.js';

export async function cargarConfiguracionesGlobalesForm() {
    const txtToken = document.getElementById('cfg-token-global');
    const txtVersion = document.getElementById('cfg-version-minima');
    if (!txtToken || !txtVersion) return;

    try {
        const { data, error } = await supabase.from('configuraciones').select('*');
        if (error) throw error;
        data.forEach(param => {
            if (param.clave === 'token_global_acceso') txtToken.value = param.valor;
            if (param.clave === 'version_minima') txtVersion.value = param.valor;
        });
    } catch (err) {
        console.error("Error al poblar formulario técnico:", err.message);
    }
}

export function initAdminFormListeners() {
    const adminId = window.usuario_id || new URLSearchParams(window.location.search).get('admin_id');

    const formConfig = document.getElementById('form-configuraciones-globales');
    if (formConfig) {
        formConfig.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = formConfig.querySelector('button[type="submit"]');
            btn.disabled = true;
            btn.innerText = 'Guardando...';

            const nuevoToken = document.getElementById('cfg-token-global').value.trim();
            const nuevaVersion = document.getElementById('cfg-version-minima').value.trim();

            try {
                const res = await fetch(`${supabase.functionsUrl}/admin-update-config-ts`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        admin_id: adminId,
                        token_global_acceso: nuevoToken,
                        version_minima: nuevaVersion
                    })
                });
                const rJson = await res.json();
                if (!res.ok) throw new Error(rJson.error || 'Error al actualizar configuración.');

                localStorage.setItem("token_global_aprobado", nuevoToken.toUpperCase());
                alert('Parámetros globales actualizados con éxito.');
            } catch (err) {
                alert(`Error al guardar: ${err.message}`);
            } finally {
                btn.disabled = false;
                btn.innerText = 'Guardar';
            }
        });
    }

    const formUsuario = document.getElementById('form-nuevo-usuario');
    if (formUsuario) {
        formUsuario.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = formUsuario.querySelector('button[type="submit"]');
            btn.disabled = true;
            btn.innerText = 'Registrando...';

            const nombre = document.getElementById('usuario-nombre').value.trim();
            const codigo = document.getElementById('usuario-codigo').value.trim().toUpperCase();
            const telefono = document.getElementById('usuario-telefono').value.trim();
            const diaVal = document.getElementById('usuario-cumple-dia')?.value;
            const mesVal = document.getElementById('usuario-cumple-mes')?.value;
            const cumple_dia = diaVal ? parseInt(diaVal, 10) : null;
            const cumple_mes = mesVal ? parseInt(mesVal, 10) : null;

            try {
                const response = await fetch(`${supabase.functionsUrl}/admin-create-user-ts`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ admin_id: adminId, nombre, codigo_voluntario: codigo, telefono, cumple_dia, cumple_mes })
                });
                const resultado = await response.json();
                if (!response.ok) throw new Error(resultado.error || 'Error en el microservicio.');
                formUsuario.reset();
                alert('Voluntario registrado con éxito.');
                cargarUsuariosAdmin();
            } catch (err) {
                alert(`No se pudo registrar: ${err.message}`);
            } finally {
                btn.disabled = false;
                btn.innerText = 'Registrar';
            }
        });
    }

    const formEmergencias = document.getElementById('form-emergencias');
    if (formEmergencias) {
        formEmergencias.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(formEmergencias);
            const titulo = fd.get('titulo');
            const nivel = fd.get('nivel');

            await crearElementoEdge({ tipo: 'emergencias', values: { titulo, nivel } }, formEmergencias);

            fetch(`${supabase.functionsUrl}/send-push-emergencia-ts`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ titulo, nivel, admin_id: adminId })
            }).catch(err => console.warn("Aviso Push no enviado:", err));
        });
    }

    const formServicios = document.getElementById('form-servicios-unificado');
    if (formServicios) {
        formServicios.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(formServicios);
            const mapaTablas = { OPR: 'operativos', NRP: 'preventivos', FRM: 'formaciones' };
            const tablaDestino = mapaTablas[fd.get('tipo_servicio')] || 'operativos';
            await crearElementoEdge({
                tipo: tablaDestino,
                values: {
                    titulo: fd.get('titulo'),
                    lugar: fd.get('lugar'),
                    fecha: fd.get('fecha'),
                    descripcion: fd.get('descripcion')
                }
            }, formServicios);
        });
    }

    const formHorasAdmin = document.getElementById('form-horas-admin');
    if (formHorasAdmin) {
        formHorasAdmin.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = formHorasAdmin.querySelector('button[type="submit"]');
            const usuario_id = document.getElementById('adm-horas-usuario').value;
            const horas = parseFloat(document.getElementById('adm-horas-cantidad').value);
            const concepto = document.getElementById('adm-horas-concepto').value.trim();
            if (!usuario_id || isNaN(horas) || horas <= 0) return;

            btn.disabled = true;
            btn.innerText = 'Guardando...';
            try {
                const anioActual = new Date().getFullYear();
                const eventoId = concepto ? `ADM-${concepto.slice(0, 25)}-${Date.now()}` : `ADM-${Date.now()}`;
                const res = await fetch(`${supabase.functionsUrl}/admin-create-horas-ts`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ usuario_id, evento_id: eventoId, tipo: 'ADM', horas, año: anioActual })
                });
                const rJson = await res.json();
                if (!res.ok) throw new Error(rJson.error || 'Error al registrar horas.');
                formHorasAdmin.reset();
                alert(`Se han sumado ${horas}h de administración correctamente.`);
                await cargarHorasAdmin(anioActual);
            } catch (err) {
                alert(`Error: ${err.message}`);
            } finally {
                btn.disabled = false;
                btn.innerText = '+ Horas Admin';
            }
        });
    }
}

// =========================================================================
// ARCHIVO: admin.js (PARTE 2: CREACIÓN EDGE, USUARIOS Y CONSULTA EVENTOS)
// =========================================================================
async function crearElementoEdge(payload, formulario) {
    const adminId = window.usuario_id || new URLSearchParams(window.location.search).get('admin_id');
    const btn = formulario.querySelector('button[type="submit"]');
    btn.disabled = true;

    try {
        const res = await fetch(`${supabase.functionsUrl}/admin-create-element-ts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ admin_id: adminId, ...payload })
        });
        const rJson = await res.json();
        if (!res.ok) throw new Error(rJson.error || 'Error al impactar el microservicio.');
        formulario.reset();
        await cargarTodosLosEventosEdge();
    } catch (err) {
        alert(err.message);
    } finally {
        btn.disabled = false;
    }
}

export async function cargarUsuariosAdmin() {
    const contenedor = document.getElementById('contenedor-usuarios-admin');
    if (!contenedor) return;

    const uIdActivo = String(window.usuario_id || '');
    contenedor.innerHTML = `<p style="padding:15px; color:#4b5563;">Consultando voluntarios...</p>`;

    try {
        const res = await fetch(`${supabase.functionsUrl}/admin-list-users-ts?admin_id=${uIdActivo}`);
        if (!res.ok) throw new Error('Error al conectar con el servidor de usuarios.');

        const { data } = await res.json();
        const usuarios = data || [];
        if (usuarios.length === 0) {
            contenedor.innerHTML = `<p style="padding:15px; color:#6b7280;">No existen voluntarios registrados.</p>`;
            return;
        }

        const meses = ['', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        const filas = usuarios.map(user => {
            const esMismoUsuario = String(user.id) === uIdActivo;
            const codigoVisible = esMismoUsuario
                ? `<span style="background:#e0f2fe; color:#0369a1; padding:2px 6px; border-radius:4px; font-family:monospace;">${escapeHTML(user.codigo_voluntario || '-')}</span>`
                : `<span style="color:#9ca3af; letter-spacing:2px;">••••••</span>`;
            const cumpleTxt = (user.cumple_dia && user.cumple_mes)
                ? `🎂 ${user.cumple_dia} ${meses[Number(user.cumple_mes)] || user.cumple_mes}`
                : '-';

            return `<tr style="border-bottom:1px solid #e5e7eb;">
                <td style="padding:10px; font-weight:bold;">${codigoVisible}</td>
                <td style="padding:10px; color:#1f2937;">${escapeHTML(user.nombre)}</td>
                <td style="padding:10px; color:#4b5563;">${escapeHTML(user.telefono || '-')}</td>
                <td style="padding:10px; color:#4b5563; white-space:nowrap;">${cumpleTxt}</td>
            </tr>`;
        }).join('');

        contenedor.innerHTML = `<div style="overflow-x:auto;"><table style="width:100%; border-collapse:collapse; font-family:sans-serif; text-align:left; font-size:14px;">
            <thead><tr style="background:#f3f4f6; border-bottom:1px solid #e5e7eb;">
                <th style="padding:10px;">Código</th><th style="padding:10px;">Nombre</th><th style="padding:10px;">Teléfono</th><th style="padding:10px;">Cumpleaños</th>
            </tr></thead><tbody>${filas}</tbody></table></div>`;
    } catch (err) {
        contenedor.innerHTML = `<p style="padding:15px; color:#dc2626; font-weight:bold;">${err.message}</p>`;
    }
}

let cacheHorasExport = { anio: new Date().getFullYear(), filas: [] };

export async function cargarHorasAdmin(anioSeleccionado = null) {
    const contenedor = document.getElementById('contenedor-horas-admin');
    if (!contenedor) return;

    const anioActual = new Date().getFullYear();
    contenedor.innerHTML = `<p style="padding:15px; color:#4b5563;">Calculando horas...</p>`;

    try {
        const [resUsers, resHoras] = await Promise.all([
            supabase.from('usuarios').select('id, nombre, codigo_voluntario').order('nombre', { ascending: true }),
            supabase.from('horas').select('usuario_id, tipo, horas, "año"')
        ]);
        if (resUsers.error) throw resUsers.error;
        if (resHoras.error) throw resHoras.error;

        const selVol = document.getElementById('adm-horas-usuario');
        if (selVol) {
            selVol.innerHTML = `<option value="">Selecciona voluntario...</option>` +
                (resUsers.data || []).map(u => `<option value="${u.id}">${escapeHTML(u.nombre)} (${escapeHTML(u.codigo_voluntario || '-')})</option>`).join('');
        }

        const todasHoras = resHoras.data || [];
        const aniosSet = new Set([anioActual, ...todasHoras.map(r => Number(r['año'])).filter(Boolean)]);
        const aniosOrdenados = Array.from(aniosSet).sort((a, b) => b - a);
        const anioFiltro = anioSeleccionado ? Number(anioSeleccionado) : aniosOrdenados[0];

        const horasAnio = todasHoras.filter(r => Number(r['año']) === anioFiltro);
        const fmt = n => (Number.isInteger(n) ? n : Number(n.toFixed(2)));

        cacheHorasExport = {
            anio: anioFiltro,
            filas: (resUsers.data || []).map(u => {
                const regs = horasAnio.filter(h => String(h.usuario_id) === String(u.id));
                const sumarTipo = t => regs.filter(r => String(r.tipo).trim().toUpperCase() === t).reduce((s, r) => s + (parseFloat(r.horas) || 0), 0);
                const opr = sumarTipo('OPR'), nrp = sumarTipo('NRP'), frm = sumarTipo('FRM'), emr = sumarTipo('EMR'), adm = sumarTipo('ADM');
                const total = regs.reduce((s, r) => s + (parseFloat(r.horas) || 0), 0);
                return { codigo: u.codigo_voluntario || '-', nombre: u.nombre, servicios: regs.length, opr: fmt(opr), nrp: fmt(nrp), frm: fmt(frm), emr: fmt(emr), adm: fmt(adm), total: fmt(total) };
            })
        };

        const opcionesAnio = aniosOrdenados.map(a => `<option value="${a}" ${a === anioFiltro ? 'selected' : ''}>Año ${a}</option>`).join('');
        const filasHTML = cacheHorasExport.filas.map(f => `<tr style="border-bottom:1px solid #e5e7eb;">
            <td style="padding:8px; color:#1f2937; font-weight:500;">${escapeHTML(f.nombre)}</td>
            <td style="padding:8px; text-align:center; color:#6b7280;">${f.servicios}</td>
            <td style="padding:8px; text-align:right; color:#0284c7;">${f.opr}h</td>
            <td style="padding:8px; text-align:right; color:#b45309;">${f.nrp}h</td>
            <td style="padding:8px; text-align:right; color:#059669;">${f.frm}h</td>
            <td style="padding:8px; text-align:right; color:#dc2626;">${f.emr}h</td>
            <td style="padding:8px; text-align:right; color:#059669;">${f.adm}h</td>
            <td style="padding:8px; text-align:right; font-weight:bold; color:#7c3aed;">${f.total}h</td>
        </tr>`).join('');

        contenedor.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
                <select id="select-anio-horas" style="padding:6px 10px; border:1px solid #d1d5db; border-radius:6px; font-weight:bold; background:#fff;">${opcionesAnio}</select>
                <button id="btn-exportar-horas-csv" type="button" style="padding:6px 12px; background:#059669; color:#fff; border:none; border-radius:6px; font-weight:bold; cursor:pointer; font-size:13px;">📥 Exportar CSV (${anioFiltro})</button>
            </div>
            <div style="overflow-x:auto;">
                <table style="width:100%; border-collapse:collapse; font-family:sans-serif; text-align:left; font-size:13px;">
                    <thead><tr style="background:#f3f4f6; border-bottom:1px solid #e5e7eb;">
                        <th style="padding:8px;">Voluntario</th><th style="padding:8px; text-align:center;">Act.</th>
                        <th style="padding:8px; text-align:right;">OPR</th><th style="padding:8px; text-align:right;">NRP</th>
                        <th style="padding:8px; text-align:right;">FRM</th><th style="padding:8px; text-align:right;">EMR</th>
                        <th style="padding:8px; text-align:right;">ADM</th><th style="padding:8px; text-align:right;">Total</th>
                    </tr></thead><tbody>${filasHTML}</tbody>
                </table>
            </div>`;

        document.getElementById('select-anio-horas')?.addEventListener('change', e => cargarHorasAdmin(e.target.value));
        document.getElementById('btn-exportar-horas-csv')?.addEventListener('click', exportarHorasCSV);
    } catch (err) {
        contenedor.innerHTML = `<p style="padding:15px; color:#dc2626;">Error al cargar horas: ${err.message}</p>`;
    }
}

function exportarHorasCSV() {
    const { anio, filas } = cacheHorasExport;
    const cabecera = ['Codigo', 'Voluntario', 'Actividades', 'Horas OPR', 'Horas NRP', 'Horas FRM', 'Horas EMR', 'Horas ADM', `Total Horas ${anio}`];
    const lineas = filas.map(f => [
        `"${String(f.codigo).replace(/"/g, '""')}"`,
        `"${String(f.nombre).replace(/"/g, '""')}"`,
        f.servicios,
        String(f.opr).replace('.', ','),
        String(f.nrp).replace('.', ','),
        String(f.frm).replace('.', ','),
        String(f.emr).replace('.', ','),
        String(f.adm).replace('.', ','),
        String(f.total).replace('.', ',')
    ].join(';'));

    const csv = '\uFEFF' + [cabecera.join(';'), ...lineas].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AVPCEA_Horas_${anio}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

export async function cargarRolesAdmin() {
    const contenedor = document.getElementById('contenedor-roles-admin');
    if (!contenedor) return;

    contenedor.innerHTML = `<p style="padding:15px; color:#4b5563;">Cargando permisos de dispositivos...</p>`;

    try {
        const [resUsers, resDisp] = await Promise.all([
            supabase.from('usuarios').select('id, nombre').order('nombre', { ascending: true }),
            supabase.from('dispositivos').select('id, rol')
        ]);
        if (resUsers.error) throw resUsers.error;
        if (resDisp.error) throw resDisp.error;

        const mapaRoles = {};
        (resDisp.data || []).forEach(d => { mapaRoles[String(d.id)] = d.rol || 'voluntario'; });

        const filas = (resUsers.data || []).map(u => {
            const rolActual = mapaRoles[String(u.id)] || 'voluntario';
            return `<tr style="border-bottom:1px solid #e5e7eb;">
                <td style="padding:10px; color:#1f2937; font-weight:500;">${escapeHTML(u.nombre)}</td>
                <td style="padding:10px; text-align:right;">
                    <select class="select-rol-usuario" data-uid="${u.id}" style="padding:6px; border:1px solid #ccc; border-radius:4px; font-weight:bold; background:#fff;">
                        <option value="voluntario" ${rolActual === 'voluntario' ? 'selected' : ''}>Voluntario</option>
                        <option value="admin" ${rolActual === 'admin' ? 'selected' : ''}>Admin</option>
                        <option value="superadmin" ${rolActual === 'superadmin' ? 'selected' : ''}>Superadmin</option>
                    </select>
                </td>
            </tr>`;
        }).join('');

        contenedor.innerHTML = `<table style="width:100%; border-collapse:collapse; font-family:sans-serif; text-align:left; font-size:14px;">
            <thead><tr style="background:#f3f4f6; border-bottom:1px solid #e5e7eb;">
                <th style="padding:10px;">Voluntario</th><th style="padding:10px; text-align:right;">Rol Asignado</th>
            </tr></thead><tbody>${filas}</tbody></table>`;

        contenedor.querySelectorAll('.select-rol-usuario').forEach(sel => {
            sel.addEventListener('change', async (e) => {
                const targetId = e.target.getAttribute('data-uid');
                const nuevoRol = e.target.value;
                e.target.disabled = true;
                try {
                    const { error } = await supabase.from('dispositivos').upsert({ id: targetId, rol: nuevoRol }, { onConflict: 'id' });
                    if (error) throw error;
                    alert(`Rol actualizado a "${nuevoRol}".`);
                } catch (err) {
                    alert(`Error al actualizar rol: ${err.message}`);
                } finally {
                    e.target.disabled = false;
                }
            });
        });
    } catch (err) {
        contenedor.innerHTML = `<p style="padding:15px; color:#dc2626;">Error al cargar roles: ${err.message}</p>`;
    }
}

window.cargarTodosLosEventosEdge = cargarTodosLosEventosEdge;

export async function cargarTodosLosEventosEdge() {
    const cEmergencias = document.getElementById('contenedor-listado-emergencias');
    const cServicios = document.getElementById('contenedor-listado-servicios');
    if (!cEmergencias || !cServicios) return;

    const adminId = window.usuario_id || new URLSearchParams(window.location.search).get('admin_id');

    try {
        const [resEventos, resSus, resUsuarios, resHoras] = await Promise.all([
            fetch(`${supabase.functionsUrl}/admin-list-elements-ts?admin_id=${adminId}`),
            supabase.from('suscripciones').select('usuario_id, evento_id, tipo'),
            supabase.from('usuarios').select('id, nombre'),
            supabase.from('horas').select('evento_id, tipo')
        ]);

        if (!resEventos.ok) throw new Error('Error al listar catálogo unificado.');
        const { data } = await resEventos.json();
        renderizarEventosAdmin(cEmergencias, cServicios, data || [], resSus.data || [], resUsuarios.data || [], resHoras.data || []);
    } catch (err) {
        console.error("Error al actualizar vistas de eventos:", err);
    }
}

// =========================================================================
// ARCHIVO: admin.js (PARTE 3A: ORDEN POR FECHA Y CIERRE AL FINAL)
// =========================================================================
function renderizarEventosAdmin(cEmergencias, cServicios, lista, suscripciones, usuarios, horasRegistradas) {
    const traductorTipoBD = { 'emergencias': 'EMR', 'operativos': 'OPR', 'preventivos': 'NRP', 'formaciones': 'FRM' };
    const mapaTabla = { 'EMR': 'emergencias', 'OPR': 'operativos', 'NRP': 'preventivos', 'FRM': 'formaciones' };
    const estilosPorTipo = {
        'EMR': { color: '#dc2626', badge: '🚨 EMERGENCIA' },
        'OPR': { color: '#0284c7', badge: '🔧 OPERATIVO' },
        'NRP': { color: '#b45309', badge: '🛡️ PREVENTIVO' },
        'FRM': { color: '#059669', badge: '🎓 FORMACIÓN' }
    };

    const mapaNombres = {};
    usuarios.forEach(u => { mapaNombres[u.id] = u.nombre; });

    // 1. Abiertos arriba (más recientes primero) | 2. Cerrados abajo (más recientes primero)
    const listaEnriquecida = lista.map(item => {
        const tipoNorm = String(item.tipo).toLowerCase();
        const codigoCorto = traductorTipoBD[tipoNorm] || item.tipo.toUpperCase();
        const estaCerrado = Boolean(item.fecha_fin);
        const tieneHoras = horasRegistradas.some(h => String(h.evento_id) === String(item.id) && String(h.tipo).trim().toUpperCase() === codigoCorto);
        return { ...item, tipoNorm, codigoCorto, estaCerrado, tieneHoras };
    }).sort((a, b) => {
        if (a.estaCerrado !== b.estaCerrado) return Number(a.estaCerrado) - Number(b.estaCerrado);
        const fechaA = new Date(a.fecha || a.fecha_inicio || 0).getTime();
        const fechaB = new Date(b.fecha || b.fecha_inicio || 0).getTime();
        return fechaB - fechaA;
    });

    cEmergencias.innerHTML = '';
    cServicios.innerHTML = '';

    listaEnriquecida.forEach(item => {
        const tablaFisica = mapaTabla[item.codigoCorto] || item.tipoNorm;
        const cfg = estilosPorTipo[item.codigoCorto] || { color: '#4b5563', badge: item.codigoCorto };
        const cerrado = item.estaCerrado;

        const divNode = document.createElement('div');
        divNode.style.cssText = `padding:10px 12px; background:${cerrado ? '#f9fafb' : '#fff'}; border:1px solid #e5e7eb; border-left:5px solid ${cerrado ? '#6b7280' : cfg.color}; border-radius:6px; margin-bottom:8px; font-family:sans-serif;`;

        const tituloVisual = item.titulo || item.nombre || 'Dispositivo sin título';
        const metadataVisual = item.lugar ? `${item.lugar} - ${item.fecha || ''}` : `${item.fecha || ''}`;
        const inscritos = suscripciones.filter(s => String(s.evento_id) === String(item.id) && String(s.tipo).trim().toUpperCase() === item.codigoCorto);

        const htmlInscritos = inscritos.length > 0
            ? `<div style="margin-top:4px;">${inscritos.map(s => `<span style="display:inline-block; background:#e0f2fe; color:#0369a1; font-size:11px; font-weight:bold; padding:2px 8px; border-radius:12px; margin:2px 4px 2px 0;">👤 ${escapeHTML(mapaNombres[s.usuario_id] || 'Desconocido')}</span>`).join('')}</div>`
            : `<span style="font-size:11px; color:#9ca3af; font-style:italic;">Sin voluntarios apuntados aún.</span>`;

        const badgeHoras = item.tieneHoras ? `<span style="display:inline-block; font-size:10px; font-weight:bold; color:#0369a1; background:#e0f2fe; padding:2px 6px; border-radius:4px; margin-left:4px;">⏱️ HORAS OK</span>` : '';
        const badgeCierre = cerrado ? `<span style="display:inline-block; font-size:10px; font-weight:bold; color:#166534; background:#dcfce7; padding:2px 6px; border-radius:4px; margin-left:4px;">✅ CERRADO</span>` : '';

        divNode.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                <div style="flex:1;">
                    <span style="display:inline-block; font-size:10px; font-weight:bold; color:${cfg.color}; background:#f3f4f6; padding:2px 6px; border-radius:4px; margin-bottom:4px;">${cfg.badge}</span>${badgeHoras}${badgeCierre}
                    <span style="display:block; font-weight:bold; color:${cerrado ? '#4b5563' : cfg.color}; font-size:14px;">${escapeHTML(tituloVisual)}</span>
                    <span style="display:block; font-size:12px; color:#6b7280;">📍 ${escapeHTML(metadataVisual)}</span>
                    ${item.descripcion ? `<p style="margin:4px 0 0 0; font-size:12px; color:#4b5563;">${escapeHTML(item.descripcion)}</p>` : ''}
                </div>
                <div style="display:flex; flex-direction:column; gap:4px;">
                    ${!cerrado ? `<button class="btn-suscripcion-cross" style="padding:4px 8px; font-size:11px; background:#1f2937; color:#fff; border:none; border-radius:4px; cursor:pointer; font-weight:bold;">+ Inscribir</button>` : ''}
                    ${(!item.tieneHoras && !cerrado) ? `<button class="btn-asignar-horas" style="padding:4px 8px; font-size:11px; background:#059669; color:#fff; border:none; border-radius:4px; cursor:pointer; font-weight:bold;">⏱️ Horas</button>` : ''}
                    ${!cerrado ? `<button class="btn-cerrar-evento" style="padding:4px 8px; font-size:11px; background:#dc2626; color:#fff; border:none; border-radius:4px; cursor:pointer; font-weight:bold;">🔒 Cerrar</button>` : ''}
                    ${cerrado ? `<button class="btn-gestionar-cerrado" style="padding:4px 8px; font-size:11px; background:#475569; color:#fff; border:none; border-radius:4px; cursor:pointer; font-weight:bold;">⚙️ Gestionar</button>` : ''}
                </div>
            </div>
            <div style="margin-top:8px; padding-top:8px; border-top:1px dashed #e5e7eb;">
                <span style="font-size:11px; font-weight:bold; color:#4b5563;">Inscritos (${inscritos.length}):</span>
                ${htmlInscritos}
            </div>
        `;

        divNode.querySelector('.btn-suscripcion-cross')?.addEventListener('click', () => levantarModalInscripcionRapida(item.id, tablaFisica));
        divNode.querySelector('.btn-asignar-horas')?.addEventListener('click', () => asignarHorasManual(item.id, item.codigoCorto, inscritos, mapaNombres));
        divNode.querySelector('.btn-cerrar-evento')?.addEventListener('click', () => {
            if (!item.tieneHoras) return alert("⚠️ Primero debes calcular y asignar las horas de este evento antes de poder cerrarlo.");
            cerrarEventoAdmin(item.id, tablaFisica);
        });
        divNode.querySelector('.btn-gestionar-cerrado')?.addEventListener('click', () => {
            window.abrirModalEventoCerrado(item.id, item.codigoCorto, tituloVisual, item.fecha || item.fecha_inicio || '');
        });

        if (item.codigoCorto === 'EMR') cEmergencias.appendChild(divNode);
        else cServicios.appendChild(divNode);
    });

    const vacio = `<p style="color:#9ca3af; font-size:13px; margin:0; padding:5px;">No constan elementos activos.</p>`;

    if (!cEmergencias.children.length) cEmergencias.innerHTML = vacio;
    if (!cServicios.children.length) cServicios.innerHTML = vacio;
}

// =========================================================================
// ARCHIVO: admin.js (PARTE 3B: ACCIONES DE CIERRE, HORAS Y HELPERS)
// =========================================================================
async function cerrarEventoAdmin(id, tablaFisica) {
    if (!confirm("¿Dar por finalizado este servicio? Se registrará la hora de cierre actual.")) return;
    const adminId = window.usuario_id || new URLSearchParams(window.location.search).get('admin_id');

    try {
        const res = await fetch(`${supabase.functionsUrl}/admin-close-element-ts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, tipo: tablaFisica, admin_id: adminId, fecha_fin: new Date().toISOString() })
        });
        const rJson = await res.json();
        if (!res.ok) throw new Error(rJson.error || "Error al cerrar el evento.");
        alert("Servicio cerrado correctamente.");
        await cargarTodosLosEventosEdge();
    } catch (err) {
        alert(`Fallo al cerrar: ${err.message}`);
    }
}

async function asignarHorasManual(eventoId, codigoCorto, inscritos, mapaNombres) {
    const adminId = window.usuario_id || new URLSearchParams(window.location.search).get('admin_id');
    let destinos = [];
    let horasNum = 0;

    if (inscritos.length === 0) {
        if (!confirm("No hay voluntarios inscritos en este evento. ¿Registrar con 0 horas para habilitar su cierre?")) return;
        destinos = [adminId];
        horasNum = 0;
    } else {
        const nombres = inscritos.map(s => mapaNombres[s.usuario_id] || 'Voluntario').join(', ');
        const horasStr = prompt(`Voluntarios inscritos (${inscritos.length}): ${nombres}\n\nIntroduce las horas a asignar a todos (ej: 3.5, o 0 si no hubo asistencia):`);
        if (horasStr === null || horasStr.trim() === '') return;

        horasNum = parseFloat(horasStr.replace(',', '.'));
        if (isNaN(horasNum) || horasNum < 0) return alert("Cantidad de horas no válida.");

        destinos = inscritos.map(s => s.usuario_id);
    }

    try {
        const anioActual = new Date().getFullYear();
        const peticiones = destinos.map(uId =>
            fetch(`${supabase.functionsUrl}/admin-create-horas-ts`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ usuario_id: uId, evento_id: String(eventoId), tipo: codigoCorto, horas: horasNum, año: anioActual })
            })
        );
        const respuestas = await Promise.all(peticiones);
        const fallida = respuestas.find(r => !r.ok);
        if (fallida) {
            const errJson = await fallida.json().catch(() => ({}));
            throw new Error(errJson.error || "Error al guardar horas.");
        }
        alert(`Se han registrado ${horasNum}h a ${inscritos.length} voluntario(s).`);
        await cargarTodosLosEventosEdge();
    } catch (err) {
        alert(`Fallo al asignar horas: ${err.message}`);
    }
}

async function levantarModalInscripcionRapida(elementoId, tipoCompleto) {
    const vId = prompt("Ingrese el UUID del 'usuario_id' del voluntario a inscribir:");
    if (!vId) return;
    const adminId = window.usuario_id || new URLSearchParams(window.location.search).get('admin_id');

    try {
        const res = await fetch(`${supabase.functionsUrl}/admin-create-suscripcion-ts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ usuario_id: vId, evento_id: String(elementoId), tipo: tipoCompleto, admin_id: adminId })
        });
        const rJson = await res.json();
        if (!res.ok) throw new Error(rJson.error || "Excepción de red.");
        alert("Suscripción procesada de forma correcta.");
        await cargarTodosLosEventosEdge();
    } catch (err) {
        alert(`Fallo en inscripción cruzada: ${err.message}`);
    }
}

function escapeHTML(str) {
    if (!str) return '';
    return String(str).replace(/[&<>'"]/g, tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag));
}
