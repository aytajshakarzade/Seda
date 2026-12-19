"""Local-only lecture audio pipeline. All times in seconds, mono at 16 kHz."""

import os

os.environ.setdefault("OMP_NUM_THREADS", "3")
os.environ["HF_HUB_OFFLINE"] = "1"
from functools import lru_cache
from pathlib import Path
from threading import Lock

import av
import kaldi_native_fbank as knf
import numpy as np
import onnxruntime as ort
from faster_whisper import WhisperModel
from faster_whisper.vad import VadOptions, get_speech_timestamps

ROOT = Path(__file__).resolve().parent / "models"
HZ = 16000
asr_lock = Lock()
ort.disable_telemetry_events()


class Notice(Exception):
    pass


def decode(file, limit=7200):
    buf = bytearray()
    try:
        file.seek(0)
        with av.open(
            file,
            options={
                "protocol_whitelist": "pipe",
                "format_whitelist": "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,mp3,wav,ogg,flac,aac",
            },
        ) as cont:
            if not cont.streams.audio:
                raise Notice("Faylda səs kanalı tapılmadı.")
            res = av.AudioResampler(format="s16", layout="mono", rate=HZ)
            for f in cont.decode(audio=0):
                f.pts = None
                for out in res.resample(f):
                    buf.extend(out.to_ndarray().tobytes())
                if len(buf) > HZ * 2 * limit:
                    raise Notice(f"Yazı çox uzundur. Hədd {limit // 60} dəqiqədir.")
            for out in res.resample(None):
                buf.extend(out.to_ndarray().tobytes())
    except Notice:
        raise
    except (av.error.FFmpegError, ValueError, OSError, OverflowError, EOFError) as exc:
        raise Notice(
            "Səs oxunmadı. MP3, WAV, M4A, WEBM və ya MP4 faylı seçin."
        ) from exc
    x = np.frombuffer(buf, dtype=np.int16).astype("float32") / 32768
    if len(x) < HZ // 2:
        raise Notice("Səs yazısı çox qısadır.")
    return x


@lru_cache(1)
def model():
    return WhisperModel(
        str(ROOT / "az"),
        device="cpu",
        compute_type="int8",
        cpu_threads=3,
        local_files_only=True,
    )


@lru_cache(1)
def voice():
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 2
    opts.inter_op_num_threads = 1
    return ort.InferenceSession(
        str(ROOT / "voice.onnx"), opts, providers=["CPUExecutionProvider"]
    )


def norm(x):
    return x / max(float(np.linalg.norm(x)), 1e-8)


def embed(x):
    opts = knf.FbankOptions()
    opts.frame_opts.dither = 0
    opts.frame_opts.samp_freq = HZ
    opts.mel_opts.num_bins = 80
    opts.mel_opts.high_freq = -400
    fb = knf.OnlineFbank(opts)
    fb.accept_waveform(HZ, (x * 32768).tolist())
    f = np.array(
        [fb.get_frame(i) for i in range(fb.num_frames_ready)], dtype=np.float32
    )
    f -= np.mean(f, axis=0)
    return norm(voice().run(None, {"feats": f[None]})[0][0])


def speech(x):
    params = VadOptions(
        threshold=0.42,
        min_speech_duration_ms=265,
        max_speech_duration_s=4.8,
        min_silence_duration_ms=310,
        speech_pad_ms=110,
    )
    return [(s["start"], s["end"]) for s in get_speech_timestamps(x, params)]


def profile(x):
    intervals = speech(x)
    if not intervals:
        raise Notice("Nitq eşidilmədi. Mikrofona yaxın danışın.")
    raw = np.concatenate([x[a:b] for a, b in intervals])
    if len(raw) < HZ * 7:
        raise Notice("Ən azı 7 saniyə aydın nitq lazımdır. Mətni sona qədər oxuyun.")
    vecs = np.stack(
        [embed(z) for z in np.array_split(raw, max(2, round(len(raw) / (HZ * 4))))]
    )
    mean = norm(vecs.mean(0))
    if np.median(vecs @ mean) < 0.46:
        raise Notice("Səs aydın deyil. Sakit yerdə təkcə öz səsinizi yazın.")
    return {"vector": mean.tolist(), "duration": round(len(raw) / HZ)}


