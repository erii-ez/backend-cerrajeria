import { construirMensaje, enlaceMapa, horaLocal } from './mensajes.js';

/** Envío por WhatsApp Cloud API (Meta). En modo simulado solo imprime el mensaje. */
export function crearWhatsapp(cfg) {
  return {
    async enviar({ cliente, solicitud }) {
      if (cfg.simularFallo) throw new Error('Fallo simulado de WhatsApp');

      if (!cfg.real) {
        console.log('[SIMULADO][whatsapp]\n' + construirMensaje({ cliente, solicitud }));
        return { estado: 'simulado', detalle: 'Mensaje impreso en consola' };
      }

      if (!cfg.token || !cfg.phoneNumberId || !cfg.destino) {
        throw new Error('Faltan WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID o CERRAJERO_WHATSAPP');
      }

      const template = { name: cfg.plantilla, language: { code: cfg.idioma } };
      if (cfg.plantilla !== 'hello_world') {
        // Plantilla propia con 4 variables: {{1}} cliente, {{2}} mapa, {{3}} hora, {{4}} teléfono del cliente
        template.components = [
          {
            type: 'body',
            parameters: [
              cliente.nombre,
              enlaceMapa(solicitud.latitud, solicitud.longitud),
              horaLocal(solicitud.hora_dispositivo ?? solicitud.hora),
              cliente.telefono,
            ].map((text) => ({ type: 'text', text })),
          },
        ];
      }

      const r = await fetch(`https://graph.facebook.com/${cfg.version}/${cfg.phoneNumberId}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messaging_product: 'whatsapp', to: cfg.destino, type: 'template', template }),
        signal: AbortSignal.timeout(6000),
      });
      const texto = await r.text();
      if (!r.ok) throw new Error(`Meta respondió ${r.status}: ${texto.slice(0, 200)}`);
      return { estado: 'enviado', detalle: `Meta ${r.status}` };
    },
  };
}
