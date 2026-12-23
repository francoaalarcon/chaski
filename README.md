# Chaski

**Your WhatsApp, saved on your PC, ready for your AI agent.** [Español](README.es.md) · [Website](https://francoaalarcon.github.io/chaski/) · [Video](https://francoaalarcon.github.io/chaski/assets/demo.mp4)

Chaski is a Windows app that links to your WhatsApp as a linked device, saves your messages and files to a folder on your PC, and lets AI agents such as Claude read them. It is **read-only**: it never sends messages.

> **Read this first.** Chaski is an unofficial client. It is not affiliated with WhatsApp, Meta or Anthropic. WhatsApp may restrict or block numbers that use unofficial clients. Being read-only may lower that risk, but does not remove it. Use it at your own risk.

![Chaski panel with simulated data](docs/demo.gif)

## Install

1. Download `Chaski Setup x.y.z.exe` from [Releases](https://github.com/francoaalarcon/chaski/releases/latest) and run it. The installer is not code-signed yet, so Windows SmartScreen shows "unknown publisher": choose **More info → Run anyway**. You can compare the file with `SHA256SUMS.txt` from the same release.
2. Choose where to save your data.
3. Accept the notice and scan the QR code from **WhatsApp → Linked devices → Link a device**.

Leave Chaski running in the tray: messages are saved while it is open.

Full walkthrough and common uses: **[Guide](docs/GUIDE.md)**.

## Browse and settings

- **Chats** and **Files** let you search what Chaski saved, without an AI agent.
- During setup, and later in Settings, choose the largest file to download (10 MB to 1 GB) and how long to keep messages (forever, or 30 to 365 days).

## Connect your AI agent

- **Claude Code skill (`chaski-leer`):** keep "Tell my AI agents where the data is" turned on.
- **MCP server:** open `CHASKI.md` in your data folder and run the `claude mcp add chaski …` command it shows. Tools: `chaski_status`, `chaski_list_chats`, `chaski_read_chat`, `chaski_search`.
- **Anything else:** messages are one JSON object per line in `archive/messages.jsonl`.

## Privacy and security

- Messages and files stay in the folder you choose. There is no telemetry, no ads and no Chaski server.
- Chaski connects to WhatsApp, and to GitHub for two things: the current WhatsApp Web protocol version each time it connects, and the latest Chaski version once a day (you can turn this one off in Settings).
- Files you receive are marked as downloaded from the internet, so Windows warns before running them. Do not run files you did not expect.
- **An AI agent that reads your archive sends what it reads to its provider.** Check that provider's terms.
- The archive holds other people's messages and is not encrypted. Protect your PC, and follow the data protection laws that apply to you.
- Messages can contain text written to manipulate AI agents. Review what your agent is allowed to do.
- The linked session is kept in `%APPDATA%\Chaski\auth`. Anyone with a copy can access your account.
- Settings → **Delete all data** removes messages, files, session and settings. Uninstalling alone keeps them.

## Build from source

Requires Windows and Node.js 24.

```
npm ci
npm test
npm run app:demo   # simulated data, no WhatsApp
npm run dist       # installer in dist/
```

Code comments are in Spanish. See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md).

## Support Chaski

Chaski is free and open source, with no ads and no telemetry. If it is useful to you, you can [sponsor it on GitHub](https://github.com/sponsors/francoaalarcon). Sponsoring does not buy features or change the privacy policy.

## License

[MIT](LICENSE)
