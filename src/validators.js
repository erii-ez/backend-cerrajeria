import { randomUUID } from 'node:crypto';

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TEL_RE = /^\d{10}$/;
// Solo letras (con acentos/ñ), espacios, puntos y apóstrofes. Bloquea URLs, HTML, emojis y saltos de línea.
const NOMBRE_RE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s'.-]+$/;

/** Valida el cuerpo de POST /clientes. Devuelve { ok, errores, datos }. */
export function validarCliente(body) {
  const b = body ?? {};
  const errores = [];

  if (typeof b.clienteId !== 'string' || !ID_RE.test(b.clienteId)) {
    errores.push('clienteId es obligatorio (letras, números, guion; máx. 64 caracteres)');
  }
  const nombre = typeof b.nombre === 'string' ? b.nombre.trim() : '';
  if (nombre.length < 3 || nombre.length > 100 || !NOMBRE_RE.test(nombre)) {
    errores.push('nombre debe tener entre 3 y 100 caracteres alfabéticos válidos');
  }
  if (typeof b.telefono !== 'string' || !TEL_RE.test(b.telefono)) {
    errores.push('telefono debe tener 10 dígitos');
  }

  return errores.length
    ? { ok: false, errores }
    : { ok: true, datos: { clienteId: b.clienteId, nombre, telefono: b.telefono } };
}

/** Valida el cuerpo de POST /solicitudes. Devuelve { ok, errores, datos }. */
export function validarSolicitud(body) {
  const b = body ?? {};
  const errores = [];

  if (typeof b.clienteId !== 'string' || !ID_RE.test(b.clienteId)) errores.push('clienteId es obligatorio');

  const lat = b.latitud;
  const lon = b.longitud;
  if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90) {
    errores.push('latitud debe ser un número entre -90 y 90');
  }
  if (typeof lon !== 'number' || !Number.isFinite(lon) || lon < -180 || lon > 180) {
    errores.push('longitud debe ser un número entre -180 y 180');
  }

  if (typeof b.hora !== 'string' || Number.isNaN(Date.parse(b.hora))) {
    errores.push('hora debe ser una fecha ISO 8601 válida');
  }

  if (b.solicitudId !== undefined && (typeof b.solicitudId !== 'string' || !UUID_RE.test(b.solicitudId))) {
    errores.push('solicitudId debe ser un UUID');
  }

  return errores.length
    ? { ok: false, errores }
    : {
        ok: true,
        datos: {
          solicitudId: b.solicitudId ?? randomUUID(),
          clienteId: b.clienteId,
          latitud: lat,
          longitud: lon,
          hora: new Date(b.hora).toISOString(),
        },
      };
}