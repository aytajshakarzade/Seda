// All audio stays in this origin. Only model weights are downloaded.
let worker,
  tail = Promise.resolve(),
  expiry
function dispose() {
  worker?.terminate()
  worker = undefined
}
async function convert(blob, limit) {
  let audio
  try {
    audio = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await blob.arrayBuffer())
  } catch {
    throw Error('Səs oxunmadı. MP3 və ya WAV faylı ilə yenidən sınayın.')
  }
  if (audio.duration > limit) throw Error('Fayl ' + limit / 60 + ' dəqiqədən uzun ola bilməz.')
  if (audio.duration < 0.5) throw Error('Yazı çox qısadır.')
  const data = new Float32Array(audio.length)
  for (let n = 0; n < audio.numberOfChannels; n++) {
    const lane = audio.getChannelData(n)
    for (let i = 0; i < lane.length; i++) data[i] += lane[i] / audio.numberOfChannels
  }
  return data
}
async function job(blob, params, signal, progress) {
  if (signal?.aborted) throw Error('Ləğv edildi')
  const samples = await convert(blob, params.enroll ? 120 : 7200)
  if (signal?.aborted) throw Error('Ləğv edildi')
  clearTimeout(expiry)
  if (!worker) worker = new Worker(new URL('./local.worker.js', import.meta.url), { type: 'module' })
  try {
    return await new Promise((resolve, reject) => {
      const abort = () => {
        dispose()
        reject(Error('Ləğv edildi'))
      }
      const complete = (fn, value) => {
        signal?.removeEventListener('abort', abort)
        fn(value)
      }
      signal?.addEventListener('abort', abort, { once: true })
      worker.onerror = () => {
        dispose()
        complete(reject, Error('Səs mühərriki açılmadı. Chrome-un son versiyasında yenidən sınayın.'))
      }
      worker.onmessage = ({ data }) => {
        if (data.error) {
          dispose()
          complete(reject, Error(data.error))
        } else if (data.result) complete(resolve, data.result)
        else progress?.(data)
      }
      worker.postMessage({ samples, params }, [samples.buffer])
    })
  } finally {
    expiry = setTimeout(dispose, 180000)
  }
}
export function localJob(...args) {
  const next = tail.then(() => job(...args))
  tail = next.catch(() => {})
  return next
}
