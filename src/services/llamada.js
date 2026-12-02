/**
 * Canal "llamada". Se descartó Twilio: el plan de prueba restringe el TwiML propio y
 * el servidor no puede iniciar la llamada. La llamada la inicia el usuario con el marcador
 * de su dispositivo; la API solo le entrega el número del cerrajero (cerrajeroTelefono).
 */
export function crearLlamada() {
  return {
    async enviar() {
      return { estado: 'manual', detalle: 'La llamada la inicia el usuario desde el marcador del dispositivo' };
    },
  };
}
