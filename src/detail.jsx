import React, { useState, useEffect, useRef, useMemo } from 'react'
import {
  Download,
  ArrowLeft,
  PenLine,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  AudioLines,
  Info,
  UserRound,
  Search,
  SquarePen,
  BookOpenText,
  Lightbulb,
  ChevronDown,
  Scissors,
  AlignLeft,
} from 'lucide-react'
import { clock, dateStr, roleName, report, store, lower } from './data'
import { Btn, Warning, useApp } from './ui'
import { LessonIcon } from './pages'

function Assessment({ r }) {
  return (
    <aside className="report">
      <div className="card pad">
        <h2>Keyfiyyət təhlili</h2>
        {r.score == null ? (
          <div className="hint">
            <Info size={19} />
            <div>
              {!r.duration
                ? 'Müəllimin danışdığı hissələri qeyd edin.'
                : 'Təhlil üçün müəllimə aid ən azı 20 söz lazımdır.'}
            </div>
          </div>
        ) : (
          <>
            <div className="grade">
              <div className="dial" style={{ '--pct': r.score + '%' }}>
                <div>
                  <strong>{r.score}</strong>
                  <small>/ 100</small>
                </div>
              </div>
              <div>
                <b>Ümumi bal</b>
                <p>Yalnız müəllimin nitqi üzrə</p>
              </div>
            </div>
            {r.metrics.map(([name, val, meta, how, tip, quotes]) => (
              <details className="measure" key={name}>
                <summary>
                  <div className="metric">
                    <div className="spread">
                      <span>{name}</span>
                      <b>
                        {val}
                        <ChevronDown size={15} />
                      </b>
                    </div>
                    <span className="track">
                      <i style={{ width: val + '%' }} />
                    </span>
                  </div>
                </summary>
                <b>{meta}</b>
                <p>{how}</p>
                {quotes.slice(0, 2).map((s, i) => (
                  <blockquote key={i}>{s}</blockquote>
                ))}
              </details>
            ))}
            <p className="note fine">
              Bal yuxarıdakı göstəricilərin ədədi ortasıdır. Qaydalarla hesablanır və müəllimin
              peşəkarlığı barədə yekun qərar vermir. Hesablanma qaydasını görmək üçün göstəricini açın.
            </p>
          </>
        )}
      </div>
      {r.duration > 0 && (
        <div className="card pad">
          <h2>Nitq göstəriciləri</h2>
          {[
            ['Müəllimin nitq payı', r.rate + '%'],
            ['Nitqin müddəti', clock(r.duration)],
            ['Söz sayı', r.count],
            ['Orta temp', r.speed + ' söz/dəq'],
          ].map(([n, v]) => (
            <div className="spread param" key={n}>
              {n}
              <strong>{v}</strong>
            </div>
          ))}
        </div>
      )}
      {r.score != null && (
        <div className="card pad advice">
          <h2>
            <Lightbulb size={21} />
            Tövsiyələr
          </h2>
          {r.metrics.every((m) => m[1] === 100) ? (
            <p>
              Bütün göstəricilər hədəfə çatıb. Tələbələrdən mövzunu öz sözləri ilə izah etmələrini
              istəyin.
            </p>
          ) : (
            r.metrics
              .filter((m) => m[1] < 100)
              .sort((a, b) => a[1] - b[1])
              .slice(0, 3)
              .map((m) => <p key={m[0]}>{m[4]}</p>)
          )}
        </div>
      )}
    </aside>
  )
}
function TranscriptLine({ s, change, split, seek, active, edit, setEdit }) {
  const [draft, set] = useState(s.text)
  const [second, write] = useState(null),
    [at, time] = useState((s.start + s.end) / 2)
  const divide = useRef()
  const startEdit = () => {
    set(s.text)
    write(null)
    setEdit()
  }
  const separate = () => {
    let index = divide.current.selectionStart
    if (index < 1 || index >= draft.length) index = draft.indexOf(' ', Math.floor(draft.length * 0.4))
    if (index < 1) index = Math.floor(draft.length / 2)
    time(s.start + ((s.end - s.start) * index) / draft.length)
    set(draft.slice(0, index).trim())
    write(draft.slice(index).trim())
  }
  return (
    <div className={'line ' + (active ? 'current ' : '') + s.role}>
      <div className="speaker">
        <button className="time" onClick={() => seek(s.start)}>
          <Play size={12} fill="currentColor" />
          {clock(s.start)}
        </button>
        <label className={'role ' + s.role}>
          <UserRound size={14} />
          <select
            aria-label={'Danışan ' + clock(s.start)}
            value={s.role}
            onChange={(e) => change({ ...s, role: e.target.value })}
          >
            <option value="unknown">{s.speaker ? 'Səs ' + s.speaker : 'Naməlum'}</option>
            <option value="teacher">Müəllim</option>
            <option value="student">Tələbə</option>
            <option value="other">Digər səs</option>
          </select>
          <ChevronDown size={13} />
        </label>
        {!edit && (
          <button aria-label="Mətni düzəlt" title="Mətni düzəlt" className="icon" onClick={startEdit}>
            <PenLine size={16} />
          </button>
        )}
      </div>
      {edit ? (
        <div className="editing">
          <textarea
            ref={divide}
            value={draft}
            rows={3}
            autoFocus
            onChange={(e) => set(e.target.value)}
          />
          {second !== null ? (
            <>
              <label>
                Bölünmə vaxtı · {clock(at)}
                <input
                  type="range"
                  min={s.start + 0.1}
                  max={s.end - 0.1}
                  step=".05"
                  value={at}
                  onChange={(e) => time(+e.target.value)}
                />
              </label>
              <textarea value={second} rows={3} onChange={(e) => write(e.target.value)} />
            </>
          ) : null}
          <div className="actions">
            {second === null && s.end - s.start > 1 && draft.length > 2 && (
              <button title="Kursorun olduğu yerdən böl" className="link" onClick={separate}>
                <Scissors size={15} />
                Böl
              </button>
            )}
            <Btn mode="soft" onClick={() => setEdit(false)}>
              Ləğv et
            </Btn>
            <Btn
              disabled={!draft.trim() || (second !== null && !second.trim())}
              onClick={() => {
                second === null
                  ? change({ ...s, text: draft.trim() })
                  : split(
                      { ...s, text: draft.trim(), end: at },
                      { ...s, start: at, text: second.trim(), role: 'unknown', speaker: 0 },
                    )
                setEdit(false)
              }}
            >
              Saxla
            </Btn>
          </div>
        </div>
      ) : (
        <p onDoubleClick={startEdit}>{s.text}</p>
      )}
    </div>
  )
}
export function Detail({ lesson: l }) {
  const { setModal, update, notify } = useApp()
  const [url, src] = useState(l.audio || ''),
    [playing, toggle] = useState(false),
    [pos, move] = useState(0),
    [speed, setSpeed] = useState(1),
    [error, warn] = useState('')
  const [q, search] = useState(''),
    [filter, setFilter] = useState(''),
    [edit, editing] = useState(-1),
    [tab, setTab] = useState(0)
  const player = useRef()
  const [only, solo] = useState(false)
  const seg = l.segments,
    r = useMemo(() => report(l), [l])
  const voices = [...new Set(seg.map((s) => s.speaker).filter(Boolean))]
  const unresolved = seg.filter((s) => s.role === 'unknown').length
  useEffect(() => {
    if (l.sample) return
    let link,
      active = true
    store('get', l.id)
      .then((blob) => {
        if (active) {
          link = URL.createObjectURL(blob)
          src(link)
        }
      })
      .catch(() => warn('Orijinal fayl bu brauzerdə tapılmadı.'))
    return () => {
      active = false
      if (link) URL.revokeObjectURL(link)
    }
  }, [l.id])
  useEffect(() => {
    if (!r.duration) solo(false)
    if (!only || !playing || !r.duration) return
    let animation
    const teacher = seg.filter((s) => s.role === 'teacher')
    const advance = () => {
      const audio = player.current
      if (!audio) return
      const next = teacher.find((s) => s.end > audio.currentTime + 0.002)
      if (!next) {
        audio.pause()
        audio.currentTime = teacher[0].start
        return
      }
      if (audio.currentTime < next.start - 0.025 && !audio.seeking) audio.currentTime = next.start
      animation = requestAnimationFrame(advance)
    }
    advance()
    return () => cancelAnimationFrame(animation)
  }, [only, playing, seg, r.duration])
  function play() {
    player.current.playbackRate = speed
    player.current
      .play()
      .catch(() => warn('Brauzer bu səs formatını aça bilmir. İxrac menyusundan faylı endirin.'))
  }
  const seek = (s, p = true) => {
    if (p && !seg.some((v) => v.role === 'teacher' && s >= v.start && s < v.end)) solo(false)
    player.current.currentTime = Math.max(0, Math.min(l.duration, s))
    move(player.current.currentTime)
    if (p) play()
  }
  const matching = seg
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => (!filter || s.role === filter) && lower(s.text).includes(lower(q)))
  function mark(n) {
    update({
      ...l,
      segments: seg.map((s) => ({
        ...s,
        role: s.speaker === n ? 'teacher' : s.role === 'teacher' ? 'unknown' : s.role,
      })),
    })
    notify('Müəllim seçildi. Hesabat yeniləndi.')
  }
  return (
    <>
      <a href="#lessons" className="back">
        <ArrowLeft size={17} />
        Dərslərim
      </a>
      <div className="pageTop detailTitle">
        <div className="name">
          <LessonIcon l={l} />
          <div>
            <h1>{l.title}</h1>
            <small>
              {l.subject || 'Ümumi dərs'} · {dateStr(l.date, true)}
              {l.sample ? ' · Nümunə, sintetik səs' : ''}
            </small>
          </div>
        </div>
        <div className="row">
          <button
            className="icon"
            aria-label="Dərsi redaktə et"
            onClick={() => setModal({ kind: 'edit', lesson: l })}
          >
            <SquarePen size={20} />
          </button>
          <Btn
            Icon={Download}
            onClick={() => {
              player.current.pause()
              setModal({ kind: 'export', lesson: l, src: url })
            }}
          >
            İxrac et
          </Btn>
        </div>
      </div>
      <section className="card player">
        <audio
          ref={player}
          src={url || undefined}
          onTimeUpdate={(e) => move(e.target.currentTime)}
          onPlay={() => toggle(true)}
          onPause={() => toggle(false)}
        />
        <button className="icon" aria-label="10 saniyə geri" onClick={() => seek(pos - 10, false)}>
          <RotateCcw size={19} />
        </button>
        <button
          className="play large"
          disabled={!url}
          aria-label={playing ? 'Fasilə' : 'Dinlə'}
          onClick={() => (playing ? player.current.pause() : play())}
        >
          {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
        </button>
        <button className="icon" aria-label="10 saniyə irəli" onClick={() => seek(pos + 10, false)}>
          <RotateCw size={19} />
        </button>
        <span>{clock(pos)}</span>
        <input
          style={{ '--played': (100 * pos) / l.duration + '%' }}
          aria-label="Səs mövqeyi"
          type="range"
          min="0"
          max={l.duration}
          step=".1"
          value={pos}
          onChange={(e) => seek(+e.target.value, false)}
        />
        <span>{clock(Math.round(l.duration))}</span>
        {r.duration > 0 && (
          <button
            title="Yalnız müəllim kimi işarələnən vaxt aralıqlarını dinlə"
            className={'listenOnly ' + (only ? 'selected' : '')}
            onClick={() => solo(!only)}
            aria-pressed={only}
          >
            <AudioLines size={16} />
            Yalnız müəllim
          </button>
        )}
        <select
          aria-label="Sürət"
          onChange={(e) => {
            setSpeed(+e.target.value)
            player.current.playbackRate = +e.target.value
          }}
          value={speed}
        >
          {[0.75, 1, 1.25, 1.5, 2].map((k) => (
            <option value={k} key={k}>
              {k}×
            </option>
          ))}
        </select>
      </section>
      <Warning>{error}</Warning>
      <div className="detailGrid">
        <div>
          {!l.sample && (
            <div className="card pad assignment">
              <h3>
                <AudioLines size={21} />
                {l.matched ? 'Səs profili tətbiq edilib' : 'Müəllimin səsini seçin'}
              </h3>
              <p className="note">
                {unresolved ? unresolved + ' hissə müəyyən edilməyib. ' : ''}Səs-küy və üst-üstə düşən
                nitq səhvə səbəb ola bilər. Hər hissəni dinləyib danışanı ayrıca dəyişə bilərsiniz.
              </p>
              {voices.length > 0 && (
                <details open={!r.duration}>
                  <summary>Bir səsin bütün hissələrini müəllim kimi seç</summary>
                  <div className="row voices">
                    {voices.map((n) => (
                      <div className="row voiceBtn" key={n}>
                        <button
                          className="icon"
                          title="Dinlə"
                          aria-label={'Səs ' + n + ' dinlə'}
                          onClick={() => seek(seg.find((s) => s.speaker === n).start)}
                        >
                          <Play size={13} fill="currentColor" />
                        </button>
                        <button className="textBtn" onClick={() => mark(n)}>
                          Səs {n} · seç
                        </button>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          )}
          <section className="card trans">
            <div className="tabs">
              <button className={tab === 0 ? 'active' : ''} onClick={() => setTab(0)}>
                <AlignLeft size={18} />
                Transkript
              </button>
              <button className={tab === 1 ? 'active' : ''} onClick={() => setTab(1)}>
                <BookOpenText size={18} />
                Xülasə
              </button>
            </div>
            <div className={!tab ? 'hide' : ''}>
              <h3>Əsas fikirlər</h3>
              {r.summary.length ? (
                <>
                  <p className="note">Müəllimin nitqindən seçilmiş cümlələr</p>
                  {r.summary.map((s, i) => (
                    <blockquote key={i}>{s}</blockquote>
                  ))}
                  <h3>Tez-tez işlənən sözlər</h3>
                  <div className="row words">
                    {r.terms.map((t) => (
                      <span className="badge" key={t}>
                        {t}
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <p className="note">Xülasə üçün müəllimin danışdığı hissələri seçin.</p>
              )}
              {l.topics && (
                <>
                  <h3>Dərs planı</h3>
                  <p className="note">{l.topics}</p>
                </>
              )}
            </div>
            <div className={tab ? 'hide' : ''}>
              <div className="filters">
                <label className="search">
                  <Search size={16} />
                  <input placeholder="Mətndə axtar" value={q} onChange={(e) => search(e.target.value)} />
                </label>
                <select
                  value={filter}
                  aria-label="Danışanları süz"
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="">Hamısı</option>
                  <option value="teacher">Müəllim</option>
                  <option value="student">Tələbə</option>
                  <option value="other">Digər səs</option>
                  <option value="unknown">Naməlum</option>
                </select>
              </div>
              {matching.map(({ s, i }) => (
                <TranscriptLine
                  key={s.start}
                  s={s}
                  seek={seek}
                  active={pos >= s.start && pos < s.end}
                  edit={edit === i}
                  setEdit={(v) => editing(v === false ? -1 : i)}
                  change={(v) => update({ ...l, segments: seg.map((x, j) => (i === j ? v : x)) })}
                  split={(a, b) =>
                    update({ ...l, segments: seg.flatMap((x, j) => (i === j ? [a, b] : [x])) })
                  }
                />
              ))}
              {!matching.length && <p className="note">Uyğun hissə tapılmadı.</p>}
            </div>
          </section>
        </div>
        <Assessment r={r} />
      </div>
      <div className="printOnly">
        <h2>Xülasə</h2>
        {r.summary.map((s, i) => (
          <p key={i}>{s}</p>
        ))}
        <h2>Transkript</h2>
        {seg.map((s) => (
          <p key={s.start}>
            <b>
              {clock(s.start)} · {roleName(s)}
            </b>{' '}
            {s.text}
          </p>
        ))}
      </div>
    </>
  )
}
