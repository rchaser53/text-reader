// voicevox-read.js
// Node.js 18+ 推奨
// 先に VOICEVOX Engine を起動しておく: http://127.0.0.1:50021

const fs = require("fs/promises");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");

const execFileAsync = promisify(execFile);

const VOICEVOX_URL = "http://127.0.0.1:50021";
const SPEAKER_ID = 1; // 例: ずんだもん ノーマル
const MAX_CHARS = 180;
const OUTPUT = "output.wav";

function splitText(text, maxChars = MAX_CHARS) {
  const normalized = text.replace(/\r\n/g, "\n").trim();

  // 空行を保持しつつ文単位で分割
  const paragraphs = normalized
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks = [];

  for (const paragraph of paragraphs) {
    const sentences =
      paragraph.match(/[^。！？!?]+[。！？!?]?/g) ?? [paragraph];

    let current = "";

    for (const sentence of sentences) {
      if ((current + sentence).length <= maxChars) {
        current += sentence;
      } else {
        if (current) chunks.push(current);

        if (sentence.length <= maxChars) {
          current = sentence;
        } else {
          // 長すぎる1文は強制分割
          for (let i = 0; i < sentence.length; i += maxChars) {
            chunks.push(sentence.slice(i, i + maxChars));
          }
          current = "";
        }
      }
    }

    if (current) {
      chunks.push(current);
    }
  }

  return chunks.filter(Boolean);
}

async function voicevoxAudioQuery(text) {
  const url =
    `${VOICEVOX_URL}/audio_query` +
    `?speaker=${SPEAKER_ID}` +
    `&text=${encodeURIComponent(text)}`;

  const res = await fetch(url, {
    method: "POST",
  });

  if (!res.ok) {
    throw new Error(
      `audio_query failed: ${res.status} ${await res.text()}`
    );
  }

  return res.json();
}

async function voicevoxSynthesis(query) {
  const url = `${VOICEVOX_URL}/synthesis?speaker=${SPEAKER_ID}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(query),
  });

  if (!res.ok) {
    throw new Error(
      `synthesis failed: ${res.status} ${await res.text()}`
    );
  }

  return Buffer.from(await res.arrayBuffer());
}

async function concatWavFiles(files, output) {
  const listPath = "wav-list.txt";

  const listContent = files
    .map(
      (file) =>
        `file '${path.resolve(file).replace(/'/g, "'\\''")}'`
    )
    .join("\n");

  await fs.writeFile(listPath, listContent);

  await execFileAsync("ffmpeg", [
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    listPath,
    "-c",
    "copy",
    output,
  ]);

  await fs.rm(listPath, { force: true });
}

async function main() {
  const textFilePath = process.argv[2];

  if (!textFilePath) {
    console.error(
      "使い方: node voicevox-read.js <text-file>"
    );
    process.exit(1);
  }

  const resolvedPath = path.resolve(textFilePath);

  try {
    await fs.access(resolvedPath);
  } catch {
    console.error(`ファイルが見つかりません: ${resolvedPath}`);
    process.exit(1);
  }

  console.log(`テキスト読込: ${resolvedPath}`);

  const inputText = await fs.readFile(
    resolvedPath,
    "utf-8"
  );

  const chunks = splitText(inputText);

  console.log(`分割数: ${chunks.length}`);

  const tmpDir = "voicevox_tmp";
  await fs.mkdir(tmpDir, { recursive: true });

  const wavFiles = [];

  for (let i = 0; i < chunks.length; i++) {
    const text = chunks[i];

    console.log(
      `[${i + 1}/${chunks.length}] ${text.slice(0, 40)}...`
    );

    const query = await voicevoxAudioQuery(text);
    const wav = await voicevoxSynthesis(query);

    const filePath = path.join(
      tmpDir,
      `${String(i).padStart(4, "0")}.wav`
    );

    await fs.writeFile(filePath, wav);
    wavFiles.push(filePath);
  }

  console.log("音声結合中...");

  await concatWavFiles(wavFiles, OUTPUT);

  await fs.rm(tmpDir, {
    recursive: true,
    force: true,
  });

  console.log(`完了: ${OUTPUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});