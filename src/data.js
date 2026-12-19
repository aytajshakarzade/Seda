export const clock = (n) => {
  const i = Math.max(0, Math.floor(n || 0)),
    pad = (x) => String(x).padStart(2, '0')
  return (
    (i >= 3600 ? pad(Math.floor(i / 3600)) + ':' : '') + pad(Math.floor(i / 60) % 60) + ':' + pad(i % 60)
  )
}
const months = 'yanvar fevral mart aprel may iyun iyul avqust sentyabr oktyabr noyabr dekabr'.split(' ')
export function dateStr(n, long = false) {
  const d = new Date(n),
    month = months[d.getMonth()]
  return d.getDate() + ' ' + (long ? month : month.slice(0, 3)) + ' ' + d.getFullYear()
}
export const lower = (s) => s.toLocaleLowerCase('az-AZ')
export const roleName = (s) =>
  ({ teacher: 'Müəllim', student: 'Tələbə', other: 'Digər səs' })[s.role] ||
  (s.speaker ? 'Səs ' + s.speaker : 'Naməlum')
const words = (s) => lower(s).match(/[\p{L}\p{N}]+/gu) || []
const sum = (a) => a.reduce((v, w) => v + w, 0)
const filler = new Set(
  words(
    'ki bu bir ilə və o də da olan daha ol hər isə üçün sonra belə biz yəni necə görə çox hansı onu onun bunu artıq kimi nə mən siz sizcə indi barədə beləliklə dərs bugün salam gələn gün olanlar əvvəlcə',
  ),
)
const sentences = (s) =>
  s
    .match(/[^.!?\n]+[.!?]*/g)
    ?.map((x) => x.trim())
    .filter(Boolean) || []
