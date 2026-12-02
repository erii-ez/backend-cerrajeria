import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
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
    // V-05: Se omite detalle_whatsapp/detalle_llamada en la respuesta pública para no filtrar errores internos de Meta
    llamada: { estado: s.estado_llamada },
    whatsapp: { estado: s.estado_whatsapp },
  };
}

const fallido = (e) => e === 'fallido';

/**
 * Crea la aplicación Express.
 */
export function crearApp({ repo, notificar, cerrajeroTelefono = '', habilitarRateLimit = true }) {
  const app = express();

  // Render usa proxy inverso; necesario para que rate-limit lea la IP real del cliente
  app.set('trust proxy', 1);

  // V-08 & SX-02: Oculta X-Powered-By y añade cabeceras de seguridad (nosniff, HSTS)
  app.use(helmet());

  // SX-03: Bloquea peticiones CORS desde orígenes web ajenos (las apps nativas no envían Origin)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      return res.status(403).json({ error: 'origen_no_permitido' });
    }
    next();
  });

  // V-07: Límite de 10 KB por cuerpo JSON
  app.use(express.json({ limit: '10kb' }));

  // V-06 & SX-11: Limitación de peticiones (máx. 15 solicitudes cada 5 minutos por IP)
  const limiterSolicitudes = rateLimit({
    windowMs: 5 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'demasiadas_peticiones', mensaje: 'Intenta de nuevo en unos minutos.' },
  });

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
  const middlewaresSolicitudes = habilitarRateLimit ? [limiterSolicitudes] : [];

  app.post('/solicitudes', ...middlewaresSolicitudes, async (req, res, next) => {
    try {
      const v = validarSolicitud(req.body);
      if (!v.ok) return res.status(400).json({ error: 'datos_invalidos', detalles: v.errores });

      const cliente = await repo.obtenerCliente(v.datos.clienteId);
      if (!cliente) return res.status(404).json({ error: 'cliente_no_registrado' });

      const { solicitud, duplicada } = await repo.crearSolicitud(v.datos);

      const sinAvisar = fallido(solicitud.estado_whatsapp);
      if (duplicada && !sinAvisar) {
        return res.status(200).json({ ...formatearSolicitud(solicitud), duplicada: true, cerrajeroTelefono });
      }

      const resultados = await notificar({ cliente, solicitud });
      const actualizada = await repo.actualizarEstados(solicitud.solicitud_id, resultados);
      res.status(201).json({ ...formatearSolicitud(actualizada), duplicada, cerrajeroTelefono });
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
    // V-07: Captura payloads mayores a 10kb y responde 413 en lugar de 500
    if (err.type === 'entity.too.large' || err.status === 413) {
      return res.status(413).json({ error: 'cuerpo_demasiado_grande' });
    }
    console.error(err);
    res.status(500).json({ error: 'error_interno' });
  });

  return app;
}