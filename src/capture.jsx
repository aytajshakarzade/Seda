import { deviceMode } from './data'
import React, { useState, useEffect, useRef } from 'react'
import {
  Mic,
  Check,
  CircleCheck,
  Play,
  Pause,
  FileAudio,
  AudioLines,
  RefreshCw,
  Upload,
  Trash2,
  Square,
  Download,
  LoaderCircle,
  ShieldCheck,
  Headphones,
} from 'lucide-react'
import { Panel, Meta, Btn, Consent, useApp, Warning } from './ui'
import { clock, dateStr, api, transcribe, roleName, saveFile } from './data'
import { listen } from './recorder'

const mime = 'audio/*,video/mp4,video/webm,.m4a,.mp3,.wav,.ogg,.flac,.webm,.mp4,.aac'
const mb = (file) => (file.size / 1048576).toFixed(1).replace('.', ',') + ' MB'
function FileBox({ file, choose, small = false }) {
  const [drag, set] = useState(false)
  return (
    <label
      className={'drop ' + (drag ? 'drag ' : '') + (small ? 'smallDrop' : '')}
      onDragOver={(e) => {
        e.preventDefault()
        set(true)
      }}
      onDragLeave={() => set(false)}
      onDrop={(e) => {
        e.preventDefault()
        set(false)
        if (e.dataTransfer.files[0]) choose(e.dataTransfer.files[0])
      }}
    >
      <input
        type="file"
        accept={mime}
        onChange={(e) => {
          if (e.target.files[0]) choose(e.target.files[0])
          e.target.value = ''
        }}
      />
      {file ? <FileAudio /> : <Upload />}
      <span>
        <strong>{file ? file.name : 'Fayl seçin və ya bura sürüşdürün'}</strong>
        <small>
          {file
            ? mb(file) + ' · dəyişmək üçün klikləyin'
            : small
              ? 'Səs nümunəsi · 20 MB, 2 dəqiqəyədək'
              : 'MP3, WAV, M4A, MP4, WEBM · 240 MB, 2 saatadək'}
        </small>
      </span>
    </label>
  )
}
function Meter({ levels, paused }) {
  return (
    <div className={'meter ' + (paused ? 'paused' : '')}>
      {levels.map((l, i) => (
        <i key={i} style={{ height: Math.min(100, 6 + Math.sqrt(l) * 125) + '%' }} />
      ))}
    </div>
  )
}
function useMeter() {
  const [time, t] = useState(0),
    [levels, m] = useState(Array(54).fill(0))
  const tick = (n, level) => {
    t(n)
    m((s) => [...s.slice(1), level])
  }
  return { time, levels, tick }
}
function useGuard(active) {
  useEffect(() => {
    if (!active) return
    function fn(e) {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', fn)
    return () => window.removeEventListener('beforeunload', fn)
  }, [active])
}
function SoundCheck({ sample }) {
  const [url, set] = useState('')
  useEffect(() => {
    const u = URL.createObjectURL(sample)
    set(u)
    return () => URL.revokeObjectURL(u)
  }, [sample])
  return <audio controls src={url} />
}
export function Profile() {
  const { state, patch, setModal, notify, go } = useApp()
  const [mode, select] = useState('mic'),
    [consent, agree] = useState(false),
    [sample, choose] = useState(null)
  const [rec, setRec] = useState(false),
    [error, warn] = useState(''),
    [busy, setBusy] = useState(false),
    [renew, setRenew] = useState(false)
  const mounted = useRef(true),
    audio = useRef(),
    { time, levels, tick } = useMeter()
  const p = state.profile
  useGuard(rec || busy)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      audio.current?.stop(true)
    }
  }, [])
  async function start() {
    setBusy(true)
    warn('')
    choose(null)
    try {
      audio.current = await listen(
        (n, l) => {
          tick(n, l)
          if (n >= 45) stop()
        },
        null,
        stop,
      )
      if (!mounted.current) {
        audio.current.stop(true)
        return
      }
      setRec(true)
    } catch (e) {
      warn(e.message)
    } finally {
      setBusy(false)
    }
  }
  async function stop() {
    const a = audio.current
    if (!a) return
    audio.current = null
    setRec(false)
    setBusy(true)
    const result = await a.stop()
    if (result.duration < 7) warn('Ən azı 7 saniyə aydın nitq yazın.')
    else choose(result.blob)
    setBusy(false)
  }
  async function save() {
    if (sample.size > 20 * 1024 * 1024) {
      warn('Fayl 20 MB-dan böyükdür.')
      return
    }
    const form = new FormData()
    form.append('audio', sample, 'sample')
    setBusy(true)
    warn('')
    try {
      const profile = await api('/api/profile', { method: 'POST', body: form })
      patch({ profile: { ...profile, date: Date.now() } })
      notify('Səs profili hazırdır')
      setRenew(false)
      choose(null)
      agree(false)
    } catch (e) {
      warn(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="pageTop">
        <h1>Səs profili</h1>
        {p && (
          <span className="badge mint">
            <CircleCheck size={16} />
            Aktivdir
          </span>
        )}
      </div>
      <section className="split profile">
        <div className="card pad">
          {p && !renew ? (
            <div className="profileReady">
              <div className="voiceLogo">
                <AudioLines size={39} />
              </div>
              <h2>{state.name || 'Müəllim'} · səs profili</h2>
              <p>
                {p.duration} saniyə nitq · {dateStr(p.date, true)}
              </p>
              <p className="note">
                Yeni dərs başlayanda səsiniz bu profillə müqayisə ediləcək. Qeyd etdiyiniz orijinal səs
                nümunəsi saxlanılmır.
              </p>
              <div className="row">
                <Btn Icon={Mic} onClick={() => setModal({ kind: 'new', mode: 'record' })}>
                  Dərsi başlat
                </Btn>
                <Btn mode="soft" Icon={RefreshCw} onClick={() => setRenew(true)}>
                  Yenilə
                </Btn>
              </div>
              <button className="link red" onClick={() => setModal({ kind: 'forget' })}>
                <Trash2 size={15} />
                Profili sil
              </button>
            </div>
          ) : (
            <>
              <h2>{p ? 'Səs profilini yenilə' : 'Səsinizi tanıdın'}</h2>
              <p className="note">
                Səs nümunəsi Sədaya müəllimin nitqini auditoriyadakı digər səslərdən ayırmağa kömək edir.
              </p>
              <div className="tabs">
                {[
                  ['mic', Mic, 'Mikrofon'],
                  ['file', Upload, 'Hazır fayl'],
                ].map(([k, I, title]) => (
                  <button
                    key={k}
                    disabled={rec || busy}
                    className={mode === k ? 'active' : ''}
                    onClick={() => {
                      if (k !== mode) {
                        select(k)
                        choose(null)
                        warn('')
                      }
                    }}
                  >
                    <I size={17} />
                    {title}
                  </button>
                ))}
              </div>
              {mode === 'mic' ? (
                <>
                  <div className="reading">
                    <b>Nümunə mətn</b>
                    <p>
                      Bu gün dərsimizdə yeni anlayışlarla tanış olacağıq. Əvvəlcə gündəlik həyatdan bir
                      nümunəyə baxaq. Təsəvvür edin ki, universitet kitabxanasında yüzlərlə kitab
                      arasından birini tapmaq istəyirsiniz. Sizcə, bunun ən rahat yolu hansıdır? İndi isə
                      bu sualı birlikdə araşdıraq.
                    </p>
                  </div>
                  {rec && (
                    <>
                      <Meter levels={levels} />
                      <div className="recClock">{clock(time)} / 00:45</div>
                    </>
                  )}
                </>
              ) : (
                <FileBox
                  small
                  file={sample}
                  choose={(f) => {
                    choose(f)
                    warn('')
                  }}
                />
              )}
              {sample && <SoundCheck sample={sample} />}
              {!rec && <Consent teacher value={consent} onChange={agree} />}
              <Warning>{error}</Warning>
              <div className="actions">
                {p && !rec && (
                  <Btn
                    mode="soft"
                    disabled={busy}
                    onClick={() => {
                      setRenew(false)
                      choose(null)
                      warn('')
                    }}
                  >
                    Ləğv et
                  </Btn>
                )}
                {mode === 'mic' &&
                  (rec ? (
                    <Btn mode="danger" Icon={Square} onClick={stop}>
                      Dayandır
                    </Btn>
                  ) : (
                    <Btn
                      mode={sample ? 'soft' : ''}
                      Icon={sample ? RefreshCw : Mic}
                      loading={busy && !sample}
                      disabled={!consent || busy}
                      onClick={start}
                    >
                      {sample ? 'Yenidən yaz' : 'Səsi yaz'}
                    </Btn>
                  ))}
                {sample && (
                  <Btn Icon={Check} loading={busy} disabled={!consent} onClick={save}>
                    Profili saxla
                  </Btn>
                )}
              </div>
            </>
          )}
        </div>
        <aside className="card pad">
          <span className="tile orange">
            <AudioLines />
          </span>
          <h2>Daha dəqiq nəticə üçün</h2>
          <div className="guides">
            {[
              [
                Mic,
                'Sakit mühit seçin',
                'Mikrofona yaxın, tək danışın. 20–30 saniyə təbii danışıq kifayətdir.',
              ],
              [
                Headphones,
                'Eyni mikrofonu işlədin',
                'Dərsdə istifadə edəcəyiniz mikrofonla nümunə yazın. Böyük auditoriyada yaxa mikrofonu kömək edir.',
              ],
              [
                ShieldCheck,
                'Məlumatlarınıza nəzarət edin',
                deviceMode
                  ? 'Səs nümunəsi və rəqəmsal profil cihazdan çıxmır. Profil brauzerdə saxlanılır. İlk dəfə səs modelləri internetdən endirilir.'
                  : 'Səsiniz serverdə rəqəmsal profilə çevrilir. Profil bu brauzerdə qalır və yalnız seçdiyiniz dərsləri emal etmək üçün göndərilir.',
              ],
            ].map(([I, t, d]) => (
              <div key={t}>
                <I size={21} />
                <div>
                  <strong>{t}</strong>
                  <p>{d}</p>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </section>
    </>
  )
}
export function Create({ mode }) {
  const { state, close, add, go } = useApp()
  const isFile = mode === 'file'
  const [meta, setMeta] = useState({ title: '', subject: '', topics: '' }),
    [file, setFile] = useState(null)
  const [consent, agree] = useState(false),
    [match, enable] = useState(!!state.profile)
  const [stage, step] = useState('form'),
    [error, warn] = useState(''),
    [paused, pause] = useState(false)
  const [progress, show] = useState({ status: 'upload', segments: [], progress: 0 })
  const [confirm, ask] = useState(false),
    [waiting, setWaiting] = useState(0),
    [backup, setBackup] = useState(false)
  const { time, levels, tick } = useMeter(),
    mic = useRef(),
    record = useRef()
  const busy = stage !== 'form' && stage !== 'failed'
  const active = stage === 'live',
    ctrl = useRef(new AbortController())
  const params = { profile: match ? state.profile?.vector : null }
  useGuard(busy)
  useEffect(
    () => () => {
      ctrl.current.abort()
      mic.current?.stop(true)
    },
    [],
  )
  const choose = (f) => {
    warn('')
    setFile(f)
    setMeta((x) => ({ ...x, title: x.title || f.name.replace(/\.[^.]+$/, '').slice(0, 110) }))
  }
  const cancel = () => {
    ctrl.current.abort()
    mic.current?.stop(true)
    close()
  }
  const save = async (data, blob) => {
    if (!data.segments.length)
      throw Error('Aydın nitq tapılmadı. Səs səviyyəsini yoxlayın və ya başqa fayl seçin.')
    await add(
      {
        ...meta,
        title: meta.title.trim() || 'Dərs · ' + dateStr(Date.now()),
        subject: meta.subject.trim(),
        id: crypto.randomUUID(),
        date: Date.now(),
        icon: isFile ? 'file' : 'mic',
        ext: isFile ? (file.name.split('.').pop() || 'audio').toLowerCase() : 'wav',
        duration: data.duration,
        segments: data.segments,
        matched: !!params.profile,
      },
      blob,
    )
  }
  async function process(blob) {
    step('processing')
    show({ status: 'upload', progress: 0, segments: [] })
    warn('')
    try {
      const result = await transcribe(blob, params, ctrl.current.signal, show)
      if (!ctrl.current.signal.aborted) await save(result, blob)
    } catch (e) {
      if (!ctrl.current.signal.aborted) {
        step(isFile ? 'form' : 'failed')
        warn(e.message)
      }
    }
  }
  const pipeline = useRef({ tail: Promise.resolve(), segments: [], centers: [], error: null })
  function enqueue(blob, offset) {
    const q = pipeline.current
    setWaiting((v) => v + 1)
    q.tail = q.tail
      .then(async () => {
        if (q.error || ctrl.current.signal.aborted) return
        try {
          const data = await transcribe(
            blob,
            { ...params, centers: q.centers, live: true },
            ctrl.current.signal,
            (msg) => show({ ...msg, segments: q.segments }),
          )
          q.centers = data.centers
          q.segments = q.segments.concat(
            data.segments.map((s) => ({ ...s, start: s.start + offset, end: s.end + offset })),
          )
          show({ segments: q.segments, status: 'live' })
        } catch (e) {
          q.error = e
          warn('Emal kəsildi. Yazı davam edir, sonda yenidən emal edə bilərsiniz.')
        }
      })
      .finally(() => setWaiting((v) => v - 1))
  }
  async function begin(e) {
    e.preventDefault()
    if (!consent) return
    if (isFile) {
      if (file.size > 240 * 1024 ** 2 || !file.size) {
        warn('Fayl boşdur və ya 240 MB həddini keçir.')
        return
      }
      return process(file)
    }
    warn('')
    step('starting')
    try {
      const device = await listen(
        (n, l) => {
          tick(n, l)
          if (n >= 7199) finish()
        },
        enqueue,
        finish,
      )
      if (ctrl.current.signal.aborted) {
        device.stop(true)
        return
      }
      mic.current = device
      step('live')
    } catch (e) {
      step('form')
      warn(e.message)
    }
  }
  async function finish() {
    const device = mic.current
    if (!device) return
    mic.current = null
    step('finishing')
    ask(false)
    const result = await device.stop()
    record.current = result.blob
    setBackup(true)
    const q = pipeline.current
    await q.tail
    if (ctrl.current.signal.aborted) return
    try {
      if (q.error) throw q.error
      await save({ segments: q.segments, duration: result.duration }, result.blob)
    } catch (e) {
      warn(e.message)
      step('failed')
    }
  }
  const switchPause = () => {
    mic.current.pause(!paused)
    pause(!paused)
  }
  const desc =
    stage === 'starting'
      ? 'Mikrofon gözlənilir…'
      : stage === 'finishing'
        ? 'Yazı tamamlanır…'
        : progress.status === 'weights'
          ? 'Whisper modeli endirilir…'
          : progress.status === 'upload'
            ? deviceMode
              ? 'Fayl oxunur…'
              : 'Fayl yüklənir…'
            : progress.status === 'queued'
              ? 'Səs hazırlanır…'
              : 'Danışanlar və mətn təhlil edilir…'
  const head =
    stage === 'form'
      ? isFile
        ? 'Fayl yüklə'
        : 'Yeni dərs'
      : stage === 'failed'
        ? 'Yazı yadda saxlanılmadı'
        : active
          ? paused
            ? 'Fasilə'
            : 'Dərs yazılır'
          : desc
  return (
    <Panel title={head} Icon={isFile ? Upload : Mic} lock={busy} wide={active}>
      {stage === 'form' ? (
        <form onSubmit={begin}>
          {isFile && <FileBox file={file} choose={choose} />}
          <Meta info={meta} set={setMeta} />
          {state.profile ? (
            <label className="option">
              <AudioLines />
              <span>
                Müəllimin səsini tanı<small>Saxlanmış səs profilindən istifadə et</small>
              </span>
              <input
                type="checkbox"
                className="switch"
                checked={match}
                onChange={(e) => enable(e.target.checked)}
              />
            </label>
          ) : (
            <div className="hint">
              <AudioLines size={20} />
              <span>
                Müəllimi dərsdən sonra seçə və ya əvvəlcədən{' '}
                <button
                  className="textBtn"
                  type="button"
                  onClick={() => {
                    close()
                    go('profile')
                  }}
                >
                  səs profili yarada bilərsiniz
                </button>
                .
              </span>
            </div>
          )}
          {deviceMode && (
            <p className="note fine">
              Səs cihazda emal edilir. İlk dəfə təxminən 220 MB model və proqram faylı endirilir.
              Kompüterdə Chrome tövsiyə olunur.
            </p>
          )}
          <Consent value={consent} onChange={agree} />
          <Warning>{error}</Warning>
          <div className="actions">
            <Btn type="button" mode="soft" onClick={close}>
              Ləğv et
            </Btn>
            <Btn
              Icon={isFile ? Upload : Mic}
              disabled={!consent || !meta.title.trim() || (isFile && !file)}
            >
              {isFile ? 'Mətnə çevir' : 'Yazmağa başla'}
            </Btn>
          </div>
        </form>
      ) : stage === 'failed' ? (
        <>
          <Warning>{error}</Warning>
          <p className="note">Pəncərəni bağlamazdan əvvəl yazını cihazınıza endirə bilərsiniz.</p>
          <div className="actions">
            <Btn
              mode="soft"
              Icon={Download}
              onClick={() => saveFile(record.current, meta.title + '.wav')}
            >
              Səsi endir
            </Btn>
            <Btn onClick={() => process(record.current)}>Yenidən sına</Btn>
          </div>
        </>
      ) : (
        <>
          <h3 className="clipTitle">{meta.title}</h3>
          {active ? (
            <>
              <div className="recClock">
                <i className={paused ? '' : 'recordingDot'} />
                {clock(time)}
              </div>
              <Meter levels={levels} paused={paused} />
            </>
          ) : (
            <div className="processing">
              <LoaderCircle className="spin" />
              {stage === 'processing' && (
                <>
                  <span className="track">
                    <i style={{ width: progress.progress + '%' }} />
                  </span>
                  <strong>{progress.progress}%</strong>
                </>
              )}
            </div>
          )}
          {stage !== 'processing' && progress.status === 'weights' && (
            <p className="note">Whisper modeli endirilir · {progress.progress}%</p>
          )}
          <div className="spread">
            <b>Transkript</b>
            <small>{waiting > 0 ? waiting + ' hissə emalda' : 'Azərbaycan dili'}</small>
          </div>
          <div className="rolling">
            {progress.segments.length ? (
              progress.segments.slice(-4).map((s, i) => (
                <p key={s.start}>
                  <b>
                    {clock(s.start)} · {roleName(s)}
                  </b>
                  {s.text}
                </p>
              ))
            ) : (
              <p>
                {active
                  ? 'Danışın. Nitq 10–18 saniyəlik hissələrlə emal edilir.'
                  : 'Səhifəni açıq saxlayın. Emal səs yazısının özündən daha uzun çəkə bilər.'}
              </p>
            )}
          </div>
          {stage === 'finishing' && backup && (
            <button
              className="link backup"
              onClick={() => saveFile(record.current, meta.title + '.wav')}
            >
              <Download size={16} />
              Emal davam edərkən yazını endir
            </button>
          )}
          <Warning>{error}</Warning>
          {confirm ? (
            <>
              <p>Yazını və emal nəticələrini silmək istəyirsiniz?</p>
              <div className="actions">
                <Btn mode="soft" onClick={() => ask(false)}>
                  Geri
                </Btn>
                <Btn mode="danger" onClick={cancel}>
                  Bəli, ləğv et
                </Btn>
              </div>
            </>
          ) : (
            <div className="actions">
              <button
                className="link quiet"
                onClick={() => (active || stage === 'finishing' ? ask(true) : cancel())}
              >
                Ləğv et
              </button>
              {active && (
                <>
                  <Btn mode="soft" onClick={switchPause} Icon={paused ? Play : Pause}>
                    {paused ? 'Davam et' : 'Fasilə'}
                  </Btn>
                  <Btn mode="danger" Icon={Square} onClick={finish}>
                    Bitir
                  </Btn>
                </>
              )}
            </div>
          )}
        </>
      )}
    </Panel>
  )
}