// Transparent, teacher-only classroom indicators. Each item is scored on a 0–100 scale.
export function report(l) {
  const ts = l.segments.filter((s) => s.role === 'teacher' && s.text.trim())
  const duration = sum(ts.map((s) => s.end - s.start))
  const text = ts.map((s) => s.text).join(' ')
  const sentencesList = ts.flatMap((s) => sentences(s.text))
  const tokens = words(text)
  const speed = duration ? Math.round((tokens.length * 60) / duration) : 0
  const rate = Math.round((100 * duration) / (sum(l.segments.map((s) => s.end - s.start)) || 1))
  const tests = [
    /bu gün|dərsimiz|dərsdə|məqsəd|mövzu/u,
    /əvvəlcə|sonra|başlayaq|əvvəl|növbəti|birinci|əvvəlki|araşdır|öyrən/u,
    /nəticə|yekun|beləliklə|ümumiləş|xülasə|deməli/u,
  ]
  const hits = (regex) => sentencesList.filter((s) => regex.test(lower(s)))
  const structure = tests.map((t) => hits(t)[0]).filter(Boolean)
  const examples = hits(/məsələn|nümunə|misal|təsəvvür|düşünün|tutaq ki|örnək/)
  const questions = hits(/\?|sizcə|necə düşünür|fikrinizcə|kim deyə|sualınız|nə üçün|izah edin|tapın/)
  const planned = [
    ...new Set(
      (l.topics || '')
        .split(/[,;\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ]
  const found = planned.filter((t) => lower(text).includes(lower(t)))
  const typical = Math.max(1, Math.ceil(duration / 300))
  const avg = tokens.length / Math.max(1, sentencesList.length)
  const metrics = [
    [
      'Dərsin quruluşu',
      Math.round((structure.length * 100) / 3),
      structure.length + ' / 3 mərhələ',
      'Giriş, izah və yekun üçün açar ifadələr axtarılır.',
      'Məqsədi girişdə deyin, sonda əsas fikirləri ümumiləşdirin.',
      structure,
    ],
    [
      'Praktik nümunələr',
      Math.min(100, Math.round((100 * examples.length) / typical)),
      examples.length + ' cümlə',
      'Hər 5 dəqiqəyə ən azı bir misal və ya nümunə ifadəsi.',
      'Mövzunu konkret bir misalla əlaqələndirin.',
      examples,
    ],
    [
      'Auditoriyaya müraciət',
      Math.min(100, Math.round((100 * questions.length) / typical)),
      questions.length + ' cümlə',
      'Hər 5 dəqiqəyə bir sual və ya tapşırıq ifadəsi.',
      'Tələbələrə açıq sual verib cavab üçün vaxt ayırın.',
      questions,
    ],
    [
      'Nitq tempi',
      Math.max(0, Math.round(100 - Math.max(0, 100 - speed, speed - 155) * 0.85)),
      speed + ' söz/dəq',
      '100–155 söz/dəq hədəfindən hər söz fərqi 0,85 bal azaldır.',
      speed > 155
        ? 'Əsas fikirlər arasında daha çox fasilə verin.'
        : 'Qısa hissələri ardıcıl izah edin və fasilələri nəzərdən keçirin.',
      [],
    ],
    [
      'Cümlələrin uzunluğu',
      Math.max(0, Math.round(100 - Math.max(0, avg - 16, 6 - avg) * 5)),
      avg.toFixed(1).replace('.', ',') + ' söz/cümlə',
      'Orta 6–16 söz aralığından hər söz fərqi 5 bal azaldır. Durğu işarələrindən asılıdır.',
      'Uzun izahları daha qısa, tam cümlələrə bölün.',
      [],
    ],
  ]
  if (planned.length)
    metrics.push([
      'Dərs planı',
      Math.round((100 * found.length) / planned.length),
      found.length + ' / ' + planned.length + ' mövzu',
      'Müəllimin nitqində plan ifadələri hərfi uyğunluqla axtarılır.',
      'Mətndə tapılmadı · ' + planned.filter((t) => !found.includes(t)).join(', '),
      found,
    ])
  const freq = {}
  for (const t of tokens) if (!filler.has(t) && t.length >= 4) freq[t] = (freq[t] || 0) + 1
  const terms = Object.keys(freq)
    .sort((a, b) => freq[b] - freq[a])
    .slice(0, 6)
  const summary = sentencesList
    .map((s, i) => ({ s, i, w: words(s).map((t) => freq[t] || 0) }))
    .filter((x) => x.w.length > 3 && !x.s.endsWith('?'))
    .sort((a, b) => sum(b.w) / Math.sqrt(b.w.length) - sum(a.w) / Math.sqrt(a.w.length))
    .slice(0, 3)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.s)
  return {
    score: tokens.length < 20 ? null : Math.round(sum(metrics.map((m) => m[1])) / metrics.length),
    metrics,
    speed,
    duration,
    rate,
    terms,
    summary,
    count: tokens.length,
  }
}
export function saveFile(blob, name) {
  const a = document.createElement('a')
  a.download = name.replace(/[<>:"/\\|?*]/g, '_')
  a.href = URL.createObjectURL(blob)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
export function exportText(l, type) {
  const stamp = (n) =>
    clock(n).padStart(8, '00:') + ',' + String(Math.floor(n * 1000) % 1000).padStart(3, '0')
  const r = report(l)
  const rows = l.segments.map(
    (s, i) =>
      (type === 'srt'
        ? i + 1 + '\n' + stamp(s.start) + ' --> ' + stamp(s.end) + '\n'
        : '[' + clock(s.start) + '] ') +
      roleName(s) +
      ': ' +
      s.text,
  )
  const head = [
    l.title,
    l.subject,
    dateStr(l.date, true),
    l.sample ? 'Nümunə · sintetik səs' : '',
    ...(r.score == null
      ? []
      : [
          'İndikativ bal · ' + r.score + '/100',
          ...r.metrics.map((m) => m[0] + ' · ' + m[2] + ' (' + m[1] + '/100)'),
          'Xülasə',
          ...r.summary,
        ]),
    'Transkript',
  ].join('\n')
  saveFile(
    new Blob(['\uFEFF', type === 'srt' ? rows.join('\n\n') : head + '\n\n' + rows.join('\n')], {
      type: 'text/plain;charset=utf-8',
    }),
    l.title + '.' + type,
  )
}
const db = new Promise((resolve, reject) => {
  const req = indexedDB.open('seda-local', 1)
  req.onupgradeneeded = () => req.result.createObjectStore('records')
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})
export async function store(action, key, value) {
  const database = await db
  return new Promise((res, rej) => {
    const tx = database.transaction('records', action === 'get' ? 'readonly' : 'readwrite'),
      obj = tx.objectStore('records')
    const request = action === 'put' ? obj.put(value, key) : obj[action](key)
    tx.oncomplete = () => res(request.result)
    tx.onabort = () => rej(tx.error)
  })
}
export const deviceMode = import.meta.env.MODE === 'browser'
export async function api(url, opts) {
  if (deviceMode) {
    if (url !== '/api/profile') throw Error('Bu əməliyyat dəstəklənmir.')
    const { localJob } = await import('./browserEngine')
    return localJob(opts.body.get('audio'), { enroll: true })
  }
  let res
  try {
    res = await fetch(url, opts)
  } catch (e) {
    throw Error('Serverə qoşulmaq mümkün olmadı. İnternet bağlantısını yoxlayın.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok)
    throw Error(
      typeof data.detail === 'string' ? data.detail : 'Sorğu tamamlanmadı (' + res.status + ').',
    )
  return data
}
export async function transcribe(file, params, signal, update) {
  if (deviceMode) {
    const { localJob } = await import('./browserEngine')
    return localJob(file, params, signal, update)
  }
  const key = (await api('/api/jobs', { method: 'POST' })).id
  const url = '/api/jobs/' + key
  try {
    const chunk = 3 * 1024 * 1024
    for (let offset = 0; offset < file.size; offset += chunk) {
      await api(url + '?offset=' + offset, {
        method: 'PUT',
        body: file.slice(offset, offset + chunk),
        signal,
      })
      update({
        status: 'upload',
        progress: Math.min(100, Math.round((100 * (offset + chunk)) / file.size)),
        segments: [],
      })
    }
    await api(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal,
    })
    let segments = []
    while (!signal.aborted) {
      const data = await api(url + '?after=' + segments.length, { signal })
      if (data.status === 'error') throw Error(data.error)
      segments = segments.concat(data.segments)
      data.segments = segments
      update(data)
      if (data.status === 'done') return data
      await new Promise((r) => setTimeout(r, 650))
    }
    throw Error('Ləğv edildi')
  } finally {
    fetch(url, { method: 'DELETE' }).catch(() => {})
  }
}
