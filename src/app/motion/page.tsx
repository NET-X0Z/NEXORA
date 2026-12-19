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
    return (
    <main className="motion-app">
      <header className="editor-topbar">
        <a className="back-button" href="../" aria-label="Kembali">‹</a>
        <div className="editor-title"><strong>{projectName}</strong><small>PROJECT · NEXORA MOTION</small></div>
        <div className="top-actions">
          <button title="Simpan proyek" onClick={saveProject}>▣</button>
          <button title="Buka proyek" onClick={loadProject}>↗</button>
          <button title="Ekspor proyek JSON" onClick={exportProjectFile}>⇩</button>
          <button className="export-button" onClick={exportVideo}>EXPORT</button>
        </div>
      </header>

      <section className="editor-body">
        <section className="preview-column">
          <div className="preview-toolbar">
            <span><i className="live-dot" /> PREVIEW</span>
            <span>9:16 <b>·</b> {fps} FPS <b>·</b> {time.toFixed(2)}s</span>
          </div>
          <div className="stage-frame">
            <div className="stage"><canvas ref={canvasRef} width={360} height={640} onPointerDown={beginStageDrag} onPointerMove={moveStageDrag} onPointerUp={endStageDrag} onPointerCancel={endStageDrag} aria-label="Canvas preview. Seret layer terpilih untuk mengubah posisi." /></div>
          </div>
          <div className="transport">
            <button onClick={() => jumpKeyframe(-1)} title="Keyframe sebelumnya">|‹◇</button>
            <button onClick={() => stepFrame(-1)} title="Frame sebelumnya">−1</button>
            <button onClick={() => setTime(0)} title="Ke awal">↤</button>
            <button className="transport-play" onClick={() => setPlaying(v => !v)}>{playing ? "Ⅱ" : "▶"}</button>
            <button onClick={() => setTime(duration)} title="Ke akhir">↦</button>
            <button onClick={() => stepFrame(1)} title="Frame berikutnya">+1</button>
            <button onClick={() => jumpKeyframe(1)} title="Keyframe berikutnya">◇›|</button>
            <output>{time.toFixed(2)} / {duration.toFixed(2)} s</output>
          </div>
        </section>

        <aside className="properties-panel">
          <div className="panel-heading"><span>PROPERTIES</span><span className="panel-counter">{active ? active.kind.toUpperCase() : "NO LAYER"}</span></div>
          <div className="layer-order"><button onClick={() => moveLayer(-1)}>↓ BACK</button><button onClick={() => moveLayer(1)}>↑ FRONT</button><button onClick={duplicateLayer}>DUPLICATE</button></div>
          {active ? <>
            <div className="selected-layer"><span className="layer-icon">{active.kind === "text" ? "T" : active.kind === "audio" ? "♫" : active.kind === "video" ? "▣" : active.kind === "image" ? "▧" : "◇"}</span><div><strong>{active.name}</strong><small>{active.kind.toUpperCase()} LAYER</small></div></div>
            {active.kind === "text" && <label className="prop">TEXT CONTENT<textarea value={active.text ?? ""} onChange={e => update({ text: e.target.value })} /></label>}
            <div className="property-section"><b>APPEARANCE</b>
              <label className="prop">Color<input type="color" value={active.color} onChange={e => update({ color: e.target.value })} /></label>
              <div className="prop-grid">
                <label className="prop">Width<input type="number" min="1" max="2000" value={active.width ?? 180} onChange={e => update({ width: Math.max(1, +e.target.value) })} /></label>
                <label className="prop">Height<input type="number" min="1" max="2000" value={active.height ?? 180} onChange={e => update({ height: Math.max(1, +e.target.value) })} /></label>
                {active.kind === "text" && <label className="prop">Font size<input type="number" min="8" max="180" value={active.fontSize ?? 38} onChange={e => update({ fontSize: Math.max(8, Math.min(180, +e.target.value)) })} /></label>}
                <label className="prop">Blur<input type="number" min="0" max="40" value={active.blur ?? 0} onChange={e => update({ blur: Math.max(0, Math.min(40, +e.target.value)) })} /></label>
              </div>
              <label className="prop">Blend mode<select value={active.blendMode ?? "source-over"} onChange={e => update({ blendMode: e.target.value as GlobalCompositeOperation })}><option value="source-over">Normal</option><option value="screen">Screen</option><option value="multiply">Multiply</option><option value="overlay">Overlay</option><option value="lighten">Lighten</option><option value="darken">Darken</option><option value="lighter">Add</option><option value="difference">Difference</option></select></label>
            </div>
            <div className="property-section"><b>TRANSFORM</b><div className="prop-grid">
              <label className="prop">X<input type="number" value={displayed?.x ?? active.x} onChange={e => update({ x: +e.target.value })} /></label>
              <label className="prop">Y<input type="number" value={displayed?.y ?? active.y} onChange={e => update({ y: +e.target.value })} /></label>
              <label className="prop">Scale<input type="number" step=".1" value={displayed?.scale ?? active.scale} onChange={e => update({ scale: +e.target.value })} /></label>
              <label className="prop">Rotation<input type="number" value={displayed?.rotation ?? active.rotation} onChange={e => update({ rotation: +e.target.value })} /></label>
              <label className="prop">Opacity<input type="number" min="0" max="1" step=".1" value={displayed?.opacity ?? active.opacity} onChange={e => update({ opacity: +e.target.value })} /></label>
            </div></div>
            <div className="property-section"><b>TIMING</b><div className="prop-grid">
              <label className="prop">Start (s)<input type="number" min="0" step=".1" value={active.start} onChange={e => update({ start: Math.max(0, +e.target.value) })} /></label>
              <label className="prop">Duration (s)<input type="number" min=".1" step=".1" value={active.duration} onChange={e => update({ duration: Math.max(.1, +e.target.value) })} /></label>
            </div></div>
            <div className="property-section"><b>KEYFRAME</b>
              <label className="prop">Interpolation<select value={easing} onChange={e => setEasing(e.target.value as Easing)}><option value="linear">Linear</option><option value="ease-in">Ease In</option><option value="ease-out">Ease Out</option><option value="ease-in-out">Ease In Out</option><option value="hold">Hold / Step</option></select></label>
              <button className="key-button" onClick={addKeyframe}>◇ ADD / UPDATE KEYFRAME</button>
              <div className="key-count">{active.keys.length} KEYFRAMES · {time.toFixed(2)}s</div>
              <button className="danger-button" onClick={removeKeyframe}>Remove keyframe at playhead</button>
              <button className="danger-button" onClick={() => { setLayers(v => v.filter(l => l.id !== selected)); setSelected(layers.find(l => l.id !== selected)?.id ?? ""); }}>Delete layer</button>
            </div>
          </> : <p className="empty">Select a layer to edit.</p>}
        </aside>
      </section>

      <section className="timeline-panel">
        <div className="timeline-top">
          <div className="timeline-title"><strong>TIMELINE</strong><span>{layers.length} TRACKS</span></div>
          <div className="timeline-settings"><label>ZOOM <input aria-label="Timeline zoom" type="range" min="0.5" max="4" step="0.1" value={timelineZoom} onChange={e => setTimelineZoom(+e.target.value)} /></label><label>DURATION <input type="number" min="1" max="600" value={duration} onChange={e => setDuration(Math.max(1, Math.min(600, +e.target.value || 1)))} /></label><label>FPS <select value={fps} onChange={e => setFps(+e.target.value)}><option>24</option><option>25</option><option>30</option><option>50</option><option>60</option></select></label></div>
        </div>
        <div className="timeline-scroll"><div className="timeline-inner" style={{ minWidth: (100 * timelineZoom) + "%" }}>
          <div className="timeline-ruler"><span className="ruler-spacer">TRACKS</span><div className="ruler-scale"><span>0:00</span><span>{(duration/4).toFixed(1)}s</span><span>{(duration/2).toFixed(1)}s</span><span>{(duration*.75).toFixed(1)}s</span><span>{duration}s</span></div></div>
          {layers.map(layer => <div className={"timeline-row " + (selected === layer.id ? "chosen" : "")} key={layer.id}>
            <button className="track-name" onClick={() => setSelected(layer.id)}><span>{layer.kind === "audio" ? "♫" : layer.kind === "video" ? "▣" : layer.kind === "image" ? "▧" : layer.kind === "text" ? "T" : "◇"}</span><b>{layer.name}</b><small>{layer.kind.toUpperCase()}</small></button>
            <div className="track" onClick={e => { if ((e.target as HTMLElement).closest(".clip")) return; const rect = e.currentTarget.getBoundingClientRect(); setSelected(layer.id); setTime(Math.max(0, Math.min(duration, ((e.clientX - rect.left) / rect.width) * duration))); }}>
              <div className={"clip " + layer.kind} style={{ left: (layer.start/duration*100)+"%", width: (layer.duration/duration*100)+"%" }} onPointerDown={e => beginClipDrag(e, layer, "move")} onPointerMove={moveClipDrag} onPointerUp={endClipDrag} onPointerCancel={endClipDrag} title="Drag to move clip">
                <span className="clip-handle left" onPointerDown={e => beginClipDrag(e, layer, "left")} onPointerMove={moveClipDrag} onPointerUp={endClipDrag} onPointerCancel={endClipDrag} />
                <span className="clip-handle right" onPointerDown={e => beginClipDrag(e, layer, "right")} onPointerMove={moveClipDrag} onPointerUp={endClipDrag} onPointerCancel={endClipDrag} />
                <span className="clip-label">{layer.name}</span>
              </div>
              {layer.keys.map(k => <i className="key-diamond" key={k.time} style={{ left: (k.time/duration*100)+"%" }}>◆</i>)}
              <b className="playhead" style={{ left: (time/duration*100)+"%" }} />
            </div>
          </div>)}
        </div></div>
        {layers.filter(layer => layer.kind === "audio" && layer.mediaUrl).map(layer => <audio key={layer.id} ref={element => { if (element) audioRefs.current.set(layer.id, element); else audioRefs.current.delete(layer.id); }} src={layer.mediaUrl} preload="auto" />)}
        <input className="timeline-scrubber" type="range" min="0" max={duration} step=".01" value={Math.min(time,duration)} onChange={e => setTime(+e.target.value)} aria-label="Timeline playhead" />
        <div className="timeline-status"><span>{notice}</span><span>{time.toFixed(2)}s / {duration.toFixed(2)}s</span></div>
      </section>

      <nav className="tool-dock" aria-label="Add layer tools">
        <button onClick={() => addLayer("text")}><b>T</b><span>TEXT</span></button>
        <button onClick={() => addLayer("rect")}><b>▰</b><span>SHAPE</span></button>
        <button onClick={() => addLayer("circle")}><b>◯</b><span>ELLIPSE</span></button>
        <label><b>＋</b><span>MEDIA</span><input type="file" accept="image/*,video/*,audio/*" onChange={e => importMedia(e.target.files?.[0])} /></label>
        <button onClick={() => setNotice("Effect stack akan ditambahkan pada tahap berikutnya.")}><b>✧</b><span>EFFECTS</span></button>
      </nav>
      <footer className="motion-footer">NEXORA MOTION <span>PRO MOTION DESIGN WORKSPACE · BUILD 0.2</span></footer>

      <style jsx global>{`
        .motion-app{min-height:100vh;background:#08090d;color:#f2f3f8;font-family:Arial,Helvetica,sans-serif;padding-bottom:26px;--editor-bg:#08090d;--editor-panel:#11131b;--editor-line:#292c39;--editor-muted:#85899a;--editor-accent:#8e72ff}
        .editor-topbar{height:58px;display:flex;align-items:center;gap:12px;padding:0 17px;background:#101116;border-bottom:1px solid #292b35;position:sticky;top:0;z-index:20}
        .back-button{width:31px;height:31px;display:grid;place-items:center;border:1px solid #30323d;border-radius:7px;color:#d7d8df;font-size:24px;line-height:1}
        .editor-title{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}.editor-title strong{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.editor-title small{font-size:8px;letter-spacing:1.3px;color:#747887}
        .top-actions{display:flex;align-items:center;gap:5px}.top-actions button{height:31px;min-width:31px;border:1px solid #30323d;border-radius:6px;background:#1a1b23;color:#d6d7e0;font-size:13px}.top-actions .export-button{padding:0 12px;background:#8e72ff;border-color:#8e72ff;color:#0c0917;font-size:9px;font-weight:900;letter-spacing:.8px}
        .editor-body{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:12px;max-width:1500px;margin:0 auto;padding:12px}
        .preview-column{min-width:0;background:#101116;border:1px solid #292b35;border-radius:9px;display:flex;flex-direction:column;align-items:center;min-height:540px}
        .preview-toolbar{width:100%;height:35px;display:flex;align-items:center;justify-content:space-between;padding:0 12px;border-bottom:1px solid #242630;color:#9b9dab;font-size:9px;letter-spacing:.9px}.preview-toolbar b{color:#555967;margin:0 4px}.live-dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:#9d82ff;box-shadow:0 0 7px #9d82ff;margin-right:7px}
        .stage-frame{flex:1;display:flex;align-items:center;justify-content:center;width:100%;min-height:0;padding:14px;background:radial-gradient(ellipse,#171923 0%,#101116 65%)}
        .stage{height:min(66vh,620px);aspect-ratio:9/16;max-width:100%;background:#000;border:1px solid #454653;overflow:hidden;box-shadow:0 12px 40px #0009}.stage canvas{width:100%;height:100%;display:block;object-fit:contain;touch-action:none;cursor:grab}.stage canvas:active{cursor:grabbing}
        .transport{height:51px;width:100%;display:flex;align-items:center;justify-content:center;gap:6px;border-top:1px solid #292b35;background:#14151c}.transport button{height:29px;min-width:30px;border:1px solid #32343f;background:#20212a;color:#d9dae2;border-radius:5px;font-size:10px}.transport .transport-play{width:36px;height:36px;border:0;border-radius:50%;background:#8e72ff;color:#0b0817;font-weight:900;font-size:14px}.transport output{font:10px ui-monospace,monospace;color:#a8a9b5;margin-left:9px;min-width:82px}
        .properties-panel{background:#11131a;border:1px solid #292b35;border-radius:9px;padding:13px;min-width:0;max-height:calc(100vh - 85px);overflow:auto}.panel-heading{display:flex;justify-content:space-between;align-items:center;color:#aeb0bc;font-size:9px;letter-spacing:1.3px;font-weight:800}.panel-counter{color:#806fe1;font-size:8px}
        .layer-order{display:flex;gap:5px;margin:13px 0}.layer-order button{flex:1;padding:7px 3px;background:#1b1c25;border:1px solid #30323d;border-radius:5px;color:#aeb0bc;font-size:8px;font-weight:700}
        .selected-layer{display:flex;align-items:center;gap:9px;padding:10px;background:#191a23;border:1px solid #2d2f3b;border-radius:6px;margin:10px 0 14px}.layer-icon{width:28px;height:28px;display:grid;place-items:center;background:#30264e;border-radius:5px;color:#c1aaff;font-weight:900}.selected-layer div{display:flex;flex-direction:column;gap:4px;min-width:0}.selected-layer strong{font-size:11px;overflow:hidden;text-overflow:ellipsis}.selected-layer small{font-size:8px;color:#7c7f8e;letter-spacing:1px}
        .property-section{border-top:1px solid #292b35;padding-top:12px;margin-top:13px}.property-section>b{font-size:8px;color:#888b9a;letter-spacing:1.2px}.prop{display:block;font-size:9px;color:#999cab;margin:10px 0}.prop input:not([type=color]),.prop textarea,.prop select{display:block;width:100%;margin-top:5px;background:#090a0f;color:#e7e8ee;border:1px solid #30323d;border-radius:5px;padding:8px;min-width:0;font-size:11px}.prop input[type=color]{display:block;margin-top:6px;width:100%;height:28px;background:#090a0f;border:1px solid #30323d;border-radius:5px}.prop textarea{height:55px;resize:vertical}.prop-grid{display:grid;grid-template-columns:1fr 1fr;gap:0 8px}.key-button{width:100%;padding:10px;background:#29213f;border:1px solid #5b458f;border-radius:5px;color:#d6c9ff;font-size:9px;font-weight:800;letter-spacing:.5px}.key-count{font-size:9px;color:#898b9b;margin-top:8px}.danger-button{display:block;margin-top:9px;background:transparent;border:1px solid #49303a;border-radius:5px;color:#d89aaa;padding:7px 9px;font-size:9px}.empty{font-size:10px;color:#85899a}
        .timeline-panel{max-width:1500px;margin:0 12px 12px;padding:12px;background:#11131a;border:1px solid #292b35;border-radius:9px;overflow:hidden}.timeline-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}.timeline-title{display:flex;align-items:center;gap:10px;white-space:nowrap}.timeline-title strong{font-size:10px;letter-spacing:1.1px}.timeline-title span{font-size:8px;color:#85899a}.timeline-settings{display:flex;align-items:center;gap:12px}.timeline-settings label{display:flex;align-items:center;gap:6px;color:#85899a;font-size:8px;letter-spacing:.5px}.timeline-settings input[type=range]{width:75px;accent-color:#9279ff}.timeline-settings input[type=number],.timeline-settings select{width:50px;background:#090a0f;border:1px solid #30323d;border-radius:4px;color:#d9dae2;padding:5px;font-size:9px}
        .timeline-scroll{overflow-x:auto;overscroll-behavior-x:contain;scrollbar-color:#444052 #11131a}.timeline-inner{min-width:100%}.timeline-ruler{display:flex;height:28px;border-bottom:1px solid #292b35}.ruler-spacer{flex:0 0 130px;padding:8px 8px 0;color:#777b8a;font-size:8px;letter-spacing:1px}.ruler-scale{display:flex;flex:1;justify-content:space-between;padding:8px 4px 0;color:#777b8a;font:8px ui-monospace,monospace}.timeline-row{height:43px;display:flex;align-items:stretch;border-bottom:1px solid #22242e}.track-name{flex:0 0 130px;min-width:0;display:grid;grid-template-columns:18px minmax(0,1fr);grid-template-rows:1fr 1fr;align-content:center;text-align:left;padding:5px 8px;background:#151720;border:0;border-right:1px solid #2b2d39;color:#c6c7d1}.track-name>span{grid-row:1/3;align-self:center;color:#a78dff;font-size:12px}.track-name b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:9px;font-weight:600}.track-name small{font-size:7px;color:#747887;letter-spacing:.8px}.timeline-row.chosen .track-name{background:#211c31}.timeline-row.chosen .track-name b{color:#d6c8ff}.track{height:100%;position:relative;flex:1;min-width:0;background:repeating-linear-gradient(90deg,#ffffff08 0,#ffffff08 1px,transparent 1px,transparent 25%);touch-action:pan-x}.clip{position:absolute;top:9px;height:24px;border-radius:4px;min-width:10px;cursor:grab;touch-action:none;overflow:hidden;background:linear-gradient(90deg,#59429a,#3b6c7e);border:1px solid #8b72d7}.clip.text{background:linear-gradient(90deg,#59429a,#7754b0)}.clip.rect,.clip.circle{background:linear-gradient(90deg,#286d7b,#357d89);border-color:#4aa9b5}.clip.audio{background:linear-gradient(90deg,#28684e,#348a68);border-color:#54b78c}.clip.video{background:linear-gradient(90deg,#315a91,#3e79ae);border-color:#639ad5}.clip.image{background:linear-gradient(90deg,#87603a,#a47a48);border-color:#d2a269}.clip:active{cursor:grabbing}.clip-label{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding:5px 9px;font-size:8px;color:#f5f0ff;pointer-events:none}.clip-handle{position:absolute;top:0;bottom:0;width:7px;background:#e8e3ffb8;cursor:ew-resize;z-index:4}.clip-handle.left{left:0;border-radius:4px 0 0 4px}.clip-handle.right{right:0;border-radius:0 4px 4px 0}.key-diamond{position:absolute;top:14px;color:#f2d889;font-size:9px;font-style:normal;z-index:2;pointer-events:none;text-shadow:0 1px 3px #000}.playhead{position:absolute;top:0;bottom:0;width:1px;background:#ff6b9a;box-shadow:0 0 6px #ff6b9a;z-index:3;pointer-events:none}.timeline-scrubber{width:100%;accent-color:#9a80ff;margin:10px 0 0}.timeline-status{display:flex;justify-content:space-between;gap:10px;margin-top:5px;color:#777b8a;font-size:8px}
        .tool-dock{max-width:900px;margin:0 auto 12px;display:flex;justify-content:center;gap:6px;padding:8px;background:#14151d;border:1px solid #2c2e39;border-radius:9px}.tool-dock button,.tool-dock label{width:74px;min-height:48px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;background:transparent;border:1px solid transparent;border-radius:6px;color:#aeb0bc;font-size:8px;letter-spacing:.6px;cursor:pointer}.tool-dock button:hover,.tool-dock label:hover{background:#242131;border-color:#4a3b70;color:#d9caff}.tool-dock b{font-size:16px;color:#c0aaff}.tool-dock input{display:none}
        .motion-footer{max-width:1500px;margin:0 auto;padding:0 14px;color:#737786;font-size:8px;letter-spacing:1.2px}.motion-footer span{float:right}
        @media(max-width:760px){.editor-topbar{height:52px;padding:0 9px;gap:7px}.back-button{width:28px;height:28px}.editor-title strong{font-size:11px}.editor-title small{font-size:7px}.top-actions{gap:3px}.top-actions button{height:28px;min-width:27px;font-size:11px}.top-actions .export-button{padding:0 8px;font-size:8px}.editor-body{display:flex;flex-direction:column;padding:7px;gap:7px}.preview-column{min-height:0;border-radius:7px}.preview-toolbar{height:29px;font-size:8px}.stage-frame{padding:8px;min-height:0}.stage{height:min(43vh,440px);width:auto;max-width:100%}.transport{height:43px;gap:3px}.transport button{height:26px;min-width:25px;font-size:9px}.transport .transport-play{height:32px;width:32px}.transport output{font-size:8px;min-width:67px;margin-left:3px}.properties-panel{max-height:none;padding:10px;order:3}.property-section{display:block}.timeline-panel{margin:0 7px 8px;padding:9px}.timeline-top{align-items:flex-start;flex-direction:column;gap:8px}.timeline-settings{width:100%;justify-content:space-between;gap:6px}.timeline-settings label{font-size:7px}.timeline-settings input[type=range]{width:55px}.timeline-ruler .ruler-spacer,.track-name{flex-basis:105px}.track-name{padding:5px 5px;grid-template-columns:15px minmax(0,1fr)}.track-name b{font-size:8px}.timeline-row{height:39px}.clip{top:8px;height:22px}.clip-label{font-size:7px;padding:5px}.tool-dock{position:sticky;bottom:5px;z-index:10;margin:8px 7px;padding:5px;gap:2px;justify-content:space-around;box-shadow:0 5px 25px #000b}.tool-dock button,.tool-dock label{flex:1;width:auto;min-height:43px;font-size:7px}.tool-dock b{font-size:14px}.motion-footer{padding:0 9px}.motion-footer span{float:none;display:block;margin-top:5px}}
        @media(max-width:390px){.top-actions button:nth-child(2),.top-actions button:nth-child(3){display:none}.stage{height:min(40vh,390px)}.transport{gap:2px}.transport button{min-width:23px}.transport output{min-width:59px;font-size:7px}.timeline-settings{flex-wrap:wrap}.tool-dock button,.tool-dock label{min-height:40px}}
      `}</style>
    </main>
  );
}
