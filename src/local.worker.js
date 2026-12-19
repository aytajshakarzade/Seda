import FFT from 'fft.js'

const HZ = 16000
const url =
  'https://huggingface.co/mirza234/azerbaijani-whisper-small-ggml/resolve/a932c6bdf49ea5e16604795d8ee8e12845e14286/ggml-azerbaijani-whisper-small-q5_0.bin'
const hash = 'b38d6434d25e1cd4b2ea424ac7ce76b62f2c0457977b165cd61f2ab28330d625'
const runtime = (file) => import(/* @vite-ignore */ '/runtime/' + file)
let ort, vad, voice, whisper
async function voices() {
  if (voice) return
  ort = await runtime('ort.wasm.min.mjs')
  ort.env.wasm.numThreads = 1
  ort.env.wasm.wasmPaths = self.location.origin + '/runtime/'
  const open = (file) =>
    ort.InferenceSession.create('/runtime/' + file + '.onnx', { executionProviders: ['wasm'] })
  vad = await open('vad')
  voice = await open('voice')
}
async function weights(progress) {
  let cache
  try {
    cache = await caches.open('seda-weights-v1')
  } catch {}
  const stored = await cache?.match(url)
  let bytes
  if (stored) bytes = await stored.arrayBuffer()
  else {
    progress(0)
    const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' })
    if (!response.ok) throw Error('Model HTTP ' + response.status)
    const reader = response.body.getReader(),
      chunks = []
    let length = 0,
      last = 0
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      chunks.push(value)
      length += value.length
      if (length > 175209680) throw Error('Model size')
      const n = Math.min(100, Math.floor(length / 1752096.8))
      if (n !== last) {
        progress(n)
        last = n
      }
    }
    bytes = await new Blob(chunks).arrayBuffer()
  }
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  if (Array.from(digest, (x) => x.toString(16).padStart(2, '0')).join('') !== hash) {
    await cache?.delete(url)
    throw Error('Model digest')
  }
  if (!stored)
    try {
      await cache?.put(url, new Response(bytes))
    } catch {}
  return bytes
}
async function speechModel(progress) {
  if (whisper) return
  const { initWhisper, configureWasm } = await runtime('index.js')
  configureWasm({ threads: false, worker: false })
  let link
  try {
    link = URL.createObjectURL(new Blob([await weights(progress)], { type: 'application/octet-stream' }))
    whisper = await initWhisper({ filePath: link, cacheModel: false, useGpu: false })
  } finally {
    if (link) URL.revokeObjectURL(link)
  }
}
// Kaldi-compatible 80-channel log mel features with cepstral mean normalisation.
const fft = new FFT(512)
const win = Float32Array.from(
  { length: 400 },
  (_, i) => (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / 399)) ** 0.85,
)
const mel = (x) => 1127 * Math.log1p(x / 700)
const filters = Array.from({ length: 80 }, (_, k) => {
  const weights = []
  for (let j = 0; j < 256; j++) {
    const peak = ((mel((j * HZ) / 512) - mel(20)) * 81) / (mel(7600) - mel(20))
    const w = 1 - Math.abs(peak - k - 1)
    if (w > 0) weights.push([j, w])
  }
  return weights
})
function fbank(x) {
  const n = 1 + Math.floor((x.length - 400) / 160)
  const out = new Float32Array(n * 80),
    means = new Float64Array(80)
  const frame = new Float64Array(512),
    spectrum = fft.createComplexArray(),
    power = new Float64Array(256)
  for (let i = 0; i < n; i++) {
    let mean = 0,
      offset = i * 160
    for (let k = 0; k < 400; k++) mean += x[offset + k]
    mean /= 400
    let prev = x[offset] - mean
    for (let k = 0; k < 400; k++) {
      const v = x[offset + k] - mean
      frame[k] = (v - 0.97 * prev) * win[k] * 32768
      prev = v
    }
    fft.realTransform(spectrum, frame)
    for (let k = 0; k < 256; k++) power[k] = spectrum[k * 2] ** 2 + spectrum[k * 2 + 1] ** 2
    for (let k = 0; k < 80; k++) {
      let v = 0
      for (const [j, w] of filters[k]) v += power[j] * w
      out[80 * i + k] = Math.log(Math.max(1.192e-7, v))
      means[k] += out[80 * i + k] / n
    }
  }
  for (let j = 0; j < out.length; j++) out[j] -= means[j % 80]
  return out
}
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
const norm = (a) => {
  const len = Math.sqrt(dot(a, a)) || 1
  return Array.from(a, (x) => x / len)
}
async function embed(audio) {
  const feats = fbank(audio)
  const result = await voice.run({ feats: new ort.Tensor('float32', feats, [1, feats.length / 80, 80]) })
  return norm(result.embs.data)
}
async function speech(x) {
  const n = Math.ceil(x.length / 512)
  const frames = new Float32Array(n * 576)
  for (let i = 0; i < n; i++)
    frames.set(x.subarray(Math.max(0, i * 512 - 64), (i + 1) * 512), i * 576 + (i === 0 ? 64 : 0))
  const zero = () => new ort.Tensor('float32', new Float32Array(128), [1, 1, 128])
  const { speech_probs } = await vad.run({
    input: new ort.Tensor('float32', frames, [n, 576]),
    h: zero(),
    c: zero(),
  })
  const spans = []
  let start = -1,
    last = -1
  for (let i = 0; i < n; i++) {
    if (speech_probs.data[i] > (start >= 0 ? 0.28 : 0.42)) {
      if (start < 0) start = i
      last = i
    }
    if (start >= 0 && (i - last >= 10 || i === n - 1)) {
      if (last - start >= 7) {
        const a = Math.max(0, start * 512 - 1600),
          b = Math.min((last + 1) * 512 + 1600, x.length)
        const count = Math.ceil((b - a) / (4.8 * HZ))
        for (let k = 0; k < count; k++)
          spans.push([
            a + Math.floor(((b - a) * k) / count),
            a + Math.floor(((b - a) * (k + 1)) / count),
          ])
      }
      start = -1
    }
  }
  return spans
}
async function enroll(x) {
  const spans = await speech(x)
  const raw = new Float32Array(x.length)
  let n = 0
  for (const [a, b] of spans) {
    raw.set(x.subarray(a, b), n)
    n += b - a
  }
  if (n < 7 * HZ) throw Error('Ən azı 7 saniyə aydın nitq lazımdır. Mətni sona qədər oxuyun.')
  const count = Math.max(2, Math.round(n / (4 * HZ)))
  const all = []
  for (let i = 0; i < count; i++)
    all.push(await embed(raw.subarray(Math.floor((n * i) / count), Math.floor((n * (i + 1)) / count))))
  const vector = norm(all.reduce((v, p) => v.map((x, i) => x + p[i])))
  if (all.filter((v) => dot(v, vector) < 0.46).length > count / 2)
    throw Error('Səs aydın deyil. Sakit yerdə yalnız öz səsinizi yazın.')
  return { duration: Math.round(n / HZ), vector }
}
async function cluster(x, spans, reference, centers) {
  const groups = []
  for (const [a, b] of spans) {
    let role = 'unknown',
      speaker = 0
    if (b - a >= HZ * 0.8) {
      const v = await embed(x.subarray(a, b))
      const scores = centers.map((c) => dot(c, v)),
        best = Math.max(...scores)
      if (best >= 0.4) {
        const i = scores.indexOf(best)
        centers[i] = norm(centers[i].map((old, k) => 3 * old + v[k]))
        speaker = i + 1
      } else if (centers.length < 24 && b - a >= HZ * 1.2) speaker = centers.push(v)
      if (reference && b - a >= HZ * 1.2) {
        const score = dot(reference, v)
        if (score >= 0.42) role = 'teacher'
        else if (score < 0.31) role = 'other'
      }
    }
    const prev = groups.at(-1)
    if (
      speaker &&
      prev?.speaker === speaker &&
      prev.role === role &&
      a - prev.b < 1.1 * HZ &&
      b - prev.a < 17 * HZ
    )
      prev.b = b
    else groups.push({ a, b, role, speaker })
  }
  return groups
}
async function analyze(x, params) {
  const duration = x.length / HZ,
    segments = [],
    centers = params.centers || []
  const update = (status, progress) => postMessage({ status, progress, segments, duration })
  update('queued', 0)
  try {
    await voices()
  } catch (e) {
    console.error(e)
    throw Error('Səs modeli yüklənmədi. İnternet bağlantısını yoxlayın.')
  }
  if (params.enroll) return enroll(x)
  for (let left = 0; left < x.length; left += HZ * 90) {
    const clip = x.subarray(left, left + HZ * 90)
    const spans = await speech(clip)
    const groups = await cluster(clip, spans, params.profile, centers)
    if (groups.length)
      try {
        await speechModel((p) => update('weights', p))
      } catch (e) {
        console.error(e)
        throw Error(
          'Whisper modeli açıla bilmədi. İnternet bağlantısını, Hugging Face girişini və cihazın yaddaşını yoxlayın.',
        )
      }
    for (const { a, b, speaker, role } of groups) {
      update('running', Math.floor(((a + left) * 100) / x.length))
      const audio = new Float32Array(Math.max(24000, b - a + 4800))
      audio.set(clip.subarray(a, b), 1200)
      const response = await whisper.transcribeData(audio, {
        language: 'az',
        audioCtx: 'auto',
        temperature: 0,
        temperatureInc: 0,
        beamSize: 1,
        bestOf: 1,
        singleSegment: true,
        maxTokens: Math.min(420, Math.ceil((22 * (b - a)) / HZ) + 20),
      }).promise
      const text = response.result.trim()
      if (text) segments.push({ start: (a + left) / HZ, end: (b + left) / HZ, text, speaker, role })
      update('running', Math.round(((b + left) * 100) / x.length))
    }
  }
  return { duration, segments, centers: params.live ? centers : [], status: 'done', progress: 100 }
}
self.onmessage = async ({ data }) => {
  try {
    postMessage({ result: await analyze(data.samples, data.params) })
  } catch (e) {
    postMessage({ error: e.message || 'Emal uğursuz oldu. Yenidən sınayın.' })
  }
}
