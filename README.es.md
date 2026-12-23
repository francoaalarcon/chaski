# Chaski

**Tu WhatsApp, guardado en tu PC y listo para tu agente de IA.** [English](README.md) · [Web](https://francoaalarcon.github.io/chaski/es.html) · [Video](https://francoaalarcon.github.io/chaski/assets/demo.mp4)

Chaski es una app para Windows que se vincula a tu WhatsApp como dispositivo vinculado, guarda tus mensajes y archivos en una carpeta de tu PC y permite que agentes de IA como Claude los lean. Es de **solo lectura**: nunca envía mensajes.

> **Lee esto primero.** Chaski es un cliente no oficial. No está afiliado a WhatsApp, Meta ni Anthropic. WhatsApp puede restringir o bloquear números que usan clientes no oficiales. Ser de solo lectura puede reducir ese riesgo, pero no lo elimina. Úsalo bajo tu responsabilidad.

![Panel de Chaski con datos simulados](docs/demo.gif)

## Instalación

1. Descarga `Chaski Setup x.y.z.exe` desde [Releases](https://github.com/francoaalarcon/chaski/releases/latest) y ejecútalo. El instalador aún no está firmado, así que Windows SmartScreen muestra «editor desconocido»: elige **Más información → Ejecutar de todas formas**. Puedes comparar el archivo con `SHA256SUMS.txt` del mismo release.
2. Elige dónde guardar tus datos.
3. Acepta el aviso y escanea el QR desde **WhatsApp → Dispositivos vinculados → Vincular un dispositivo**.

Deja Chaski abierto en la bandeja: los mensajes se guardan mientras está abierto.

Paso a paso y usos comunes: **[Guía](docs/GUIDE.es.md)**.

## Explorar y ajustar

- **Chats** y **Archivos** permiten buscar lo que Chaski guardó, sin agente de IA.
- Al instalar, y después en Ajustes, eliges el archivo más grande que se descarga (de 10 MB a 1 GB) y cuánto tiempo se guardan los mensajes (siempre, o de 30 a 365 días).

## Conecta tu agente de IA

- **Skill de Claude Code (`chaski-leer`):** deja activado «Avisar a mis agentes de IA dónde están los datos».
- **Servidor MCP:** abre `CHASKI.md` en tu carpeta de datos y ejecuta el comando `claude mcp add chaski …` que aparece. Herramientas: `chaski_status`, `chaski_list_chats`, `chaski_read_chat`, `chaski_search`.
- **Cualquier otro:** los mensajes son un objeto JSON por línea en `archive/messages.jsonl`.

## Privacidad y seguridad

- Los mensajes y archivos se quedan en la carpeta que elijas. No hay telemetría, publicidad ni servidor de Chaski.
- Chaski se conecta a WhatsApp, y a GitHub para dos cosas: la versión actual del protocolo de WhatsApp Web cada vez que se conecta, y la última versión de Chaski una vez al día (esta se puede apagar en Ajustes).
- Los archivos recibidos se marcan como descargados de Internet, así que Windows avisa antes de ejecutarlos. No ejecutes archivos que no esperabas.
- **Un agente de IA que lee tu archivo envía lo que lee a su proveedor.** Revisa las condiciones de ese proveedor.
- El archivo contiene mensajes de otras personas y no está cifrado. Protege tu PC y cumple las leyes de datos que te correspondan.
- Un mensaje puede contener texto escrito para manipular agentes de IA. Revisa qué se le permite hacer a tu agente.
- La sesión vinculada se guarda en `%APPDATA%\Chaski\auth`. Quien tenga una copia puede acceder a tu cuenta.
- Ajustes → **Borrar todos los datos** elimina mensajes, archivos, sesión y ajustes. Desinstalar no los borra.

## Más

Compilación desde el código y contribuciones: ver el [README en inglés](README.md) y [CONTRIBUTING.md](CONTRIBUTING.md).

## Apoya a Chaski

Chaski es gratis y de código abierto, sin publicidad y sin telemetría. Si te resulta útil, puedes [patrocinarlo en GitHub](https://github.com/sponsors/francoaalarcon). Patrocinar no compra funciones ni cambia la privacidad.

Licencia [MIT](LICENSE).
