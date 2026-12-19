export function wave(arr) {
  let size = arr.reduce((v, x) => v + x.byteLength, 0)
  const h = new DataView(new ArrayBuffer(44))
  const str = (at, s) => [...s].forEach((c, i) => h.setUint8(at + i, c.charCodeAt(0)))
  const u = (at, v) => h.setUint32(at, v, true),
    short = (at, v) => h.setUint16(at, v, true)
  str(0, 'RIFF')
  u(4, 36 + size)
  str(8, 'WAVEfmt ')
  u(16, 16)
  short(20, 1)
  short(22, 1)
  u(24, 16000)
  u(28, 32000)
  short(32, 2)
  short(34, 16)
  str(36, 'data')
  u(40, size)
  return new Blob([h, ...arr], { type: 'audio/wav' })
}
export async function listen(tick, onChunk, onEnd, device) {
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode)
    throw Error('Mikrofon üçün səhifəni Chrome brauzerində HTTPS və ya localhost ilə açın.')
  let stream, ctx, node, src, finish
  const close = () => {
    node?.disconnect()
    src?.disconnect()
    stream?.getTracks().forEach((t) => t.stop())
    ctx?.close().catch(() => {})
  }
  try {
    ctx = new AudioContext({ sampleRate: 16000 })
    await ctx.resume()
    await ctx.audioWorklet.addModule('/mic.js')
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        autoGainControl: true,
        noiseSuppression: true,
        ...(device ? { deviceId: { exact: device } } : {}),
      },
    })
    src = ctx.createMediaStreamSource(stream)
    node = new AudioWorkletNode(ctx, 'seda-input')
    const all = []
    let part = [],
      size = 0,
      blank = 0,
      start = 0,
      ended = false
    function flush() {
      if (onChunk && size - start >= 8000) onChunk(wave(part), start / 16000)
      start = size
      part = []
    }
    node.port.onmessage = ({ data: { buf, level, done } }) => {
      if (buf) {
        all.push(buf)
        size += buf.length
        if (onChunk) {
          part.push(buf)
          blank = level < 0.025 ? blank + 1 : 0
          if ((size - start >= 160000 && blank >= 3) || size - start >= 288000) flush()
        }
        tick(size / 16000, level)
      }
      if (done) finish?.()
    }
    src.connect(node)
    node.connect(ctx.destination)
    stream.getAudioTracks()[0].onended = () => {
      if (!ended) onEnd?.()
    }
    return {
      pause: (b) => node.port.postMessage(b ? 'pause' : 'resume'),
      async stop(cancel = false) {
        if (ended) return
        ended = true
        if (!cancel) {
          await new Promise((res) => {
            finish = res
            node.port.postMessage('end')
            setTimeout(res, 500)
          })
          flush()
        }
        node.port.onmessage = null
        close()
        return { blob: wave(all), duration: size / 16000 }
      },
    }
  } catch (e) {
    close()
    throw Error(
      e.name === 'NotAllowedError'
        ? 'Mikrofona icazə verilmədi. Brauzerin sayt ayarlarından mikrofona icazə verin və yenidən sınayın.'
        : 'Mikrofona qoşulmaq olmadı. Mikrofonu yoxlayın və ya səs faylı yükləyin.',
    )
  }
}
