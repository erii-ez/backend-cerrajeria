CREATE TABLE IF NOT EXISTS clientes (
  cliente_id     TEXT PRIMARY KEY,
  nombre         TEXT NOT NULL,
  telefono       TEXT NOT NULL,
  creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS solicitudes (
  solicitud_id     UUID PRIMARY KEY,
  cliente_id       TEXT NOT NULL REFERENCES clientes (cliente_id),
  latitud          DOUBLE PRECISION NOT NULL CHECK (latitud BETWEEN -90 AND 90),
  longitud         DOUBLE PRECISION NOT NULL CHECK (longitud BETWEEN -180 AND 180),
  hora_dispositivo TIMESTAMPTZ NOT NULL,
  recibida_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
  estado_llamada   TEXT NOT NULL DEFAULT 'pendiente',
  detalle_llamada  TEXT,
  estado_whatsapp  TEXT NOT NULL DEFAULT 'pendiente',
  detalle_whatsapp TEXT
);

CREATE INDEX IF NOT EXISTS idx_solicitudes_cliente ON solicitudes (cliente_id, recibida_en DESC);
