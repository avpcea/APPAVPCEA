// js/admin-closed.js - Gestión de horas y voluntarios en eventos cerrados
import { db as supabase } from './supabase-config.js';

window.abrirModalEventoCerrado = async function (eventoId, tipo, titulo, fechaStr) {
  const anio = fechaStr ? new Date(fechaStr).getFullYear() : new Date().getFullYear();
  let modal = document.getElementById("modal-evento-cerrado");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "modal-evento-cerrado";
    modal.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:12px;";
    document.body.appendChild(modal);
  }

  modal.innerHTML = `<div style="background:#fff;border-radius:12px;max-width:480px;width:100%;max-height:90vh;overflow-y:auto;padding:16px;box-shadow:0 10px 25px rgba(0,0,0,.3);font-family:sans-serif;">
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:8px;">
      <h3 style="margin:0;font-size:15px;">🔒 ${titulo} (${tipo} - ${anio})</h3>
      <button onclick="document.getElementById('modal-evento-cerrado').style.display='none'" style="border:none;background:none;font-size:20px;cursor:pointer;">✕</button>
    </div>
    <div style="background:#f8fafc;padding:10px;border-radius:8px;margin:12px 0;border:1px solid #cbd5e1;">
      <label style="font-size:12px;font-weight:bold;display:block;margin-bottom:4px;">Recalcular horas para TODOS los inscritos:</label>
      <div style="display:flex;gap:8px;">
        <input type="number" id="recalc-all-horas" step="0.5" placeholder="Horas totales" style="flex:1;padding:6px;border:1px solid #cbd5e1;border-radius:6px;">
        <button onclick="ejecutarRecalculoGlobal('${eventoId}','${tipo}',${anio})" style="background:#0284c7;color:#fff;border:none;padding:6px 12px;border-radius:6px;font-weight:bold;cursor:pointer;">Aplicar a todos</button>
      </div>
    </div>
    <div style="margin-bottom:12px;">
      <label style="font-size:12px;font-weight:bold;display:block;margin-bottom:4px;">Añadir o actualizar voluntario:</label>
      <div style="display:flex;gap:6px;">
        <select id="closed-add-user" style="flex:2;padding:6px;border:1px solid #cbd5e1;border-radius:6px;"></select>
        <input type="number" id="closed-add-horas" step="0.5" placeholder="Hrs" style="width:65px;padding:6px;border:1px solid #cbd5e1;border-radius:6px;">
        <button onclick="guardarVoluntarioCerrado('${eventoId}','${tipo}',${anio})" style="background:#059669;color:#fff;border:none;padding:6px 10px;border-radius:6px;font-weight:bold;cursor:pointer;">+</button>
      </div>
    </div>
    <div id="closed-lista-participantes" style="font-size:13px;">Cargando participantes...</div>
  </div>`;
  modal.style.display = "flex";
  await cargarDatosEventoCerrado(eventoId, tipo, anio);
};

