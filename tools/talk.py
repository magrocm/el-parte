#!/usr/bin/env python3
"""El Parte: the voice of the Aula's explainers.

  python3 tools/talk.py crypto-dh nn-descent    record the voice of these talks (aula/talks/<id>.json -> .mp3)
  python3 tools/talk.py --all                   record every talk whose words changed since it was last recorded
  add --listen                                  a speech recogniser listens to the result and reports every line
                                                it didn't hear as written: that's how you find words said wrong

Input: aula/talks/<id>.json {"id", "lines": [{"k", "text", "say"?, "gap"?}]}. The tool fills in "at" (start and end
of each line in seconds), "seconds" and "sha", and writes the length into aula/map.json ("talk").
"say" is what the voice reads when it must differ from the caption ("text"). "gap" is the pause after the line;
"tones": [[hertz, size], ...] fills that pause with sound.
The first run installs an open voice model (Kokoro, Apache 2.0, about 350 MB) in ~/.cache/el-parte-voice. Nothing is sent out.
"""
import fcntl, hashlib, json, os, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOME = Path(os.environ.get("EL_PARTE_VOICE", Path.home() / ".cache/el-parte-voice"))
MODEL = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
VOICE, RATE, GAP, LEAD, TAIL = "af_heart", 24000, .34, .35, .9

args = [a for a in sys.argv[1:] if not a.startswith("--")]
listen = "--listen" in sys.argv


def setup():
    py = HOME / "venv/bin/python"
    need = ["kokoro-onnx==0.6.1", "soundfile"] + (["faster-whisper"] if listen else [])
    mark = HOME / ("ready-listen" if listen else "ready")
    if not mark.exists():
        HOME.mkdir(parents=True, exist_ok=True)
        if not py.exists():
            subprocess.run([sys.executable, "-m", "venv", str(HOME / "venv")], check=True)
        subprocess.run([str(py), "-m", "pip", "-q", "--disable-pip-version-check", "install", *need], check=True)
        for f in ("kokoro-v1.0.onnx", "voices-v1.0.bin"):
            if not (HOME / f).exists():
                subprocess.run(["curl", "-fsSL", "--retry", "3", "-o", str(HOME / (f + ".part")), MODEL + f], check=True)
                (HOME / (f + ".part")).rename(HOME / f)
        mark.touch()
    os.environ.setdefault("HF_HUB_DISABLE_XET", "1")  # the plain download works on restricted networks
    if Path(sys.prefix).resolve() != (HOME / "venv").resolve():
        os.execv(str(py), [str(py), *sys.argv])


def spoken(line):
    return line.get("say") or line["text"]


def tones(l):
    return ",".join(f"{x:g}" for t in l.get("tones", []) for x in t)


def sha(d):  # tools/check.js computes the same
    return hashlib.sha1("\n".join([VOICE] + [f"{spoken(l)}|{round(l.get('gap', GAP) * 1000)}|{tones(l)}" for l in d["lines"]]).encode()).hexdigest()[:12]


def save(p, d):
    p.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n")


def record(kokoro, path, d):
    import numpy as np, soundfile as sf
    cache = HOME / "lines"
    cache.mkdir(exist_ok=True)
    out, t = [np.zeros(int(LEAD * RATE), "float32")], LEAD
    for i, l in enumerate(d["lines"]):
        f = cache / (hashlib.sha1((VOICE + spoken(l)).encode()).hexdigest() + ".wav")
        if not f.exists():
            a, r = kokoro().create(spoken(l), voice=VOICE, speed=1.0, lang="en-us")
            assert r == RATE
            loud = np.where(np.abs(a) > .008)[0]  # cut the silence at both ends; the gaps are ours
            sf.write(f, a[max(0, loud[0] - 480):loud[-1] + 1400], r)
        a, _ = sf.read(f, dtype="float32")
        gap = l.get("gap", GAP) if i < len(d["lines"]) - 1 else TAIL
        rest = np.zeros(int(gap * RATE), "float32")
        if l.get("tones"):  # pure tones played in the pause: [[hertz, size], ...]
            x = np.arange(len(rest)) / RATE
            edge = np.clip(np.minimum(x - .15, x[-1] - .2 - x) / .12, 0, 1)
            wave = sum(a_ * np.sin(2 * np.pi * hz * x) for hz, a_ in l["tones"])
            rest = (wave / np.abs(wave).max() * .16 * edge).astype("float32")
        l["at"] = [round(t, 2), round(t + len(a) / RATE, 2)]
        out += [a, rest]
        t += len(a) / RATE + gap
    wav = HOME / (d["id"] + ".wav")
    sf.write(wav, np.concatenate(out), RATE)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", str(RATE), "-ac", "1",
                    "-c:a", "libmp3lame", "-b:a", "56k", "-map_metadata", "-1", str(path.with_suffix(".mp3"))], check=True)
    wav.unlink()
    d["seconds"], d["sha"] = round(t, 1), sha(d)
    save(path, d)
    m = ROOT / "aula/map.json"
    lock = open(HOME / "map.lock", "w")  # several recordings can run side by side
    fcntl.flock(lock, fcntl.LOCK_EX)
    M = json.loads(m.read_text())
    for n in M["nodes"]:
        if n["id"] == d["id"]:
            n["talk"] = round(d["seconds"])
    save(m, M)
    lock.close()
    print(f"{d['id']}: {d['seconds']}s, {sum(len(spoken(l).split()) for l in d['lines'])} words, {path.with_suffix('.mp3').stat().st_size // 1024} KB")


def hear(path, d):
    from faster_whisper import WhisperModel
    global ears
    ears = globals().get("ears") or WhisperModel("base.en", device="cpu", compute_type="int8")
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(path.with_suffix(".mp3")), "-ar", "16000", "-ac", "1", "-f", "f32le", "-"], check=True, capture_output=True).stdout
    segs, _ = ears.transcribe(np.frombuffer(raw, "float32"), word_timestamps=True, beam_size=1, condition_on_previous_text=False)
    words = [w for s in segs for w in s.words]
    norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
    for l in d["lines"]:
        got = " ".join(w.word.strip() for w in words if l["at"][0] - .15 <= (w.start + w.end) / 2 <= l["at"][1] + .15)
        if norm(got) != norm(spoken(l)):
            print(f"  {d['id']}/{l['k']}\n    written: {spoken(l)}\n    heard:   {got}")


def main():
    files = sorted((ROOT / "aula/talks").glob("*.json")) if "--all" in sys.argv else [ROOT / f"aula/talks/{a}.json" for a in args]
    if not files:
        sys.exit(__doc__)
    setup()
    model = []

    def kokoro():
        if not model:
            from kokoro_onnx import Kokoro
            model.append(Kokoro(str(HOME / "kokoro-v1.0.onnx"), str(HOME / "voices-v1.0.bin")))
        return model[0]

    for p in files:
        d = json.loads(p.read_text())
        if "--all" not in sys.argv or d.get("sha") != sha(d) or not p.with_suffix(".mp3").exists():
            record(kokoro, p, d)
        if listen:
            hear(p, d)


main()
