# Text Reader

テキストファイルを VOICEVOX Engine で音声合成し、1つの WAV ファイルとして出力する Node.js スクリプトです。

## 必要なもの

- Node.js 18 以上
- VOICEVOX Engine
- ffmpeg

VOICEVOX Engine は事前に起動しておいてください。スクリプトは以下のエンドポイントに接続します。

```text
http://127.0.0.1:50021
```

## 使い方

読み上げたいテキストをファイルに保存してから、以下を実行します。

```bash
node index.js text.txt
```

処理が完了すると、カレントディレクトリに `output.wav` が作成されます。

## 入力ファイル

入力ファイルは UTF-8 のテキストファイルを想定しています。例として `text.txt` が含まれています。

```text
ててててとてとっててとりす
どうしてこんな目に
```

## 処理内容

- 入力テキストを読み込む
- 空行を除き、文単位で最大 180 文字ごとに分割する
- 各テキスト片を VOICEVOX Engine に送信して WAV を生成する
- 一時ディレクトリ `voicevox_tmp` に分割 WAV を保存する
- ffmpeg で分割 WAV を結合して `output.wav` を作成する
- 一時ファイルを削除する

## 設定

現在の主な設定値は `index.js` 内で定義されています。

```js
const VOICEVOX_URL = "http://127.0.0.1:50021";
const SPEAKER_ID = 1;
const MAX_CHARS = 180;
const OUTPUT = "output.wav";
```

話者、分割文字数、出力ファイル名を変更したい場合は、これらの値を編集してください。

## 注意点

- VOICEVOX Engine が起動していない場合、音声生成に失敗します。
- ffmpeg がインストールされていない、または PATH が通っていない場合、音声結合に失敗します。
- `output.wav` が既に存在する場合は上書きされます。
