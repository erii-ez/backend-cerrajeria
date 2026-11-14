import express from 'express';
import { validarCliente, validarSolicitud } from './validators.js';

const iso = (d) => (d instanceof Date ? d.toISOString() : d);

export function formatearCliente(c) {
  return { clienteId: c.cliente_id, nombre: c.nombre, telefono: c.telefono, creadoEn: iso(c.creado_en), actualizadoEn: iso(c.actualizado_en) };
}

export function formatearSolicitud(s) {
  return {
    solicitudId: s.solicitud_id,
    clienteId: s.cliente_id,
    latitud: s.latitud,
    longitud: s.longitud,
    hora: iso(s.hora_dispositivo),
    recibidaEn: iso(s.recibida_en),
    llamada: { estado: s.estado_llamada, detalle: s.detalle_llamada },
    whatsapp: { estado: s.estado_whatsapp, detalle: s.detalle_whatsapp },
  };
}

const fallido = (e) => e === 'fallido';

/**
 * Crea la aplicación Express. Recibe el repositorio y el notificador
 * para poder sustituirlos en las pruebas.
 */
export function crearApp({ repo, notificar }) {
  const app = express();
  app.use(express.json({ limit: '10kb' }));

  // Registro de cada petición con su tiempo de respuesta (evidencia para las pruebas).
  app.use((req, res, next) => {
    const inicio = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - inicio) / 1e6;
      console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms.toFixed(0)} ms)`);
    });
    next();
  });

  app.get('/health', (_req, res) => res.json({ ok: true }));

  // --- Clientes ---
  app.post('/clientes', async (req, res, next) => {
    try {
      const v = validarCliente(req.body);
      if (!v.ok) return res.status(400).json({ error: 'datos_invalidos', detalles: v.errores });
      const fila = await repo.guardarCliente(v.datos);
      res.status(fila.creado ? 201 : 200).json({ ...formatearCliente(fila), creado: fila.creado });
    } catch (e) { next(e); }
  });

  app.get('/clientes/:id', async (req, res, next) => {
    try {
      const c = await repo.obtenerCliente(req.params.id);
      if (!c) return res.status(404).json({ error: 'cliente_no_encontrado' });
      res.json(formatearCliente(c));
    } catch (e) { next(e); }
  });

  // --- Solicitudes de auxilio ---
  app.post('/solicitudes', async (req, res, next) => {
    try {
      const v = validarSolicitud(req.body);
      if (!v.ok) return res.status(400).json({ error: 'datos_invalidos', detalles: v.errores });

      const cliente = await repo.obtenerCliente(v.datos.clienteId);
      if (!cliente) return res.status(404).json({ error: 'cliente_no_registrado' });

      const { solicitud, duplicada } = await repo.crearSolicitud(v.datos);

      // Reintento con el mismo solicitudId: no se repite la llamada ni el mensaje,
      // salvo que la vez anterior hayan fallado los dos canales.
      const sinAvisar = fallido(solicitud.estado_llamada) && fallido(solicitud.estado_whatsapp);
      if (duplicada && !sinAvisar) {
        return res.status(200).json({ ...formatearSolicitud(solicitud), duplicada: true });
      }

      const resultados = await notificar({ cliente, solicitud });
      const actualizada = await repo.actualizarEstados(solicitud.solicitud_id, resultados);
      const cuerpo = { ...formatearSolicitud(actualizada), duplicada };

      // Si no se pudo avisar por ningún canal, el reloj debe mostrar error.
      const nadie = fallido(resultados.llamada.estado) && fallido(resultados.whatsapp.estado);
      res.status(nadie ? 502 : 201).json(nadie ? { error: 'no_se_pudo_avisar', ...cuerpo } : cuerpo);
    } catch (e) { next(e); }
  });

  app.get('/solicitudes/:id', async (req, res, next) => {
    try {
      const s = await repo.obtenerSolicitud(req.params.id);
      if (!s) return res.status(404).json({ error: 'solicitud_no_encontrada' });
      res.json(formatearSolicitud(s));
    } catch (e) {
      if (e.code === '22P02') return res.status(400).json({ error: 'solicitudId_invalido' });
      next(e);
    }
  });

  app.get('/solicitudes', async (req, res, next) => {
    try {
      const filas = await repo.listarSolicitudes({ clienteId: req.query.clienteId });
      res.json(filas.map(formatearSolicitud));
    } catch (e) { next(e); }
  });

  // --- Errores ---
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'json_invalido' });
    console.error(err);
    res.status(500).json({ error: 'error_interno' });
  });

  return app;
}
