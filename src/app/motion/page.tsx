"use client";

import { useEffect, useRef, useState } from "react";
import { evaluateTransform, validateProject, type Easing, type MotionLayer } from "@/lib/motion/engine";

type Layer = MotionLayer;

const imageCache = new Map<string, HTMLImageElement>();
const videoCache = new Map<string, HTMLVideoElement>();

function getImage(url: string) {
  let image = imageCache.get(url);
  if (!image) {
    image = new Image();
    image.src = url;
    imageCache.set(url, image);
  }
  return image;
}

function getVideo(url: string) {
  let video = videoCache.get(url);
  if (!video) {
    video = document.createElement("video");
    video.src = url;
    video.muted = true;
    video.preload = "auto";
    video.playsInline = true;
    videoCache.set(url, video);
  }
  return video;
}

const uid = () => Math.random().toString(36).slice(2, 9);
const initial: Layer[] = [
  { id: "title", name: "Judul utama", kind: "text", text: "NEXORA\nMOTION", color: "#f4f5fb", x: 180, y: 270, scale: 1, rotation: 0, opacity: 1, start: 0, duration: 5, keys: [] },
  { id: "shape", name: "Shape neon", kind: "circle", color: "#8b72ff", x: 180, y: 390, scale: 1.1, rotation: 0, opacity: .8, start: 0, duration: 5, keys: [] }
];

function drawLayer(ctx: CanvasRenderingContext2D, layer: Layer, time: number) {
  if (layer.kind === "audio" || time < layer.start || time > layer.start + layer.duration) return;
  const p = evaluateTransform(layer, layer.keys, time);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rotation * Math.PI / 180);
  ctx.scale(p.scale, p.scale);
  ctx.globalAlpha = Math.max(0, Math.min(1, p.opacity));
  ctx.globalCompositeOperation = layer.blendMode ?? "source-over";
  ctx.filter = layer.blur ? "blur(" + Math.max(0, Math.min(40, layer.blur)) + "px)" : "none";
  if (layer.kind === "text") {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 " + Math.max(8, Math.min(180, layer.fontSize ?? 38)) + "px Arial";
    ctx.shadowColor = layer.color;
    ctx.shadowBlur = 18;
    (layer.text ?? "").split("\n").forEach((line, i, lines) => ctx.fillText(line, 0, (i - (lines.length - 1) / 2) * 46));
  } else if (layer.kind === "rect") {
    ctx.shadowColor = layer.color; ctx.shadowBlur = 22; ctx.fillStyle = layer.color;
    ctx.fillRect(-(layer.width ?? 180) / 2, -(layer.height ?? 110) / 2, layer.width ?? 180, layer.height ?? 110);
  } else if (layer.kind === "circle") {
    ctx.shadowColor = layer.color; ctx.shadowBlur = 26; ctx.strokeStyle = layer.color; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, 0, (layer.width ?? 144) / 2, (layer.height ?? 144) / 2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = layer.color + "22"; ctx.fill();
  } else if (layer.kind === "image" && layer.imageUrl) {
    const image = getImage(layer.imageUrl);
    if (image.complete && image.naturalWidth > 0) ctx.drawImage(image, -(layer.width ?? 180) / 2, -(layer.height ?? 180) / 2, layer.width ?? 180, layer.height ?? 180);
  } else if (layer.kind === "video" && layer.mediaUrl) {
    const video = getVideo(layer.mediaUrl);
    const target = Math.max(0, time - layer.start);
    if (video.readyState >= 2) {
      if (Math.abs(video.currentTime - target) > 0.12 && target < (video.duration || Infinity)) video.currentTime = target;
      try { ctx.drawImage(video, -(layer.width ?? 320) / 2, -(layer.height ?? 180) / 2, layer.width ?? 320, layer.height ?? 180); } catch {}
    }
  }
  ctx.restore();
}

