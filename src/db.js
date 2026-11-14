import { readFileSync } from 'node:fs';
import pg from 'pg';

const schemaSql = readFileSync(new URL('../sql/schema.sql', import.meta.url), 'utf8');

/** Acceso a PostgreSQL. */
export function crearRepositorio(databaseUrl) {
  const pool = new pg.Pool({ connectionString: databaseUrl });

  return {
    async iniciar() {
      await pool.query(schemaSql);
    },

    async cerrar() {
      await pool.end();
    },

    /** Crea o actualiza (idempotente). */
    async guardarCliente({ clienteId, nombre, telefono }) {
      const { rows } = await pool.query(
        `INSERT INTO clientes (cliente_id, nombre, telefono) VALUES ($1, $2, $3)
         ON CONFLICT (cliente_id) DO UPDATE
           SET nombre = EXCLUDED.nombre, telefono = EXCLUDED.telefono, actualizado_en = now()
         RETURNING cliente_id, nombre, telefono, creado_en, actualizado_en, (xmax = 0) AS creado`,
        [clienteId, nombre, telefono],
      );
      return rows[0];
    },

    async obtenerCliente(clienteId) {
      const { rows } = await pool.query('SELECT * FROM clientes WHERE cliente_id = $1', [clienteId]);
      return rows[0] ?? null;
    },

    /** Inserta la solicitud; si el solicitudId ya existía devuelve la existente (duplicada: true). */
    async crearSolicitud({ solicitudId, clienteId, latitud, longitud, hora }) {
      const insert = await pool.query(
        `INSERT INTO solicitudes (solicitud_id, cliente_id, latitud, longitud, hora_dispositivo)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (solicitud_id) DO NOTHING
         RETURNING *`,
        [solicitudId, clienteId, latitud, longitud, hora],
      );
      if (insert.rows[0]) return { solicitud: insert.rows[0], duplicada: false };
      const existente = await pool.query('SELECT * FROM solicitudes WHERE solicitud_id = $1', [solicitudId]);
      return { solicitud: existente.rows[0], duplicada: true };
    },

    async actualizarEstados(solicitudId, { llamada, whatsapp }) {
      const { rows } = await pool.query(
        `UPDATE solicitudes
            SET estado_llamada = $2, detalle_llamada = $3, estado_whatsapp = $4, detalle_whatsapp = $5
          WHERE solicitud_id = $1
          RETURNING *`,
        [solicitudId, llamada.estado, llamada.detalle, whatsapp.estado, whatsapp.detalle],
      );
      return rows[0];
    },

    async obtenerSolicitud(solicitudId) {
      const { rows } = await pool.query('SELECT * FROM solicitudes WHERE solicitud_id = $1', [solicitudId]);
      return rows[0] ?? null;
    },

    async listarSolicitudes({ clienteId, limite = 20 }) {
      const { rows } = clienteId
        ? await pool.query(
            'SELECT * FROM solicitudes WHERE cliente_id = $1 ORDER BY recibida_en DESC LIMIT $2',
            [clienteId, limite],
          )
        : await pool.query('SELECT * FROM solicitudes ORDER BY recibida_en DESC LIMIT $1', [limite]);
      return rows;
    },
  };
}
