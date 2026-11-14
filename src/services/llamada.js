import { construirTwiml } from './mensajes.js';

/** Llamada con Twilio Voice. En modo simulado solo imprime lo que haría. */
export function crearLlamada(cfg, codigoPais) {
  return {
    async enviar({ cliente }) {
      if (cfg.simularFallo) throw new Error('Fallo simulado de la llamada');

      if (!cfg.real) {
        console.log(`[SIMULADO][llamada] Llamando al cerrajero y comunicándolo con ${codigoPais}${cliente.telefono}`);
        return { estado: 'simulado', detalle: 'Llamada impresa en consola' };
      }

      if (!cfg.accountSid || !cfg.authToken || !cfg.origen || !cfg.destino) {
        throw new Error('Faltan TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_NUMERO_ORIGEN o CERRAJERO_TELEFONO');
      }

      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${cfg.accountSid}/Calls.json`, {
        method: 'POST',
        headers: {
          Authorization: 'Basic ' + Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString('base64'),
        },
        body: new URLSearchParams({
          To: cfg.destino,
          From: cfg.origen,
          Twiml: construirTwiml({ cliente, codigoPais }),
        }),
        signal: AbortSignal.timeout(6000),
      });
      const texto = await r.text();
      if (!r.ok) throw new Error(`Twilio respondió ${r.status}: ${texto.slice(0, 200)}`);
      return { estado: 'enviado', detalle: `Twilio ${r.status}` };
    },
  };
}
