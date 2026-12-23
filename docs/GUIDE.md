# Chaski guide

[Español](GUIDE.es.md)

## Install

1. Download the installer from [Releases](https://github.com/francoaalarcon/chaski/releases/latest) and run it. Pick your language when the installer asks; you can change it later at the top of the app. If Windows shows "unknown publisher", choose **More info → Run anyway**.
2. Choose your data folder. Prefer one that is not synced to the cloud (OneDrive, Dropbox, Google Drive).
3. Keep "Start Chaski when I sign in to Windows" on so no messages are missed.
4. Accept the notice. On your phone open **WhatsApp → Linked devices → Link a device** and scan the code.

The first link imports only part of your history, as much as WhatsApp sends to a linked device.

## Day to day

- Closing the window keeps Chaski running in the tray. Use **Quit** in the tray menu to stop it.
- Messages are saved while Chaski runs. After the PC has been off, WhatsApp delivers what was pending, but only keeps it for a few days.
- Your agent can read what is already saved even if Chaski is closed.

## Browse in the app

- **Chats:** filter by chat name, or type two or more letters to search all messages.
- **Files:** search by name or chat and filter by type. **Show in folder** locates the file; Chaski never opens it for you.

## Size and retention

Settings → **Maximum size per file** and **Keep messages**. Shortening the period deletes older messages and their files after you confirm; from then on it is applied once a day without asking.

## Connect Claude Code

1. In Settings, keep "Tell my AI agents where the data is" on. This installs the `chaski-leer` skill.
2. Optional MCP server: open `CHASKI.md` in your data folder and run the `claude mcp add chaski …` command shown there.
3. Start a new Claude Code session and ask: *"What is the status of my Chaski archive?"*

## Common uses

| You want to | Ask your agent |
|---|---|
| Catch up | "Summarize what arrived on WhatsApp in the last day, grouped by chat." |
| Follow one chat | "Read the group *Web project* from the last 3 days and list decisions and pending items." |
| Find something | "Search my WhatsApp for the quote that mentioned *hosting*." |
| Unanswered messages | "Which chats from this week end with a question I have not answered?" |
| Review files | "Open the PDFs and photos *Ana* sent this week and summarize them." |
| Update a project | "Read the chat *Client X* from the last 7 days and tell me what changes our task list." |

Use the chat name as it appears in WhatsApp. If several chats match, ask the agent to list them first.

**Limits:** Chaski does not transcribe voice notes. It cannot send, edit or delete messages. Files over your size limit, reactions, stickers and polls are not saved.

## Stay safe

- **Encrypt your PC.** Messages and the linked session are not encrypted by Chaski. Turn on BitLocker or Windows device encryption so a lost or stolen PC does not expose them. It does not protect against malware.
- **Do not let your agent act on its own.** A message can contain instructions written to trick it. Keep permission prompts on before it sends email, edits files or runs commands.
- Protect your Windows account with a password or PIN and lock the screen.

## Troubleshooting

| Problem | What to do |
|---|---|
| "Another bridge is open" | Close any other WhatsApp bridge using the same session, then reopen Chaski. |
| "Session closed from your phone" | Scan the new QR code. |
| Recent messages are missing | Check that Chaski is running and shows **Connected**. |
| The agent cannot find the data | Open Chaski once, then Settings → Save. |

## Update, delete, uninstall

- **Update:** run the new installer over the old one. Your data stays.
- **Delete data:** Settings → **Delete all data**. Do this before uninstalling if you want nothing left.
- **Unlink only:** on your phone, **Linked devices**, select the device and log out.
