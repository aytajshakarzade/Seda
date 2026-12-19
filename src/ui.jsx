import { deviceMode } from './data'
import React, { useState, useEffect, useRef, useContext, createContext } from 'react'
import { Mic, Upload, X, LoaderCircle, AudioLines, CircleAlert } from 'lucide-react'
export const AppContext = createContext(null)
export const useApp = () => useContext(AppContext)
export function Btn({ mode = '', Icon, children, loading, className = '', ...props }) {
  return (
    <button
      className={'btn ' + mode + ' ' + className}
      {...props}
      disabled={!!(loading || props.disabled)}
    >
      {loading ? <LoaderCircle className="spin" size={18} /> : Icon ? <Icon size={18} /> : null}
      {children}
    </button>
  )
}
export function NewButtons({ single = false }) {
  const { setModal } = useApp()
  return (
    <div className="row new">
      <Btn Icon={Mic} onClick={() => setModal({ kind: 'new', mode: 'record' })}>
        Dərsi başlat
      </Btn>
      {!single && (
        <Btn mode="white" Icon={Upload} onClick={() => setModal({ kind: 'new', mode: 'file' })}>
          Fayl yüklə
        </Btn>
      )}
    </div>
  )
}
export function Panel({ title, Icon, children, lock = false, wide = false, exit }) {
  const { close } = useApp()
  const ref = useRef()
  useEffect(() => {
    const el = ref.current
    el.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = ''
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        if (!lock) (exit || close)()
      }}
      onClick={(e) => {
        if (!lock && e.target === ref.current) (exit || close)()
      }}
    >
      <div className="dialogBody">
        <div className="dialogTop">
          <span className="tile small orange">
            <Icon size={21} />
          </span>
          <h2>{title}</h2>
          {!lock && (
            <button className="icon" aria-label="Bağla" onClick={exit || close}>
              <X size={21} />
            </button>
          )}
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Field({ title, opt, children }) {
  return (
    <label className="field">
      {title}
      {opt && <span> · istəyə bağlı</span>}
      {children}
    </label>
  )
}
export function Consent({ value, onChange, teacher = false }) {
  return (
    <label className="consent">
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {teacher
          ? 'Öz səsimin emalına və səs profilimin bu brauzerdə saxlanmasına razıyam.'
          : deviceMode
            ? 'İştirakçılar dərsin yazılmasına və bu cihazda emalına razılıq veriblər.'
            : 'Dərsin yazılması və bu serverdə emalı üçün iştirakçıların razılığını almışam.'}
      </span>
    </label>
  )
}
export function Warning({ children }) {
  return children ? (
    <div className="warn" role="alert">
      <CircleAlert size={17} />
      <span>{children}</span>
    </div>
  ) : null
}
export function Empty({ title, subtitle, children }) {
  return (
    <div className="empty">
      <span className="tile orange">
        <AudioLines />
      </span>
      <h3>{title}</h3>
      <p>{subtitle}</p>
      {children}
    </div>
  )
}
export function Sample() {
  const { state, patch } = useApp()
  return state.sample ? (
    <button
      className="badge sample"
      title="Nümunələri gizlət və şəxsi dərslərimə keç"
      onClick={() => patch({ sample: false })}
    >
      Nümunə rejimi <X size={13} />
    </button>
  ) : null
}

export function Meta({ info, set }) {
  const attr = (k) => ({ value: info[k], onChange: (e) => set({ ...info, [k]: e.target.value }) })
  return (
    <>
      <Field title="Dərsin adı">
        <input
          required
          maxLength={110}
          placeholder="Məsələn, Süni intellektə giriş"
          {...attr('title')}
        />
      </Field>
      <Field title="Fənn" opt>
        <input maxLength={90} placeholder="Məsələn, Kompüter elmləri" {...attr('subject')} />
      </Field>
      <Field title="Dərs planı" opt>
        <textarea
          rows={2}
          maxLength={1000}
          placeholder="Əsas mövzuları vergüllə ayırın"
          {...attr('topics')}
        />
      </Field>
    </>
  )
}