export default function MotionEditor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [layers, setLayers] = useState<Layer[]>(initial);
  const [selected, setSelected] = useState("title");
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(5);
  const [fps, setFps] = useState(30);
  const [easing, setEasing] = useState<Easing>("ease-in-out");
  const [mediaRevision, setMediaRevision] = useState(0);
  const [projectName, setProjectName] = useState("Proyek tanpa judul");
  const audioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSources = useRef<Map<string, MediaElementAudioSourceNode>>(new Map());
  const [notice, setNotice] = useState("Siap mengedit");
  const [timelineZoom, setTimelineZoom] = useState(1);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; originX: number; originY: number } | null>(null);
  const clipDragRef = useRef<{ pointerId: number; layerId: string; mode: "move" | "left" | "right"; startX: number; originalStart: number; originalDuration: number } | null>(null);
  const active = layers.find(l => l.id === selected) ?? layers[0];
  const displayed = active ? evaluateTransform(active, active.keys, time) : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    bg.addColorStop(0, "#151326"); bg.addColorStop(1, "#080b13");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#ffffff0c"; ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
    for (let y = 0; y < canvas.height; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }
    [...layers].reverse().forEach(layer => drawLayer(ctx, layer, time));
  }, [layers, time, mediaRevision]);

  useEffect(() => {
    const cleanups: Array<() => void> = [];
    layers.forEach(layer => {
      if (layer.kind === "image" && layer.imageUrl) {
        const image = getImage(layer.imageUrl);
        if (!image.complete) {
          const loaded = () => setMediaRevision(value => value + 1);
          image.addEventListener("load", loaded, { once: true });
          image.addEventListener("error", loaded, { once: true });
          cleanups.push(() => { image.removeEventListener("load", loaded); image.removeEventListener("error", loaded); });
        }
      }
      if (layer.kind === "video" && layer.mediaUrl) {
        const video = getVideo(layer.mediaUrl);
        const loaded = () => setMediaRevision(value => value + 1);
        video.addEventListener("loadeddata", loaded, { once: true });
        cleanups.push(() => video.removeEventListener("loadeddata", loaded));
      }
    });
    return () => cleanups.forEach(cleanup => cleanup());
  }, [layers]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setTime(t => t >= duration ? 0 : Math.min(duration, t + .04)), 40);
    return () => window.clearInterval(id);
  }, [playing, duration]);

  const update = (patch: Partial<Layer>) => setLayers(items => items.map(l => {
    if (l.id !== selected) return l;
    const { x, y, scale, rotation, opacity, ...other } = patch;
    const transformPatch = { ...(x === undefined ? {} : { x }), ...(y === undefined ? {} : { y }), ...(scale === undefined ? {} : { scale }), ...(rotation === undefined ? {} : { rotation }), ...(opacity === undefined ? {} : { opacity }) };
    const hasTransform = Object.keys(transformPatch).length > 0;
    if (!hasTransform || l.keys.length === 0) return { ...l, ...patch };
    const current = evaluateTransform(l, l.keys, time);
    const frame = { ...current, ...transformPatch, time, easing };
    const keys = [...l.keys.filter(key => Math.abs(key.time - time) >= 0.035), frame].sort((a, b) => a.time - b.time);
    return { ...l, ...other, keys };
  }));
  const beginStageDrag = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!active || active.kind === "audio") return;
    const rect = event.currentTarget.getBoundingClientRect();
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, originX: displayed?.x ?? active.x, originY: displayed?.y ?? active.y };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
    void rect;
  };
  const moveStageDrag = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const dx = (event.clientX - drag.startX) * (360 / rect.width);
    const dy = (event.clientY - drag.startY) * (640 / rect.height);
    update({ x: Math.round(drag.originX + dx), y: Math.round(drag.originY + dy) });
  };
  const endStageDrag = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };
  const beginClipDrag = (event: React.PointerEvent<HTMLDivElement>, layer: Layer, mode: "move" | "left" | "right") => {
    event.stopPropagation();
    event.preventDefault();
    setSelected(layer.id);
    clipDragRef.current = { pointerId: event.pointerId, layerId: layer.id, mode, startX: event.clientX, originalStart: layer.start, originalDuration: layer.duration };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveClipDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = clipDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const track = event.currentTarget.closest(".track");
    if (!(track instanceof HTMLElement)) return;
    const rect = track.getBoundingClientRect();
    const delta = (event.clientX - drag.startX) / Math.max(1, rect.width) * duration;
    setLayers(items => items.map(layer => {
      if (layer.id !== drag.layerId) return layer;
      if (drag.mode === "move") {
        const start = Math.max(0, Math.min(duration - layer.duration, drag.originalStart + delta));
        return { ...layer, start: Math.round(start * fps) / fps };
      }
      if (drag.mode === "left") {
        const end = drag.originalStart + drag.originalDuration;
        const start = Math.max(0, Math.min(end - 1 / fps, drag.originalStart + delta));
        return { ...layer, start: Math.round(start * fps) / fps, duration: Math.max(1 / fps, end - Math.round(start * fps) / fps) };
      }
      const nextDuration = Math.max(1 / fps, Math.min(duration - drag.originalStart, drag.originalDuration + delta));
      return { ...layer, duration: Math.round(nextDuration * fps) / fps };
    }));
  };
  const endClipDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (clipDragRef.current?.pointerId === event.pointerId) {
      clipDragRef.current = null;
      setNotice("Posisi clip diperbarui");
    }
  };

  const stepFrame = (direction: -1 | 1) => setTime(value => Math.max(0, Math.min(duration, value + direction / fps)));
  const jumpKeyframe = (direction: -1 | 1) => {
    if (!active?.keys.length) return;
    const ordered = [...active.keys].sort((a, b) => a.time - b.time);
    const target = direction > 0 ? ordered.find(key => key.time > time + 0.001) : [...ordered].reverse().find(key => key.time < time - 0.001);
    if (target) setTime(target.time);
  };

  const addLayer = (kind: Layer["kind"]) => {
    const id = uid();
    const count = layers.filter(l => l.kind === kind).length + 1;
    const next: Layer = { id, name: kind === "text" ? "Teks " + count : kind === "rect" ? "Persegi " + count : kind === "circle" ? "Lingkaran " + count : "Gambar " + count, kind, text: kind === "text" ? "Teks baru" : undefined, color: "#65d9e8", x: 180, y: 320, scale: 1, rotation: 0, opacity: 1, start: 0, duration, width: kind === "circle" ? 144 : 180, height: kind === "circle" ? 144 : 110, fontSize: 38, blur: 0, blendMode: "source-over", keys: [] };
    setLayers(v => [...v, next]); setSelected(id); setNotice("Layer ditambahkan");
  };
  const addKeyframe = () => {
    if (!active) return;
    const current = evaluateTransform(active, active.keys, time);
    const key = { ...current, time, easing };
    update({ keys: [...active.keys.filter(k => Math.abs(k.time - time) > .03), key].sort((a,b) => a.time-b.time) });
    setNotice("Keyframe ditambahkan pada " + time.toFixed(2) + "s");
  };
  const projectData = () => ({ format: "NEXORA-MOTION" as const, version: 3, projectName, duration, fps, width: 360, height: 640, layers });

  const saveProject = () => {
    try {
      localStorage.setItem("nexora-motion-project", JSON.stringify(projectData()));
      setNotice("Proyek tersimpan di perangkat ini");
    } catch {
      setNotice("Penyimpanan lokal penuh. Gunakan Ekspor Proyek untuk backup.");
    }
  };

  const exportProjectFile = () => {
    const blob = new Blob([JSON.stringify(projectData(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".nexora.json";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    setNotice("File proyek NEXORA berhasil dibuat");
  };

  const importProjectFile = (file?: File) => {
    if (!file) return;
    if (file.size > 120 * 1024 * 1024) { setNotice("File proyek terlalu besar (maksimum 120 MB)"); return; }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const p: unknown = JSON.parse(String(reader.result));
        if (!validateProject(p)) throw new Error("format");
        setProjectName(p.projectName || "Proyek impor");
        setDuration(Math.max(1, Math.min(600, p.duration)));
        setFps(p.fps);
        setLayers(p.layers);
        setSelected(p.layers[0]?.id ?? "");
        setTime(0);
        setNotice("Proyek berhasil diimpor dari file");
      } catch {
        setNotice("File tidak valid atau bukan proyek NEXORA MOTION");
      }
    };
    reader.readAsText(file);
  };
  const loadProject = () => {
    const raw = localStorage.getItem("nexora-motion-project");
    if (!raw) return setNotice("Belum ada proyek tersimpan");
    try { const p: unknown = JSON.parse(raw); if (!validateProject(p)) throw new Error("format"); setProjectName(p.projectName); setDuration(p.duration); setFps(p.fps); setLayers(p.layers); setSelected(p.layers[0]?.id ?? ""); setNotice("Proyek berhasil dibuka"); } catch { setNotice("File proyek tidak valid"); }
  };
  const exportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !("MediaRecorder" in window)) return setNotice("Ekspor video belum didukung browser ini");
    const stream = canvas.captureStream(fps);
    let audioContext: AudioContext | null = null;
    try {
      if (audioRefs.current.size && "AudioContext" in window) {
        audioContext = audioContextRef.current ?? new AudioContext();
        audioContextRef.current = audioContext;
        const destination = audioContext.createMediaStreamDestination();
        audioRefs.current.forEach((audio, id) => {
          let source = audioSources.current.get(id);
          if (!source) {
            source = audioContext!.createMediaElementSource(audio);
            audioSources.current.set(id, source);
            source.connect(audioContext!.destination);
          }
          source.connect(destination);
        });
        destination.stream.getAudioTracks().forEach(track => stream.addTrack(track));
        await audioContext.resume();
      }
    } catch {
      setNotice("Audio export tidak tersedia pada browser ini; video tetap diekspor tanpa audio");
    }
    const chunks: BlobPart[] = [];
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus") ? "video/webm;codecs=vp9,opus" : MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm";
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: recorder.mimeType || "video/webm" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".webm"; anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      stream.getTracks().forEach(track => track.stop());
      setPlaying(false); setNotice("Render WebM selesai · " + fps + " FPS");
    };
    setTime(0); setPlaying(true); recorder.start(250);
    window.setTimeout(() => { if (recorder.state !== "inactive") recorder.stop(); }, duration * 1000);
  };
  const importMedia = (file?: File) => {
    if (!file) return;
    const kind: Layer["kind"] = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : "image";
    if (!["image", "video", "audio"].includes(kind) || (!file.type.startsWith("image/") && !file.type.startsWith("video/") && !file.type.startsWith("audio/"))) {
      setNotice("Format media tidak didukung"); return;
    }
    if (file.size > 80 * 1024 * 1024) { setNotice("File melebihi batas 80 MB untuk impor browser"); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const id = uid();
      const next: Layer = { id, name: file.name, kind, imageUrl: kind === "image" ? String(reader.result) : undefined, mediaUrl: kind !== "image" ? String(reader.result) : undefined, color: "#fff", x: 180, y: 320, scale: 1, rotation: 0, opacity: 1, start: 0, duration, width: 180, height: 180, fontSize: 38, blur: 0, blendMode: "source-over", keys: [] };
      setLayers(v => [...v, next]); setSelected(id); setNotice(kind.toUpperCase() + " media ditambahkan");
    };
    reader.readAsDataURL(file);
  };

  const duplicateLayer = () => {
    if (!active) return;
    const id = uid();
    const copy: Layer = { ...active, id, name: active.name + " copy", keys: active.keys.map(key => ({ ...key })) };
    setLayers(items => [...items, copy]); setSelected(id); setNotice("Layer berhasil diduplikasi");
  };

  const removeKeyframe = () => {
    if (!active) return;
    const next = active.keys.filter(key => Math.abs(key.time - time) >= 0.035);
    if (next.length === active.keys.length) { setNotice("Tidak ada keyframe pada playhead"); return; }
    update({ keys: next }); setNotice("Keyframe pada playhead dihapus");
  };

  const moveLayer = (direction: -1 | 1) => setLayers(items => {
    const index = items.findIndex(layer => layer.id === selected);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= items.length) return items;
    const next = [...items]; [next[index], next[target]] = [next[target], next[index]];
    return next;
  });

  useEffect(() => {
    audioRefs.current.forEach((audio, id) => {
      const layer = layers.find(item => item.id === id);
      if (!layer) { audio.pause(); return; }
      const localTime = time - layer.start;
      if (playing && layer.kind === "audio" && localTime >= 0 && localTime <= layer.duration) {
        if (Math.abs(audio.currentTime - localTime) > 0.35) audio.currentTime = localTime;
        void audio.play().catch(() => setNotice("Browser memblokir audio preview. Tekan Play kembali."));
      } else {
        audio.pause();
        if (localTime < 0) audio.currentTime = 0;
      }
    });
  }, [time, playing, layers]);

  return (
    <main className="motion-app">
      <header className="motion-top">
        <a className="motion-brand" href="../"><span>NXR</span> MOTION</a>
        <div className="motion-project"><input value={projectName} onChange={e => setProjectName(e.target.value)} aria-label="Nama proyek" /><small>PROJECT · LOCAL</small></div>
        <div className="motion-actions"><button onClick={saveProject}>Simpan</button><button onClick={loadProject}>Buka</button><button onClick={exportProjectFile}>Ekspor proyek</button><label className="project-import">Impor proyek<input type="file" accept=".json,.nexora.json,application/json" onChange={e => importProjectFile(e.target.files?.[0])} /></label><button className="primary" onClick={exportVideo}>Ekspor WebM</button></div>
      </header>
      <section className="motion-workspace">
        <aside className="motion-tools">
          <div className="panel-label">CREATE LAYER</div>
          <button onClick={() => addLayer("text")}>T <span>Teks</span></button>
          <button onClick={() => addLayer("rect")}>▰ <span>Persegi</span></button>
          <button onClick={() => addLayer("circle")}>◯ <span>Lingkaran</span></button>
          <label className="tool-upload">＋ <span>Media</span><input type="file" accept="image/*,video/*,audio/*" onChange={e => importMedia(e.target.files?.[0])} /></label>
          <div className="tool-tip">Media lokal: gambar, video, dan audio. Maksimum 80 MB per file.</div>
        </aside>
        <section className="motion-stage-wrap">
          <div className="stage-heading"><span>CANVAS PREVIEW</span><span>9:16 · 30 FPS</span></div>
          <div className="stage"><canvas ref={canvasRef} width={360} height={640} onPointerDown={beginStageDrag} onPointerMove={moveStageDrag} onPointerUp={endStageDrag} onPointerCancel={endStageDrag} aria-label="Canvas. Seret layer terpilih untuk mengubah posisi." /></div>
          <div className="play-controls"><button onClick={() => jumpKeyframe(-1)} title="Keyframe sebelumnya">◆‹</button><button onClick={() => stepFrame(-1)} title="Frame sebelumnya">−1f</button><button onClick={() => setTime(0)} title="Ke awal">↤</button><button className="play" onClick={() => setPlaying(v => !v)}>{playing ? "Ⅱ" : "▶"}</button><button onClick={() => setTime(duration)} title="Ke akhir">↦</button><button onClick={() => stepFrame(1)} title="Frame berikutnya">+1f</button><button onClick={() => jumpKeyframe(1)} title="Keyframe berikutnya">◆›</button><span>{time.toFixed(2)}s / {duration.toFixed(2)}s</span></div>
        </section>
        <aside className="motion-properties">
          <div className="panel-label">PROPERTIES</div>
          <div className="layer-order"><button onClick={() => moveLayer(-1)} title="Kirim ke belakang">↓ Back</button><button onClick={() => moveLayer(1)} title="Bawa ke depan">↑ Front</button><button onClick={duplicateLayer}>Duplicate</button></div>
          {active ? <>
            <div className="selected-name">{active.name}</div>
            {active.kind === "text" && <label className="prop">Isi teks<textarea value={active.text ?? ""} onChange={e => update({ text: e.target.value })} /></label>}
            <label className="prop">Warna<input type="color" value={active.color} onChange={e => update({ color: e.target.value })} /></label>
            <div className="prop-grid">
              <label className="prop">Lebar<input type="number" min="1" max="2000" value={active.width ?? 180} onChange={e => update({ width: Math.max(1, +e.target.value) })} /></label>
              <label className="prop">Tinggi<input type="number" min="1" max="2000" value={active.height ?? 180} onChange={e => update({ height: Math.max(1, +e.target.value) })} /></label>
              {active.kind === "text" && <label className="prop">Ukuran teks<input type="number" min="8" max="180" value={active.fontSize ?? 38} onChange={e => update({ fontSize: Math.max(8, Math.min(180, +e.target.value)) })} /></label>}
              <label className="prop">Blur<input type="number" min="0" max="40" value={active.blur ?? 0} onChange={e => update({ blur: Math.max(0, Math.min(40, +e.target.value)) })} /></label>
              <label className="prop">Blend mode<select value={active.blendMode ?? "source-over"} onChange={e => update({ blendMode: e.target.value as GlobalCompositeOperation })}><option value="source-over">Normal</option><option value="screen">Screen</option><option value="multiply">Multiply</option><option value="overlay">Overlay</option><option value="lighten">Lighten</option><option value="darken">Darken</option><option value="lighter">Add</option><option value="difference">Difference</option></select></label>
              <label className="prop">Mulai (s)<input type="number" min="0" step=".1" value={active.start} onChange={e => update({ start: Math.max(0, +e.target.value) })} /></label>
              <label className="prop">Durasi (s)<input type="number" min=".1" step=".1" value={active.duration} onChange={e => update({ duration: Math.max(.1, +e.target.value) })} /></label>
              <label className="prop">X<input type="number" value={displayed?.x ?? active.x} onChange={e => update({ x: +e.target.value })} /></label>
              <label className="prop">Y<input type="number" value={displayed?.y ?? active.y} onChange={e => update({ y: +e.target.value })} /></label>
              <label className="prop">Scale<input type="number" step=".1" value={displayed?.scale ?? active.scale} onChange={e => update({ scale: +e.target.value })} /></label>
              <label className="prop">Rotation<input type="number" value={displayed?.rotation ?? active.rotation} onChange={e => update({ rotation: +e.target.value })} /></label>
              <label className="prop">Opacity<input type="number" min="0" max="1" step=".1" value={displayed?.opacity ?? active.opacity} onChange={e => update({ opacity: +e.target.value })} /></label>
            </div>
            <label className="prop">Interpolasi keyframe<select value={easing} onChange={e => setEasing(e.target.value as Easing)}><option value="linear">Linear</option><option value="ease-in">Ease In</option><option value="ease-out">Ease Out</option><option value="ease-in-out">Ease In Out</option><option value="hold">Hold / Step</option></select></label>
            <button className="key-button" onClick={addKeyframe}>◇ Tambah / perbarui keyframe</button>
            <div className="key-count">{active.keys.length} keyframe · waktu {time.toFixed(2)}s</div>
            <button className="delete-layer" onClick={removeKeyframe}>Hapus keyframe pada playhead</button>
            <button className="delete-layer" onClick={() => { setLayers(v => v.filter(l => l.id !== selected)); setSelected(layers.find(l => l.id !== selected)?.id ?? ""); }}>Hapus layer</button>
          </> : <p className="empty">Pilih atau tambahkan layer.</p>}
        </aside>
      </section>
      <section className="timeline-panel">
        <div className="timeline-head"><div><b>TIMELINE</b><small>{layers.length} LAYERS</small></div><label className="zoom-control">Zoom <input aria-label="Zoom timeline" type="range" min="0.5" max="4" step="0.1" value={timelineZoom} onChange={e => setTimelineZoom(+e.target.value)} /><b>{timelineZoom.toFixed(1)}×</b></label><label>Durasi <input type="number" min="1" max="600" value={duration} onChange={e => setDuration(Math.max(1, Math.min(600, +e.target.value || 1)))} /> s</label><label>FPS <select value={fps} onChange={e => setFps(+e.target.value)}><option>24</option><option>25</option><option>30</option><option>50</option><option>60</option></select></label></div>
        <div className="timeline-scroll"><div className="timeline-inner" style={{ minWidth: (100 * timelineZoom) + "%" }}>
          <div className="ruler"><span>0s</span><span>{(duration/4).toFixed(1)}s</span><span>{(duration/2).toFixed(1)}s</span><span>{(duration*.75).toFixed(1)}s</span><span>{duration}s</span></div>
          {layers.map(layer => <div className={"timeline-row " + (selected === layer.id ? "chosen" : "")} key={layer.id} onClick={() => setSelected(layer.id)}><span title={layer.name}>{layer.kind === "audio" ? "♫ " : layer.kind === "video" ? "▣ " : layer.kind === "image" ? "▧ " : "◇ "}{layer.name}</span><div className="track" onClick={e => { const rect = e.currentTarget.getBoundingClientRect(); setSelected(layer.id); setTime(Math.max(0, Math.min(duration, ((e.clientX - rect.left) / rect.width) * duration))); }}><div className={"clip " + layer.kind} style={{ left: (layer.start/duration*100)+"%", width: (layer.duration/duration*100)+"%" }} onPointerDown={e => beginClipDrag(e, layer, "move")} onPointerMove={moveClipDrag} onPointerUp={endClipDrag} onPointerCancel={endClipDrag} title="Geser untuk memindahkan clip">
              <span className="clip-handle left" onPointerDown={e => beginClipDrag(e, layer, "left")} onPointerMove={moveClipDrag} onPointerUp={endClipDrag} onPointerCancel={endClipDrag} />
              <span className="clip-handle right" onPointerDown={e => beginClipDrag(e, layer, "right")} onPointerMove={moveClipDrag} onPointerUp={endClipDrag} onPointerCancel={endClipDrag} />
            </div>{layer.keys.map(k => <i key={k.time} style={{ left: (k.time/duration*100)+"%" }}>◆</i>)}<b className="playhead" style={{ left: (time/duration*100)+"%" }} /></div></div>)}
        </div></div>
        {layers.filter(layer => layer.kind === "audio" && layer.mediaUrl).map(layer => <audio key={layer.id} ref={element => { if (element) audioRefs.current.set(layer.id, element); else audioRefs.current.delete(layer.id); }} src={layer.mediaUrl} preload="auto" />)}
        <input className="scrubber" type="range" min="0" max={duration} step=".01" value={Math.min(time,duration)} onChange={e => setTime(+e.target.value)} aria-label="Posisi timeline" />
        <div className="timeline-foot"><span>{notice}</span><span>Autosave manual · 30 FPS</span></div>
      </section>
      <footer className="motion-footer">NEXORA MOTION <span>ORIGINAL MOTION GRAPHICS EDITOR · BUILD 0.1</span></footer>
      <style jsx global>{`
        .motion-app{min-height:100vh;background:#080a10;color:#edf0fa;font-family:Arial,sans-serif;font-size:13px;padding-bottom:25px}
        .motion-top{height:68px;border-bottom:1px solid #242938;display:flex;align-items:center;justify-content:space-between;padding:0 22px;gap:18px;background:#0d1018;position:sticky;top:0;z-index:5}
        .motion-brand{font-size:17px;font-weight:800;letter-spacing:1px;white-space:nowrap}.motion-brand span{color:#8d79ff}
        .motion-project{display:flex;flex-direction:column;gap:4px;min-width:130px}.motion-project input{background:transparent;border:0;color:#fff;font-weight:700;width:190px;outline:none}.motion-project small,.panel-label,.stage-heading,.timeline-head small{font-size:9px;letter-spacing:1.4px;color:#858ba0}
        .motion-actions{display:flex;gap:7px}.motion-actions button,.project-import,.motion-tools button,.play-controls button{border:1px solid #30364a;background:#171c29;color:#dce1f0;border-radius:7px;padding:9px 12px;font-size:11px}.project-import{display:inline-flex;align-items:center;cursor:pointer;border:1px solid #30364a;background:#171c29;color:#dce1f0;border-radius:7px;padding:9px 12px;font-size:11px}.project-import input{display:none}.motion-actions .primary{background:#8d79ff;border-color:#8d79ff;color:#090b12;font-weight:800}
        .motion-workspace{display:grid;grid-template-columns:145px minmax(280px,1fr) 225px;gap:15px;padding:18px;max-width:1440px;margin:auto}
        .motion-tools,.motion-properties{background:#10141e;border:1px solid #242a3a;border-radius:10px;padding:14px;min-height:300px}
        .motion-tools button,.tool-upload{display:flex;align-items:center;gap:11px;width:100%;margin-top:12px;text-align:left}.motion-tools button:first-letter{color:#9b8bff}.motion-tools button span,.tool-upload span{color:#dce1f0}
        .tool-upload{border:1px solid #30364a;background:#171c29;color:#a99aff;border-radius:7px;padding:9px 12px;font-size:11px;cursor:pointer}.tool-upload input{display:none}.tool-tip{font-size:10px;line-height:1.6;color:#747c91;margin-top:25px}
        .motion-stage-wrap{display:flex;align-items:center;flex-direction:column;min-width:0}.stage-heading{display:flex;justify-content:space-between;width:min(100%,380px);padding:3px 0 10px}.stage{height:min(68vh,640px);aspect-ratio:9/16;max-width:100%;background:#0a0c13;border:1px solid #343a50;border-radius:7px;overflow:hidden;box-shadow:0 16px 60px #0008}.stage canvas{width:100%;height:100%;display:block;object-fit:contain;touch-action:none;cursor:grab}.stage canvas:active{cursor:grabbing}
        .play-controls{display:flex;align-items:center;gap:9px;margin-top:12px}.play-controls .play{background:#8d79ff;color:#090b12;border:0;border-radius:50%;width:34px;height:34px}.play-controls span{font-size:10px;color:#a0a7b9;font-variant-numeric:tabular-nums}
        .selected-name{font-weight:700;margin:18px 0 13px}.prop{display:block;font-size:10px;color:#9299ac;margin:12px 0}.prop input:not([type=color]),.prop textarea{display:block;width:100%;margin-top:6px;background:#090c13;color:#e8eafa;border:1px solid #2a3041;border-radius:5px;padding:8px;min-width:0}.prop input[type=color]{display:block;margin-top:7px;width:100%;height:30px;background:#090c13;border:1px solid #2a3041;border-radius:5px}.prop textarea{height:58px;resize:vertical}.prop select,.timeline-head select{display:block;width:100%;margin-top:6px;background:#090c13;color:#e8eafa;border:1px solid #2a3041;border-radius:5px;padding:8px}.timeline-head select{display:inline-block;width:auto;margin:0 0 0 5px}.layer-order{display:flex;gap:6px;margin-top:12px}.layer-order button{flex:1;background:#171c29;color:#cbd0df;border:1px solid #30364a;border-radius:5px;padding:6px;font-size:9px}.prop-grid{display:grid;grid-template-columns:1fr 1fr;gap:0 8px}.key-button{width:100%;background:#292044;color:#d6cfff;border:1px solid #57459a;border-radius:6px;padding:10px;margin-top:8px}.key-count,.empty{font-size:10px;color:#858ba0;margin-top:9px}.delete-layer{margin-top:22px;background:transparent;border:1px solid #603c4b;color:#e9a5b6;border-radius:5px;padding:7px 10px;font-size:10px}
        .timeline-panel{max-width:1400px;margin:0 auto 0;padding:15px 18px;background:#10141e;border:1px solid #242a3a;border-radius:10px;overflow:hidden}.timeline-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:15px}.timeline-head b{font-size:11px;letter-spacing:1px}.timeline-head small{margin-left:10px} .timeline-head label{font-size:10px;color:#9299ac}.timeline-head .zoom-control{display:flex;align-items:center;gap:7px}.timeline-head .zoom-control input{width:90px}.timeline-head .zoom-control b{color:#c4b8ff;font-size:9px}.timeline-head input{width:55px;background:#090c13;color:#fff;border:1px solid #2a3041;padding:5px;border-radius:4px;margin:0 4px}
        .timeline-scroll{overflow-x:auto;overscroll-behavior-x:contain;scrollbar-color:#41465e #10141e}.timeline-inner{min-width:100%;}.ruler{display:flex;justify-content:space-between;color:#747c91;font-size:9px;padding:0 0 7px 112px;border-bottom:1px solid #252b3a}.timeline-row{height:39px;display:flex;align-items:center;gap:10px;border-bottom:1px solid #202636;cursor:pointer}.timeline-row>span{width:102px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px;color:#aab0c2}.timeline-row.chosen>span{color:#b9aaff}.track{height:23px;position:relative;flex:1;background:repeating-linear-gradient(90deg,#ffffff07 0,#ffffff07 1px,transparent 1px,transparent 25%);border-radius:4px}.clip{position:absolute;top:3px;height:17px;border-radius:4px;background:linear-gradient(90deg,#6553b7,#388e9b);min-width:10px;cursor:grab;touch-action:none}.clip:active{cursor:grabbing}.clip-handle{position:absolute;top:0;bottom:0;width:7px;background:#ffffffa8;cursor:ew-resize;z-index:4}.clip-handle.left{left:0;border-radius:4px 0 0 4px}.clip-handle.right{right:0;border-radius:0 4px 4px 0}.clip.audio{background:linear-gradient(90deg,#287e68,#52b99b)}.clip.video{background:linear-gradient(90deg,#315f9c,#4c9ee2)}.clip.image{background:linear-gradient(90deg,#86603a,#d9a45c)}.track i{position:absolute;top:2px;color:#fff;font-size:10px;font-style:normal;text-shadow:0 0 5px #000;z-index:2}.track .playhead{position:absolute;top:-7px;bottom:-7px;width:1px;background:#ff6e9b;box-shadow:0 0 6px #ff6e9b;z-index:3;pointer-events:none}.scrubber{width:100%;accent-color:#9a85ff;margin:12px 0 0}.timeline-foot{display:flex;justify-content:space-between;color:#7e879b;font-size:9px;margin-top:5px;gap:10px}.motion-footer{max-width:1400px;margin:20px auto 0;padding:0 18px;color:#858ba0;font-size:9px;letter-spacing:1.4px}.motion-footer span{float:right}
        @media(max-width:760px){.play-controls{gap:4px;flex-wrap:wrap;justify-content:center}.play-controls button{padding:7px 8px}.play-controls span{width:100%;text-align:center}.timeline-head{flex-wrap:wrap;gap:10px}.timeline-head .zoom-control{order:4;width:100%}.timeline-head .zoom-control input{flex:1}.motion-top{height:auto;min-height:60px;padding:10px;flex-wrap:wrap;gap:9px}.motion-project{order:3;width:100%;flex-direction:row;align-items:center;justify-content:space-between}.motion-project input{width:65%}.motion-actions{gap:4px}.motion-actions button{padding:8px;font-size:10px}.motion-workspace{grid-template-columns:1fr 1fr;padding:10px;gap:9px}.motion-stage-wrap{grid-column:1/-1;grid-row:1}.stage{height:min(58vh,560px)}.motion-tools,.motion-properties{min-height:0;padding:10px}.motion-tools{display:grid;grid-template-columns:1fr 1fr;gap:6px}.motion-tools .panel-label,.tool-tip{grid-column:1/-1}.motion-tools button,.tool-upload{margin:0;padding:8px}.tool-tip{margin:5px 0}.motion-properties{grid-column:1/-1}.prop-grid{grid-template-columns:repeat(3,1fr)}.timeline-panel{margin:0 10px;padding:12px}.timeline-foot{font-size:8px}.motion-footer{padding:0 12px}.motion-footer span{float:none;display:block;margin-top:6px}}
      `}</style>
    </main>
  );
}