def vector(data):
    v = np.array(data, dtype="float32")
    if v.shape != (256,) or not np.all(np.isfinite(v)) or np.linalg.norm(v) < 0.01:
        raise Notice("Səs profili oxunmadı.")
    return norm(v)


def identify(x, spans, ref=None, centers=None):
    # Online cosine clustering. Short or weak matches are never auto-labelled as teacher.
    cent = [vector(c) for c in (centers or [])[:24]]
    points = []
    for a, b in spans:
        if b - a < HZ * 0.80:
            if points and a - points[-1][1] < HZ * 0.09:
                points[-1][1] = b
                continue
            points.append([a, b, 0, "unknown", None])
            continue
        v = embed(x[a:b])
        sim = float(ref @ v) if ref is not None else None
        similarities = [float(v @ c) for c in cent]
        best = int(np.argmax(similarities)) if cent else -1
        if best >= 0 and similarities[best] >= 0.40:
            cent[best] = norm(cent[best] * 3 + v)
        elif len(cent) < 24 and b - a >= HZ * 1.2:
            best = len(cent)
            cent.append(v)
        else:
            best = -1
        label = "unknown"
        if sim is not None:
            if sim >= 0.42 and b - a >= HZ * 1.2:
                label = "teacher"
            elif sim < 0.31 and b - a >= HZ * 1.2:
                label = "other"
        points.append([a, b, best + 1, label, sim])
    # Merge adjacent fragments only when the speaker labels agree.
    groups = []
    for a, b, who, role, sim in points:
        if (
            groups
            and a - groups[-1][1] < HZ * 1.1
            and b - groups[-1][0] <= HZ * 17
            and who
            and groups[-1][2:4] == [who, role]
        ):
            groups[-1][1] = b
        else:
            groups.append([a, b, who, role])
    return groups, [v.tolist() for v in cent]


def recognize(x):
    with asr_lock:
        it, _ = model().transcribe(
            np.pad(x, (1600, 4800)),
            language="az",
            beam_size=1,
            temperature=0.0,
            condition_on_previous_text=False,
            without_timestamps=True,
            repetition_penalty=1.08,
            no_repeat_ngram_size=4,
            max_new_tokens=min(435, int(len(x) / HZ * 21 + 22)),
        )
        return " ".join(
            t.text.strip()
            for t in it
            if t.text.strip()
            and not (t.no_speech_prob > 0.60 and t.avg_logprob < -0.75)
        ).strip()


def analyze(audio, job, params):
    out = job["segments"]
    ref = vector(params["profile"]) if params.get("profile") else None
    total = len(audio)
    job.update(duration=round(total / HZ, 3), status="running", progress=1)
    centers = params.get("centers", [])
    left = 0
    while left < total:
        if job.get("cancel"):
            return
        # Bound the memory used by VAD for long lectures.
        right = min(total, left + HZ * 95)
        chunk = audio[left:right]
        spans = speech(chunk)
        if right < total and len(spans) > 1:
            right = left + spans[-1][0]
            spans = spans[:-1]
        groups, centers = identify(chunk, spans, ref, centers)
        for a, b, who, role in groups:
            if job.get("cancel"):
                return
            text = recognize(chunk[a:b])
            if text:
                out.append(
                    {
                        "start": round((left + a) / HZ, 3),
                        "end": round((left + b) / HZ, 3),
                        "speaker": who,
                        "role": role,
                        "text": text,
                    }
                )
            job.update(progress=min(99, max(1, round(100 * (left + b) / total))))
        left = right
    job.update(
        progress=100, centers=centers if params.get("live") else [], status="done"
    )
