# Google Home Hub Audio CLI

Google Home Hub にローカル音声ファイルをキャスト再生するための CLI です。

## Requirements

- Node.js 22+
- `ffmpeg` (`wav` 入力時に必要)
- Google Home Hub と同一 LAN

## Commands

- `ghh-audio devices`
- `ghh-audio config show`
- `ghh-audio config set-device "<device name>"`
- `ghh-audio play <file> [--device <name>] [--host <ip-or-host>] [--port <number>]`
- `ghh-audio speak <text> [--device <name>] [--host <ip-or-host>] [--port <number>] [--sbv2-root <path>] [--python <path>] [--model-name <name>] [--tts-device <cpu|cuda>]`
- `ghh-audio stop [--device <name>]`

## Notes

- `mp3` はそのまま配信します。
- `wav` は再生前に一時 `mp3` へ変換します。
- `speak` は Style-Bert-VITS2 で wav を生成してから、その wav を Google Home Hub に送ります。
- `speak` の既定値は、同じ `codex` フォルダ内にある `Style-Bert-VITS2` リポジトリと `venv_uv` 環境を使います。別の場所を使う場合は `--sbv2-root` と `--python` を指定してください。
- `--device` と設定ファイルのどちらも無い場合は、検出したデバイスから対話選択します。
