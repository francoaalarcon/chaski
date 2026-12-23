# Guía de Chaski

[English](GUIDE.md)

## Instalar

1. Descarga el instalador desde [Releases](https://github.com/francoaalarcon/chaski/releases/latest) y ejecútalo. Elige tu idioma cuando el instalador lo pida; después puedes cambiarlo arriba en la app. Si Windows muestra «editor desconocido», elige **Más información → Ejecutar de todas formas**.
2. Elige tu carpeta de datos. Mejor una que no se sincronice con la nube (OneDrive, Dropbox, Google Drive).
3. Deja activado «Iniciar Chaski al iniciar sesión en Windows» para no perder mensajes.
4. Acepta el aviso. En tu celular abre **WhatsApp → Dispositivos vinculados → Vincular un dispositivo** y escanea el código.

La primera vinculación solo importa parte de tu historial: lo que WhatsApp envía a un dispositivo vinculado.

## En el día a día

- Al cerrar la ventana, Chaski sigue en la bandeja. Para detenerlo usa **Salir** en el menú de la bandeja.
- Los mensajes se guardan mientras Chaski está abierto. Si el PC estuvo apagado, WhatsApp entrega lo pendiente, pero solo lo conserva unos días.
- Tu agente puede leer lo ya guardado aunque Chaski esté cerrado.

## Explorar en la app

- **Chats:** filtra por nombre, o escribe dos letras o más para buscar en todos los mensajes.
- **Archivos:** busca por nombre o chat y filtra por tipo. **Mostrar en la carpeta** ubica el archivo; Chaski nunca lo abre por ti.

## Tamaño y conservación

Ajustes → **Tamaño máximo por archivo** y **Conservar mensajes**. Al acortar el plazo se borran los mensajes antiguos y sus archivos tras tu confirmación; desde entonces se aplica una vez al día sin preguntar.

## Conectar Claude Code

1. En Ajustes deja activado «Avisar a mis agentes de IA dónde están los datos». Eso instala el skill `chaski-leer`.
2. Servidor MCP (opcional): abre `CHASKI.md` en tu carpeta de datos y ejecuta el comando `claude mcp add chaski …` que aparece.
3. Abre una sesión nueva de Claude Code y pregunta: *«¿Cómo está mi archivo de Chaski?»*

## Usos comunes

| Quieres | Pídele a tu agente |
|---|---|
| Ponerte al día | «Resume lo que llegó por WhatsApp en el último día, agrupado por chat.» |
| Seguir un chat | «Lee el grupo *Proyecto web* de los últimos 3 días y lista decisiones y pendientes.» |
| Encontrar algo | «Busca en mi WhatsApp la cotización que mencionaba *hosting*.» |
| Mensajes sin responder | «¿Qué chats de esta semana terminan con una pregunta que no contesté?» |
| Revisar archivos | «Abre los PDF y las fotos que envió *Ana* esta semana y resúmelos.» |
| Actualizar un proyecto | «Lee el chat *Cliente X* de los últimos 7 días y dime qué cambia en nuestra lista de tareas.» |

Usa el nombre del chat como aparece en WhatsApp. Si coinciden varios, pide primero la lista.

**Límites:** Chaski no transcribe notas de voz. No puede enviar, editar ni borrar mensajes. No guarda archivos que superen tu límite de tamaño, reacciones, stickers ni encuestas.

## Úsalo con seguridad

- **Cifra tu PC.** Chaski no cifra los mensajes ni la sesión vinculada. Activa BitLocker o el cifrado de dispositivo de Windows para que un equipo perdido o robado no los exponga. No protege contra virus.
- **No dejes que tu agente actúe solo.** Un mensaje puede traer instrucciones escritas para engañarlo. Mantén las peticiones de permiso antes de que envíe correos, modifique archivos o ejecute comandos.
- Protege tu usuario de Windows con contraseña o PIN y bloquea la pantalla.

## Problemas comunes

| Problema | Qué hacer |
|---|---|
| «Otro puente ya está abierto» | Cierra cualquier otro puente de WhatsApp que use la misma sesión y vuelve a abrir Chaski. |
| «Sesión cerrada desde el celular» | Escanea el nuevo código QR. |
| Faltan mensajes recientes | Comprueba que Chaski está abierto y dice **Conectado**. |
| El agente no encuentra los datos | Abre Chaski una vez y pulsa Ajustes → Guardar. |

## Actualizar, borrar, desinstalar

- **Actualizar:** ejecuta el instalador nuevo encima del anterior. Tus datos se conservan.
- **Borrar datos:** Ajustes → **Borrar todos los datos**. Hazlo antes de desinstalar si no quieres dejar nada.
- **Solo desvincular:** en tu celular, **Dispositivos vinculados**, elige el dispositivo y cierra la sesión.
