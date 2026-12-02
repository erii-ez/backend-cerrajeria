import 'dotenv/config';
import { crearApp } from './app.js';
import { leerConfig } from './config.js';
import { crearRepositorio } from './db.js';
import { crearLlamada } from './services/llamada.js';
import { crearNotificador } from './services/notificaciones.js';
import { crearWhatsapp } from './services/whatsapp.js';

const config = leerConfig();
const repo = crearRepositorio(config.databaseUrl);

try {
  await repo.iniciar();
} catch (e) {
  console.error('No se pudo conectar a PostgreSQL:', e.message);
  console.error('¿Está corriendo la base de datos? Prueba:  docker compose up -d');
  process.exit(1);
}

const notificar = crearNotificador({
  llamada: crearLlamada(),
  whatsapp: crearWhatsapp(config.whatsapp),
});

crearApp({ repo, notificar, cerrajeroTelefono: config.cerrajeroTelefono }).listen(config.port, () => {
  console.log(`API de Cerrajería Sánchez en http://localhost:${config.port}`);
  console.log(`  WhatsApp: ${config.whatsapp.real ? 'REAL' : 'simulado'}${config.whatsapp.simularFallo ? ' (fallo forzado)' : ''}`);
  console.log(`  Llamada:  manual (el dispositivo abre el marcador con ${config.cerrajeroTelefono || 'CERRAJERO_TELEFONO sin definir'})`);
});
