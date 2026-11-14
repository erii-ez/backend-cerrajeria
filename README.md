# Backend – Cerrajería Sánchez

API en Node.js (Express) con PostgreSQL. Recibe las solicitudes del reloj, llama al cerrajero (Twilio)
y le manda un WhatsApp (Meta Cloud API). Cada canal funciona en modo **simulado** (imprime en consola)
o **real**, así puedes probar toda la transferencia de datos sin credenciales.

## Arranque
Requisitos: Node 20 o superior y PostgreSQL (con Docker es lo más fácil).

```powershell
cd backend-cerrajeria
docker compose up -d        # levanta PostgreSQL
copy .env.example .env      # y revisa los valores
npm install
npm run dev
```
Al iniciar crea las tablas solo. Debe imprimir `API de Cerrajería Sánchez en http://localhost:3000`.
El emulador de Android ve tu PC en `10.0.2.2:3000` (ya es la URL configurada en las dos apps).

## Endpoints
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/health` | Comprueba que el servidor responde |
| POST | `/clientes` | Registra o actualiza un cliente (201 si es nuevo, 200 si se actualiza) |
| GET | `/clientes/:id` | Consulta un cliente (404 si no existe) |
| POST | `/solicitudes` | Solicitud de auxilio del reloj: guarda, llama y avisa por WhatsApp |
| GET | `/solicitudes/:id` | Estado de una solicitud y de cada canal |
| GET | `/solicitudes?clienteId=…` | Últimas solicitudes (del cliente o todas) |

`POST /solicitudes` recibe `{ solicitudId (UUID, lo genera el reloj), clienteId, latitud, longitud, hora }`.
- **400** datos inválidos · **404** cliente no registrado.
- **201** se avisó al menos por un canal; el cuerpo trae el estado de la llamada y del WhatsApp.
- **200** con `duplicada: true`: mismo `solicitudId` repetido, no se vuelve a llamar ni a enviar mensaje.
- **502** no se pudo avisar por ningún canal (la solicitud queda guardada).

## Probar a mano (PowerShell)
```powershell
$base = "http://localhost:3000"

# 1. Registrar cliente
$c = @{ clienteId = "CL-prueba-001"; nombre = "Juan Pérez"; telefono = "4421234567" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$base/clientes" -ContentType "application/json; charset=utf-8" -Body $c

# 2. Consultarlo (comparar lo enviado con lo guardado)
Invoke-RestMethod "$base/clientes/CL-prueba-001"

# 3. Solicitud de auxilio
$id = [guid]::NewGuid().ToString()
$s = @{ solicitudId = $id; clienteId = "CL-prueba-001"; latitud = 20.5888; longitud = -100.3899; hora = (Get-Date).ToUniversalTime().ToString("o") } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$base/solicitudes" -ContentType "application/json" -Body $s

# 4. Repetir EXACTAMENTE el mismo envío: debe responder duplicada = true y no volver a llamar
Invoke-RestMethod -Method Post -Uri "$base/solicitudes" -ContentType "application/json" -Body $s

# 5. Entrada inválida (latitud 91): debe responder 400
$mal = @{ clienteId = "CL-prueba-001"; latitud = 91; longitud = 0; hora = (Get-Date).ToUniversalTime().ToString("o") } | ConvertTo-Json
try { Invoke-RestMethod -Method Post -Uri "$base/solicitudes" -ContentType "application/json" -Body $mal } catch { $_.Exception.Response.StatusCode.value__ }
```
Cada petición queda en la consola del servidor con su código y tiempo en ms (evidencia para la práctica).

## Matriz de comunicación (TC-01 a TC-07)
| Caso | Cómo comprobarlo |
|---|---|
| TC-01 Conexión | `GET /health` responde 200; la app del teléfono pasa a "Servidor: Cliente registrado" |
| TC-02 Envío | Registrar el cliente desde la app y ver el `POST /clientes -> 201` en la consola |
| TC-03 Recepción | `GET /clientes/:id` devuelve los datos; el reloj muestra "Solicitud enviada" |
| TC-04 Integridad | Comparar nombre y teléfono enviados contra el `GET`; revisar la tabla con `docker exec -it <contenedor> psql -U cerrajeria -c "select * from solicitudes;"` |
| TC-05 Interrupción | Detén el servidor (Ctrl+C) y pide auxilio desde el reloj: debe decir "No se pudo enviar" |
| TC-06 Recuperación | Vuelve a iniciar el servidor y repite: debe responder 201 |
| TC-07 Duplicados | Repetir el mismo `solicitudId` (paso 4) → `duplicada: true`; registrar dos veces el mismo `clienteId` → una sola fila |

Para forzar errores de un canal: en `.env` pon `SIMULAR_FALLO_WHATSAPP=true` (o `SIMULAR_FALLO_LLAMADA=true`)
y reinicia. Con un canal caído la solicitud responde 201 y el otro canal sí se envía; con los dos caídos responde 502.

## Pasar a canales reales

### WhatsApp (Meta Cloud API)
1. En developers.facebook.com crea una app de tipo **Business** y agrega el producto **WhatsApp**.
2. En *API Setup* encontrarás el **Phone number ID** y un **token temporal** (dura ~24 h).
   Ahí mismo agrega el número del cerrajero como destinatario de prueba y confirma el código que le llega.
3. En `.env`: `WHATSAPP_MODO=real`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` y `CERRAJERO_WHATSAPP`
   (formato internacional sin "+"; si falla con un número de México prueba con `521` + 10 dígitos).
4. La primera prueba usa la plantilla `hello_world` que trae Meta (llega en inglés). Para el mensaje real
   crea una plantilla con 4 variables (`{{1}}` cliente, `{{2}}` mapa, `{{3}}` hora, `{{4}}` teléfono),
   espera su aprobación y pon su nombre en `WHATSAPP_PLANTILLA` y el idioma en `WHATSAPP_IDIOMA`.
   Un mensaje de texto libre solo se permite dentro de las 24 h posteriores a que el cerrajero escriba al número.

### Llamada (Twilio)
1. En twilio.com crea una cuenta y obtén un número de voz.
2. En la consola copia el **Account SID** y el **Auth Token**.
3. Con una cuenta de prueba solo se puede llamar a números **verificados**: verifica el del cerrajero
   y también el del cliente (la llamada comunica al cerrajero con el cliente).
4. En `.env`: `LLAMADA_MODO=real`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_NUMERO_ORIGEN` y `CERRAJERO_TELEFONO` (con +52).

Nunca subas el archivo `.env` a un repositorio ni compartas los tokens.

## Pendiente
- Pruebas automatizadas (unitarias de `validators.js` y `mensajes.js`; integración del API con la base de pruebas).
- HTTPS y autenticación para producción.
