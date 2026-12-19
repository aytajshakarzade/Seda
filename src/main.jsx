import { deviceMode } from './data'
import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  AudioLines,
  BookOpen,
  ChartColumn,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Download,
  LayoutGrid,
  Settings2,
  Trash2,
  UserRound,
  Check,
  LoaderCircle,
  Headphones,
} from 'lucide-react'
import examples from './examples.json'
import { store, exportText } from './data'
import { Overview, Lessons, Analytics } from './pages'
import { Profile, Create } from './capture'
import { Detail } from './detail'
import { Panel, Btn, Field, Meta, useApp, AppContext } from './ui'
import '@fontsource-variable/inter'
import './style.css'

const init = () => ({
  name: '',
  profile: null,
  lessons: [],
  sample: true,
  examples: examples.map((l, i) => {
    const d = new Date()
    d.setDate(d.getDate() - [0, 1, 3, 4, 7][i])
    d.setHours([10, 14, 9, 12, 10][i], i % 2 ? 30 : 0, 0)
    return { ...l, date: +d }
  }),
})
const nav = [
  ['home', LayoutGrid, 'İcmal'],
  ['lessons', BookOpen, 'Dərslərim'],
  ['analytics', ChartColumn, 'Analitika'],
  ['profile', AudioLines, 'Səs profili'],
]
function Header() {
  const { go, route, setModal, state } = useApp()
  return (
    <header>
      <div className="bar wrap">
        <a href="#home" className="logo" aria-label="Səda, ana səhifə">
          <img src="/seda.svg" width="38" height="38" alt="" />
          Səda
        </a>
        <nav>
          {nav.map(([key, Icon, label]) => (
            <a
              className={route === key || (route === 'lecture' && key === 'lessons') ? 'chosen' : ''}
              key={key}
              href={'#' + key}
            >
              <Icon size={19} />
              {label}
            </a>
          ))}
        </nav>
        <div className="tools">
          <button
            className="icon help"
            aria-label="Kömək"
            title="Kömək"
            onClick={() => setModal({ kind: 'help' })}
          >
            <CircleHelp size={22} />
          </button>
          <span className="divider" />
          <button
            className="user"
            onClick={() => setModal({ kind: 'settings' })}
            aria-label="Profil və ayarlar"
            title="Profil və ayarlar"
          >
            <span className="avatar">
              {state.name ? (
                state.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((s) => s[0])
                  .join('')
                  .toLocaleUpperCase('az')
              ) : (
                <UserRound size={22} />
              )}
            </span>
            <ChevronDown size={17} />
          </button>
        </div>
      </div>
    </header>
  )
}
function Settings() {
  const { state, patch, close, notify, go } = useApp()
  const [name, setName] = useState(state.name)
  return (
    <Panel title="Profil və ayarlar" Icon={Settings2}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          patch({ name: name.trim() })
          close()
          notify('Ayarlar yadda saxlanıldı')
        }}
      >
        <Field title="Ad və soyad">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="Adınızı daxil edin"
          />
        </Field>
        <button
          className="option"
          type="button"
          onClick={() => {
            close()
            go('profile')
          }}
        >
          <AudioLines />
          <span>
            Səs profili<small>{state.profile ? 'Aktivdir' : 'Səsinizi tanıdın'}</small>
          </span>
          <ChevronRight />
        </button>
        <label className="option">
          <BookOpen />
          <span>
            Nümunə rejimi<small>Şəxsi dərsləriniz ayrıca saxlanılır.</small>
          </span>
          <input
            type="checkbox"
            className="switch"
            checked={state.sample}
            disabled={!state.examples.length}
            onChange={(e) => {
              patch({ sample: e.target.checked })
              go('home')
            }}
          />
        </label>
        <p className="note">
          Dərslər, səs profili və ayarlar bu brauzerdə saxlanılır. Sayt məlumatlarını təmizləsəniz, onlar
          silinəcək.
        </p>
        <div className="actions">
          <Btn mode="soft" type="button" onClick={close}>
            Bağla
          </Btn>
          <Btn type="submit" Icon={Check}>
            Yadda saxla
          </Btn>
        </div>
      </form>
    </Panel>
  )
}
function Help() {
  const { setModal } = useApp()
  return (
    <Panel title="Səda necə işləyir?" Icon={CircleHelp}>
      <div className="guides">
        {[
          [
            'Səsinizi tanıdın',
            '“Səs profili” bölməsində sakit yerdə danışın. Səda səsinizin rəqəmsal nümunəsini bu brauzerdə saxlayacaq. Profil yaratmadan da dərsdə müəllimi özünüz seçə bilərsiniz.',
          ],
          [
            'Yazın və ya yükləyin',
            'Mikrofon üçün səhifəni ayrıca Chrome və ya Safari pəncərəsində açın. Yazı zamanı səhifəni açıq saxlayın. Dərs iştirakçılarının icazəsini alın.',
          ],
          [
            'Danışanları yoxlayın',
            (deviceMode ? 'Whisper Small AZ' : 'Whisper Turbo AZ') +
              ' nitqi mətnə çevirir. WeSpeaker səs parçalarını müqayisə edir. Eyni vaxtda danışıq və səs-küy səhv yarada bilər. Vaxta toxunub dinləyin, danışanı və mətni düzəldin.',
          ],
          [
            'Hesabata baxın',
            'Qiymətləndirmə yalnız müəllim kimi qeyd edilən hissələrə əsaslanır. Bal dil və temp göstəricilərinin ortasıdır. Nümunələr süni səsləndirilmiş qısa dərslərdir.',
          ],
          [
            'Məlumatlarınızı qoruyun',
            deviceMode
              ? 'Dərslər, profil və transkriptlər cihazdan çıxmır. Brauzer modelləri sayt və Hugging Face üzərindən yükləyir. Sayt məlumatları silinsə, saxlanmış dərslər də silinəcək.'
              : 'Səs və seçilmiş profil emal üçün bu saytın serverinə ötürülür. Xarici transkripsiya xidmətinə göndərilmir. Müvəqqəti fayl oxunduqdan, nəticə alındıqdan və ya sorğu müddəti bitdikdən sonra server nüsxəsi silinir.',
          ],
        ].map(([a, b], i) => (
          <div key={i}>
            <b>{i + 1}</b>
            <div>
              <strong>{a}</strong>
              <p>{b}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="actions spread">
        <a
          className="link"
          href={
            deviceMode
              ? 'https://github.com/aytajshakarzade/Seda/archive/refs/heads/main.zip'
              : '/seda.zip'
          }
          download
        >
          <Download size={17} />
          Layihə kodu (ZIP)
        </a>
        <Btn onClick={() => setModal(null)}>Aydındır</Btn>
      </div>
    </Panel>
  )
}
function SimpleModal({ modal }) {
  const { close, update, notify, state, patch, go, remove } = useApp()
  const l = modal.lesson
  const [meta, set] = useState(l || {})
  if (modal.kind === 'edit')
    return (
      <Panel title="Dərs məlumatları" Icon={BookOpen}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (meta.title.trim()) {
              update({ ...meta, title: meta.title.trim() })
              close()
              notify('Dərs yeniləndi')
            }
          }}
        >
          <Meta info={meta} set={set} />
          <div className="actions">
            <Btn type="button" mode="soft" onClick={close}>
              Ləğv et
            </Btn>
            <Btn Icon={Check} disabled={!meta.title.trim()}>
              Yadda saxla
            </Btn>
          </div>
        </form>
      </Panel>
    )
  if (modal.kind === 'export')
    return (
      <Panel title="Dərsi ixrac et" Icon={Download}>
        <p className="note">{l.title}</p>
        {[
          ['pdf', 'Hesabat və transkript', 'PDF kimi saxla və ya çap et'],
          ['txt', 'Dərsin mətni', 'TXT · mətn və göstəricilər'],
          ...(l.segments.some((s) => s.role === 'teacher')
            ? [['teacher', 'Müəllimin nitqi', 'TXT · yalnız müəllim kimi qeyd edilən hissələr']]
            : []),
          ['srt', 'Vaxtlı subtitrlər', 'SRT · danışanlarla birlikdə'],
        ].map(([key, a, b]) => (
          <button
            className="option"
            key={key}
            onClick={() => {
              close()
              if (key === 'pdf') {
                go('lecture/' + l.id)
                setTimeout(() => window.print(), 450)
              } else if (key === 'teacher')
                exportText(
                  {
                    ...l,
                    title: l.title + ' — Müəllim',
                    segments: l.segments.filter((s) => s.role === 'teacher'),
                  },
                  'txt',
                )
              else exportText(l, key)
            }}
          >
            <Download />
            <span>
              {a}
              <small>{b}</small>
            </span>
            <ChevronRight />
          </button>
        ))}
        <a
          className="option"
          href={modal.src || l.audio}
          download={l.title + '.' + (l.sample ? 'mp3' : l.ext || 'wav')}
        >
          <Headphones />
          <span>
            Orijinal fayl<small>{l.ext?.toUpperCase() || (l.sample ? 'MP3' : 'WAV')}</small>
          </span>
          <ChevronRight />
        </a>
      </Panel>
    )
  if (modal.kind === 'delete' || modal.kind === 'forget')
    return (
      <Panel title={l ? 'Dərs silinsin?' : 'Səs profili silinsin?'} Icon={Trash2}>
        <p className="note">
          {l
            ? '“' + l.title + '” dərsi, səs yazısı və hesabat bu brauzerdən silinəcək.'
            : 'Səs nümunəniz bu brauzerdən silinəcək. Əvvəlki dərslər dəyişməyəcək.'}{' '}
          Bu əməliyyatı geri qaytarmaq olmur.
        </p>
        <div className="actions">
          <Btn mode="soft" onClick={close}>
            Ləğv et
          </Btn>
          <Btn
            mode="danger"
            Icon={Trash2}
            onClick={() => {
              if (l) remove(l)
              else patch({ profile: null })
              close()
              notify(l ? 'Dərs silindi' : 'Profil silindi')
            }}
          >
            Sil
          </Btn>
        </div>
      </Panel>
    )
}
function App() {
  const [state, setState] = useState(null),
    [modal, setModal] = useState(null),
    [message, msg] = useState(''),
    [dbError, fail] = useState(false)
  const [path, setPath] = useState(location.hash.slice(1) || 'home')
  const [route, id] = path.split('/')
  const timer = useRef()
  const notify = (s) => {
    msg(s)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => msg(''), 3600)
  }
  const go = (p) => {
    location.hash = p
  }
  useEffect(() => {
    const fn = () => {
      setPath(location.hash.slice(1) || 'home')
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', fn)
    store('get', 'state')
      .then((x) => setState(x || init()))
      .catch(() => {
        fail(true)
        setState(init())
      })
    return () => window.removeEventListener('hashchange', fn)
  }, [])
  useEffect(() => {
    if (state) store('put', 'state', state).catch(() => fail(true))
  }, [state])
  if (!state)
    return (
      <div className="empty">
        <LoaderCircle className="spin" />
      </div>
    )
  const listKey = state.sample ? 'examples' : 'lessons',
    lessons = state[listKey]
  const current = lessons.find((x) => x.id === id)
  const patch = (obj) => setState((s) => ({ ...s, ...obj }))
  function update(l) {
    patch({ [listKey]: lessons.map((a) => (a.id === l.id ? l : a)) })
  }
  function remove(l) {
    const next = lessons.filter((a) => a.id !== l.id)
    patch({ [listKey]: next, sample: l.sample && next.length > 0 })
    if (!l.sample) store('delete', l.id).catch(() => fail(true))
    if (id === l.id) go('lessons')
  }
  async function add(l, blob) {
    try {
      await store('put', l.id, blob)
    } catch (e) {
      throw Error('Brauzerdə yer çatmır. Faylı endirib boş yer yaradın.')
    }
    patch({ lessons: [l, ...state.lessons], sample: false })
    setModal(null)
    go('lecture/' + l.id)
    notify('Dərs yadda saxlanıldı')
  }
  const close = () => setModal(null)
  return (
    <AppContext.Provider
      value={{ state, patch, update, lessons, modal, setModal, close, go, route, notify, remove, add }}
    >
      <Header />
      <main className="wrap">
        {dbError && (
          <div className="warn">
            Brauzer məlumatları saxlaya bilmir. Saxlama icazəsini və boş yeri yoxlayın.
          </div>
        )}
        {route === 'profile' ? (
          <Profile />
        ) : route === 'analytics' ? (
          <Analytics />
        ) : route === 'lessons' ? (
          <Lessons />
        ) : route === 'lecture' && current ? (
          <Detail key={id} lesson={current} />
        ) : (
          <Overview />
        )}
      </main>
      {modal &&
        (modal.kind === 'help' ? (
          <Help />
        ) : modal.kind === 'settings' ? (
          <Settings />
        ) : modal.kind === 'new' ? (
          <Create key={modal.mode} mode={modal.mode} />
        ) : (
          <SimpleModal key={modal.kind} modal={modal} />
        ))}
      {message && (
        <div className="toast" role="status">
          <Check size={17} />
          {message}
        </div>
      )}
    </AppContext.Provider>
  )
}
createRoot(document.getElementById('root')).render(<App />)
