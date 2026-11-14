/** Enlace de Google Maps con las coordenadas. */
export function enlaceMapa(latitud, longitud) {
  return `https://www.google.com/maps?q=${latitud},${longitud}`;
}

/** Hora local de México (HH:MM) a partir de una fecha ISO. */
export function horaLocal(iso) {
  return new Date(iso).toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'America/Mexico_City',
  });
}

/** Texto de la solicitud para el cerrajero. */
export function construirMensaje({ cliente, solicitud }) {
  return [
    'Solicitud de cerrajería',
    `Cliente: ${cliente.nombre}`,
    `Ubicación: ${enlaceMapa(solicitud.latitud, solicitud.longitud)}`,
    `Hora: ${horaLocal(solicitud.hora_dispositivo ?? solicitud.hora)}`,
    'Llamada entrante del cliente',
  ].join('\n');
}

const escaparXml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** TwiML: avisa al cerrajero por voz y lo comunica con el cliente. */
export function construirTwiml({ cliente, codigoPais }) {
  const aviso = `Solicitud de cerrajería. ${cliente.nombre} necesita un cerrajero. Se le comunicará con el cliente.`;
  return (
    `<Response><Say language="es-MX">${escaparXml(aviso)}</Say>` +
    `<Dial>${escaparXml(codigoPais + cliente.telefono)}</Dial></Response>`
  );
}
