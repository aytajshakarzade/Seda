import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
const dir = 'public/runtime/'
mkdirSync(dir + 'wasm', { recursive: true })
const whisper = 'node_modules/@fugood/node-whisper-wasm/'
for (const file of ['index.js', 'wasm/whisper-node.js', 'wasm/whisper-node.wasm'])
  copyFileSync(whisper + file, dir + file)
for (const file of ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs', 'ort.wasm.min.mjs'])
  copyFileSync('node_modules/onnxruntime-web/dist/' + file, dir + file)
function asset(file, url, digest) {
  const valid = () =>
    existsSync(dir + file) &&
    createHash('sha256')
      .update(readFileSync(dir + file))
      .digest('hex') === digest
  if (!valid())
    execFileSync('curl', ['-fsSL', '--retry', '3', '--max-time', '180', url, '-o', dir + file], {
      stdio: 'inherit',
    })
  if (!valid()) throw Error('Model integrity check failed for ' + file)
}
asset(
  'voice.onnx',
  'https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-recongition-models/wespeaker_en_voxceleb_resnet34_LM.onnx',
  'ce2c5db3fb2c438f1d58de35577c951bc27ea0d41ef74968de4a480a1a59e39b',
)
asset(
  'vad.onnx',
  'https://raw.githubusercontent.com/SYSTRAN/faster-whisper/v1.2.1/faster_whisper/assets/silero_vad_v6.onnx',
  '4cbf549b8326f60f80f2536d9eefeb450a9abe83365a098031c89719f1be17d2',
)
