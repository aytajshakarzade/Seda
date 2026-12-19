import React, { useEffect, useMemo, useState, useRef } from 'react'
import {
  AudioLines,
  BookOpen,
  Play,
  Pause,
  MoreHorizontal,
  CalendarDays,
  ArrowRight,
  ArrowUpRight,
  Clock3,
  Star,
  BrainCircuit,
  Database,
  Sigma,
  TrendingUp,
  Atom,
  PenLine,
  Trash2,
  X,
  Search,
  Headphones,
} from 'lucide-react'
import { useApp, Empty, NewButtons, Sample } from './ui'
import { lower, report, clock, dateStr, store } from './data'

const icons = {
  brain: [BrainCircuit, 'violet'],
  database: [Database, 'blue'],
  sigma: [Sigma, 'orange'],
  chart: [TrendingUp, 'green'],
  atom: [Atom, 'pink'],
  mic: [AudioLines, 'orange'],
  file: [Headphones, 'blue'],
}
export function LessonIcon({ l }) {
  const [Icon, cl] = icons[l.icon] || icons.mic
  return (
    <span className={'tile ' + cl}>
      <Icon size={22} />
    </span>
  )
}
const dateLabel = () => {
  const d = new Date()
  return (
    dateStr(d, true) +
    ' · ' +
    ['Bazar', 'Bazar ertəsi', 'Çərşənbə axşamı', 'Çərşənbə', 'Cümə axşamı', 'Cümə', 'Şənbə'][d.getDay()]
  )
}
function Spark({ data, color }) {
  if (data.length < 2) return null
  const min = Math.min(...data),
    max = Math.max(...data)
  const pts = data.map((v, i) => [
    3 + (i * 108) / (data.length - 1),
    max === min ? 24 : 40 - (32 * (v - min)) / (max - min),
  ])
  let d = 'M' + pts[0].join(',')
  pts.slice(1).forEach(([x, y], i) => {
    const [x0, y0] = pts[i],
      step = (x - x0) * 0.45
    d += ' C' + [x0 + step, y0, x - step, y, x, y].join(',')
  })
  return (
    <svg className={'spark ' + color} aria-hidden="true" viewBox="0 0 116 52" fill="none">
      <defs>
        <linearGradient id={color} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".21" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + ' V52 H3 Z'} fill={'url(#' + color + ')'} />
      <path d={d} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="111" cy={pts.at(-1)[1]} r="3.6" fill="currentColor" stroke="white" strokeWidth="1.3" />
    </svg>
  )
}
const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null)
function Stats({ rows }) {
  const secs = Math.round(rows.reduce((a, b) => a + b.duration, 0))
  const ordered = rows.slice(0, 12).reverse()
  const graded = rows.filter((l) => l.analysis.score !== null)
  const n = avg(graded.map((l) => l.analysis.score))
  const days = [...Array(11)].map((_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - 10 + i)
    return rows.filter((x) => new Date(x.date).toDateString() === d.toDateString()).length
  })
  const items = [
    [
      'Ümumi dərs sayı',
      BookOpen,
      'orange',
      rows.length,
      rows.length ? days : [],
      'Son 11 gün ərzində gündəlik dərs sayı',
    ],
    [
      'Ümumi müddət',
      Clock3,
      'violet',
      secs >= 3600 ? (
        <>
          {Math.floor(secs / 3600)}
          <small>saat</small>
          {Math.floor(secs / 60) % 60}
          <small>dəq</small>
        </>
      ) : (
        <>
          {Math.floor(secs / 60)}
          <small>dəq</small>
          {secs % 60}
          <small>san</small>
        </>
      ),
      ordered.map((l) => l.duration),
      'Son dərslərin müddəti',
    ],
    [
      'Orta keyfiyyət balı',
      Star,
      'green',
      <>
        {n ?? '—'}
        <small>/ 100</small>
      </>,
      ordered.map((l) => l.analysis.score).filter((n) => n != null),
      'Son qiymətləndirmələr',
    ],
  ]
  return (
    <section className="stats">
      {items.map(([name, Icon, color, value, data, tip]) => (
        <div className="card stat" key={name}>
          <div className="statinfo">
            <span className={'tile ' + color}>
              <Icon size={22} />
            </span>
            <span>{name}</span>
          </div>
          <div className="big">{value}</div>
          <div title={tip}>
            <Spark data={data} color={color} />
          </div>
        </div>
      ))}
    </section>
  )
}
function useRows() {
  const { lessons } = useApp()
  return useMemo(() => lessons.map((l) => ({ ...l, analysis: report(l) })), [lessons])
}
function Table({ rows, filter = false }) {
  const { go, setModal, state, patch } = useApp()
  const [menu, open] = useState(null)
  const [playing, play] = useState(null)
  const [failure, error] = useState('')
  const audio = useRef(null)
  useEffect(() => {
    const onClose = (e) => {
      if (!e.target.closest?.('.dots')) open(null)
    }
    const onEsc = (e) => {
      if (e.key === 'Escape') open(null)
    }
    document.addEventListener('click', onClose)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('click', onClose)
      document.removeEventListener('keydown', onEsc)
      stop()
    }
  }, [])
  useEffect(() => {
    if (!rows.find((x) => x.id === playing)) stop()
  }, [rows])
  function stop() {
    const a = audio.current
    if (a) {
      a.pause()
      if (a.src.startsWith('blob:')) URL.revokeObjectURL(a.src)
      audio.current = null
    }
    play(null)
  }
  async function listen(l) {
    stop()
    error('')
    if (playing === l.id) return
    try {
      const a = new Audio(l.audio || URL.createObjectURL(await store('get', l.id)))
      audio.current = a
      play(l.id)
      a.onended = stop
      await a.play()
    } catch (e) {
      error('Səsi oxumaq olmadı. Dərsi açıb faylı endirə bilərsiniz.')
      stop()
    }
  }
  if (!rows.length)
    return (
      <div className="card">
        <Empty
          title={filter ? 'Dərs tapılmadı' : 'İlk dərsinizi əlavə edin'}
          subtitle={
            filter
              ? 'Axtarışı və ya filtrləri dəyişin.'
              : 'Dərsi mikrofonla yazın və ya hazır fayl yükləyin.'
          }
        >
          {!filter && state.examples.length > 0 && (
            <button className="link" onClick={() => patch({ sample: true })}>
              Nümunələrə bax <ArrowRight size={16} />
            </button>
          )}
        </Empty>
      </div>
    )
  return (
    <div className="card gridTable">
      {failure && <p className="warn">{failure}</p>}
      <div className="tr th">
        <span>Dərsin adı</span>
        <span>Tarix</span>
        <span>Müddət</span>
        <span className="voiceCol">Müəllim nitqi</span>
        <span>Keyfiyyət balı</span>
        <span />
      </div>
      {rows.map(({ analysis: r, ...l }, i) => {
        const selected = playing === l.id
        return (
          <div className="tr lessonRow" key={l.id} onClick={() => go('lecture/' + l.id)}>
            <a className="name" href={'#lecture/' + l.id}>
              <LessonIcon l={l} />
              <div>
                <strong>{l.title}</strong>
                <small>{l.subject || 'Ümumi dərs'}</small>
              </div>
            </a>
            <span className="date">{dateStr(l.date, true)}</span>
            <span className="duration">
              <Clock3 size={15} />
              {clock(Math.round(l.duration))}
            </span>
            <span className="voiceCol">
              {r.duration ? (
                <>
                  <span className="track">
                    <i style={{ width: r.rate + '%' }} />
                  </span>
                  {r.rate}%
                </>
              ) : (
                '—'
              )}
            </span>
            <span>
              {r.score != null ? (
                <span className={'score ' + (r.score < 70 ? 'amber' : 'mint')}>
                  <Star size={14} fill="currentColor" />
                  {r.score}
                  <em>/100</em>
                </span>
              ) : (
                <span className="badge">Gözləyir</span>
              )}
            </span>
            <div className="row end" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className={'play ' + (selected ? 'on' : '')}
                aria-label={(selected ? 'Dayandır · ' : 'Dinlə · ') + l.title}
                onClick={() => listen(l)}
              >
                {selected ? (
                  <Pause size={15} fill="currentColor" />
                ) : (
                  <Play size={14} fill="currentColor" />
                )}
              </button>
              <div className="dots">
                <button
                  className="icon"
                  aria-label={'Əməliyyatlar · ' + l.title}
                  onClick={() => open(menu === l.id ? null : l.id)}
                >
                  <MoreHorizontal size={20} />
                </button>
                {menu === l.id && (
                  <div className={'menu ' + (i === rows.length - 1 ? 'above' : '')}>
                    {[
                      ['edit', PenLine, 'Redaktə et'],
                      ['detail', ArrowUpRight, 'Dərsi aç'],
                      ['delete', Trash2, 'Sil'],
                    ].map(([kind, Icon, name]) => (
                      <button
                        className={kind === 'delete' ? 'red' : ''}
                        key={kind}
                        onClick={() => {
                          open(null)
                          stop()
                          kind === 'detail' ? go('lecture/' + l.id) : setModal({ kind, lesson: l })
                        }}
                      >
                        <Icon size={16} />
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
export function Overview() {
  const rows = useRows()
  return (
    <>
      <section className="hero">
        <img className="art" src="/baki.png" alt="" fetchPriority="high" />
        <div className="copy">
          <div className="today">
            <CalendarDays size={16} />
            {dateLabel()}
          </div>
          <h1>Dərs studiyası</h1>
          <p>Dərsinizi yazın, mətnə çevirin və təhlil edin.</p>
          <NewButtons />
        </div>
      </section>
      <Stats rows={rows} />
      <div className="sectionTitle">
        <div className="row">
          <h2>Son dərslər</h2>
          <Sample />
        </div>
        <a className="link" href="#lessons">
          Hamısına bax <ArrowRight size={17} />
        </a>
      </div>
      <Table rows={rows.slice(0, 5)} />
    </>
  )
}
export function Lessons() {
  const [q, search] = useState(''),
    [order, sort] = useState('new'),
    [sub, filter] = useState('')
  const all = useRows(),
    subjects = [...new Set(all.map((l) => l.subject).filter(Boolean))]
  const rows = all
    .filter(
      (l) =>
        (!sub || l.subject === sub) &&
        lower([l.title, l.subject, ...l.segments.map((s) => s.text)].join(' ')).includes(
          lower(q.trim()),
        ),
    )
    .sort((a, b) =>
      order === 'old'
        ? a.date - b.date
        : order === 'quality'
          ? (b.analysis.score ?? -1) - (a.analysis.score ?? -1)
          : order === 'duration'
            ? b.duration - a.duration
            : b.date - a.date,
    )
  return (
    <>
      <div className="pageTop">
        <div className="row">
          <h1>Dərslərim</h1>
          <Sample />
        </div>
        <NewButtons />
      </div>
      <div className="filters">
        <label className="search">
          <Search size={19} />
          <input
            placeholder="Dərs və ya transkript axtar"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          {q && (
            <button aria-label="Axtarışı təmizlə" className="icon" onClick={() => search('')}>
              <X size={16} />
            </button>
          )}
        </label>
        <select value={sub} onChange={(e) => filter(e.target.value)} aria-label="Fənn">
          <option value="">Bütün fənlər</option>
          {subjects.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select value={order} onChange={(e) => sort(e.target.value)} aria-label="Sıralama">
          <option value="new">Ən yeni</option>
          <option value="old">Ən köhnə</option>
          <option value="duration">Ən uzun</option>
          <option value="quality">Ən yüksək bal</option>
        </select>
      </div>
      <Table rows={rows} filter={!!(sub || q)} />
    </>
  )
}
export function Analytics() {
  const all = useRows()
  const [range, setRange] = useState(0)
  const rows = all.filter((l) => !range || Date.now() - l.date < range * 86400000)
  const scored = rows.filter((l) => l.analysis.score != null)
  const metrics = [
    'Dərsin quruluşu',
    'Praktik nümunələr',
    'Auditoriyaya müraciət',
    'Nitq tempi',
    'Cümlələrin uzunluğu',
    'Dərs planı',
  ]
  return (
    <>
      <div className="pageTop">
        <div className="row">
          <h1>Analitika</h1>
          <Sample />
        </div>
        <select aria-label="Dövr" value={range} onChange={(e) => setRange(+e.target.value)}>
          <option value="0">Bütün dövr</option>
          <option value="7">Son 7 gün</option>
          <option value="30">Son 30 gün</option>
        </select>
      </div>
      <Stats rows={rows} />
      {scored.length ? (
        <section className="split analytics">
          <div className="card pad">
            <h2>Keyfiyyət dinamikası</h2>
            <p className="note">Son {Math.min(scored.length, 10)} dərs · 100 bal üzrə</p>
            <div className="bars">
              {scored
                .slice(0, 10)
                .reverse()
                .map((l) => (
                  <a key={l.id} href={'#lecture/' + l.id} title={l.title} className="barCol">
                    <span style={{ height: Math.max(1, l.analysis.score) + '%' }}>
                      <b>{l.analysis.score}</b>
                    </span>
                    <small>{dateStr(l.date).slice(0, -5)}</small>
                  </a>
                ))}
            </div>
          </div>
          <div className="card pad">
            <h2>Orta göstəricilər</h2>
            {metrics.map((name, i) => {
              const value = avg(scored.map((l) => l.analysis.metrics[i]?.[1]).filter((x) => x != null))
              return value == null ? null : (
                <div key={name} className="metric">
                  <div className="spread">
                    {name}
                    <b>{value}</b>
                  </div>
                  <span className="track">
                    <i style={{ width: value + '%' }} />
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      ) : (
        <div className="card">
          <Empty
            title="Hələ qiymətləndirmə yoxdur"
            subtitle="Seçilən dövr üçün müəllimin ən azı 20 söz dediyi dərs lazımdır."
          >
            <a className="link" href="#lessons">
              Dərslərimə keç <ArrowRight size={16} />
            </a>
          </Empty>
        </div>
      )}
      {rows.length > 0 && (
        <>
          <div className="sectionTitle">
            <h2>Dərslərin müqayisəsi</h2>
          </div>
          <Table rows={rows} />
        </>
      )}
    </>
  )
}
