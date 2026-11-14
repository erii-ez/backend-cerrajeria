function normalizar(resultado) {
  if (resultado.status === 'fulfilled') return resultado.value;
  return { estado: 'fallido', detalle: String(resultado.reason?.message ?? resultado.reason) };
}

/**
 * Lanza la llamada y el WhatsApp en paralelo. Los canales son independientes:
 * si uno falla, el otro se envía igual.
 */
export function crearNotificador({ llamada, whatsapp }) {
  return async function notificar(contexto) {
    const [l, w] = await Promise.allSettled([llamada.enviar(contexto), whatsapp.enviar(contexto)]);
    return { llamada: normalizar(l), whatsapp: normalizar(w) };
  };
}
