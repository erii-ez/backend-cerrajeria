const bool = (v) => String(v ?? '').toLowerCase() === 'true';

/** Lee la configuración desde variables de entorno (.env). */
export function leerConfig(env = process.env) {
  return {
    port: Number(env.PORT ?? 3000),
    databaseUrl: env.DATABASE_URL ?? 'postgres://cerrajeria:cerrajeria@localhost:5432/cerrajeria',
    // Número del cerrajero: se devuelve al reloj para que abra el marcador (formato +52XXXXXXXXXX).
    cerrajeroTelefono: env.CERRAJERO_TELEFONO ?? '',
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
  };
}