async function cargarDatosEventoCerrado(eventoId, tipo, anio) {
  const cont = document.getElementById("closed-lista-participantes");
  const sel = document.getElementById("closed-add-user");
  const adminId = window.usuario_id || new URLSearchParams(window.location.search).get('admin_id');

  try {
    const [resEv, resUsr] = await Promise.all([
      fetch(`${supabase.functionsUrl}/admin-recalc-closed-ts`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: "list", evento_id: eventoId, tipo })
      }),
      fetch(`${supabase.functionsUrl}/admin-list-users-ts?admin_id=${adminId}`)
    ]);

    const dataEv = await resEv.json();
    const dataUsr = await resUsr.json();
    if (!resEv.ok) throw new Error(dataEv.error || "Error cargando evento.");

    const usuarios = dataUsr.data || [];
    sel.innerHTML = `<option value="">-- Seleccionar voluntario --</option>` +
      usuarios.map(u => `<option value="${u.id}">${u.nombre} (${u.codigo_voluntario || "S/C"})</option>`).join("");

    const mapaHoras = {};
    (dataEv.horas || []).forEach(h => mapaHoras[h.usuario_id] = h.horas);
    const subs = dataEv.suscripciones || [];

    if (!subs.length) { cont.innerHTML = "<p style='color:#64748b;'>No hay voluntarios registrados en este evento.</p>"; return; }
    cont.innerHTML = subs.map(s => {
      const hActual = mapaHoras[s.usuario_id] ?? 0;
      const nombre = s.usuarios?.nombre || "Voluntario";
      const nombreEsc = nombre.replace(/'/g, "\\'");
      return `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid #f1f5f9;">
        <span>${nombre}</span>
        <div style="display:flex;gap:4px;align-items:center;">
          <input type="number" step="0.5" value="${hActual}" id="hr-ind-${s.usuario_id}" style="width:60px;padding:4px;border:1px solid #cbd5e1;border-radius:4px;text-align:right;">
          <button onclick="guardarVoluntarioCerrado('${eventoId}','${tipo}',${anio},'${s.usuario_id}')" title="Guardar horas" style="background:#475569;color:#fff;border:none;padding:4px 8px;border-radius:4px;cursor:pointer;">💾</button>
          <button onclick="eliminarVoluntarioCerrado('${eventoId}','${tipo}',${anio},'${s.usuario_id}','${nombreEsc}')" title="Quitar del evento" style="background:#dc2626;color:#fff;border:none;padding:4px 8px;border-radius:4px;cursor:pointer;">🗑️</button>
        </div>
      </div>`;
    }).join("");
  } catch (e) { cont.innerHTML = `<p style="color:#dc2626;">Error: ${e.message}</p>`; }
}

window.guardarVoluntarioCerrado = async function (eventoId, tipo, anio, uidDirecto = null) {
  const usuario_id = uidDirecto || document.getElementById("closed-add-user").value;
  const horas = uidDirecto ? document.getElementById(`hr-ind-${uidDirecto}`).value : document.getElementById("closed-add-horas").value;
  if (!usuario_id || horas === "") return alert("Selecciona voluntario e indica las horas.");
  try {
    const res = await fetch(`${supabase.functionsUrl}/admin-recalc-closed-ts`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: "upsert_user", evento_id: eventoId, tipo, usuario_id, horas, anio })
    });
    const rJson = await res.json();
    if (!res.ok) throw new Error(rJson.error || "Error guardando");
    await cargarDatosEventoCerrado(eventoId, tipo, anio);
    if (typeof window.cargarTodosLosEventosEdge === "function") window.cargarTodosLosEventosEdge();
  } catch (e) { alert("Error guardando: " + e.message); }
};

window.ejecutarRecalculoGlobal = async function (eventoId, tipo, anio) {
  const horas = document.getElementById("recalc-all-horas").value;
  if (horas === "" || !confirm(`¿Asignar ${horas}h a TODOS los participantes de este evento?`)) return;
  try {
    const res = await fetch(`${supabase.functionsUrl}/admin-recalc-closed-ts`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: "recalc_all", evento_id: eventoId, tipo, horas, anio })
    });
    const rJson = await res.json();
    if (!res.ok) throw new Error(rJson.error || "Error recalculando");
    await cargarDatosEventoCerrado(eventoId, tipo, anio);
    if (typeof window.cargarTodosLosEventosEdge === "function") window.cargarTodosLosEventosEdge();
  } catch (e) { alert("Error recalculando: " + e.message); }
};

window.eliminarVoluntarioCerrado = async function (eventoId, tipo, anio, usuario_id, nombre) {
  if (!confirm(`¿Quitar a ${nombre} de este evento y restar sus horas?`)) return;
  try {
    const res = await fetch(`${supabase.functionsUrl}/admin-recalc-closed-ts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: "delete_user", evento_id: eventoId, tipo, usuario_id })
    });
    const rJson = await res.json();
    if (!res.ok) throw new Error(rJson.error || "Error eliminando voluntario");
    await cargarDatosEventoCerrado(eventoId, tipo, anio);
    if (typeof window.cargarTodosLosEventosEdge === "function") window.cargarTodosLosEventosEdge();
  } catch (e) {
    alert("Error al eliminar: " + e.message);
  }
};
