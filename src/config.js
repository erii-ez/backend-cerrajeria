const bool = (v) => String(v ?? '').toLowerCase() === 'true';

/** Lee la configuración desde variables de entorno (.env). */
export function leerConfig(env = process.env) {
  return {
    port: Number(env.PORT ?? 3000),
    databaseUrl: env.DATABASE_URL ?? 'postgres://cerrajeria:cerrajeria@localhost:5432/cerrajeria',
    codigoPais: env.CODIGO_PAIS ?? '+52',
    whatsapp: {
      real: (env.WHATSAPP_MODO ?? 'simulado') === 'real',
      simularFallo: bool(env.SIMULAR_FALLO_WHATSAPP),
      token: env.WHATSAPP_TOKEN ?? '',
      phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID ?? '',
      version: env.WHATSAPP_API_VERSION ?? 'v21.0',
      destino: env.CERRAJERO_WHATSAPP ?? '',
      plantilla: env.WHATSAPP_PLANTILLA ?? 'hello_world',
      idioma: env.WHATSAPP_IDIOMA ?? 'en_US',
    },
    llamada: {
      real: (env.LLAMADA_MODO ?? 'simulado') === 'real',
      simularFallo: bool(env.SIMULAR_FALLO_LLAMADA),
      accountSid: env.TWILIO_ACCOUNT_SID ?? '',
      authToken: env.TWILIO_AUTH_TOKEN ?? '',
      origen: env.TWILIO_NUMERO_ORIGEN ?? '',
      destino: env.CERRAJERO_TELEFONO ?? '',
    },
  };
}
