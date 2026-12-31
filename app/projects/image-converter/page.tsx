"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { convert, openImage, sampleFile, size, supported, type Format, type Source } from "./engine";
import "./converter.css";

const paths = {
  back: "M20 12H4m7-7-7 7 7 7",
  shield: "M12 3 4 6v5c0 5 3 8 8 10 5-2 8-5 8-10V6z M8.5 12l2.3 2.3 4.7-5",
  upload: "M12 16V3m-5 5 5-5 5 5M4 15v4q0 2 2 2h12q2 0 2-2v-4",
  download: "M12 3v13m-5-5 5 5 5-5M4 16v3q0 2 2 2h12q2 0 2-2v-3",
  close: "M6 6l12 12M18 6 6 18",
  settings: "M4 7h4m4 0h8M4 17h8m4 0h4M8 5h4v4H8zM12 15h4v4h-4z",
  reset: "M3 10a9 9 0 1 1 2 8M3 4v6h6",
  photo: "M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M3 17l6-6 5 5 3-3 4 4M15 8h.1",
};

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>;
}

function Prints() {
  return <svg aria-hidden="true" viewBox="0 0 200 134" width="176" height="118">
    <defs>
      <linearGradient id="ic-sky" x2="0" y2="1">
        <stop stopColor="#7549bf" /><stop offset=".55" stopColor="#ff8985" /><stop offset="1" stopColor="#fdd087" />
      </linearGradient>
    </defs>
    <g transform="rotate(-19 99 84)">
      <rect x="26" y="21" width="105" height="83" rx="7" fill="#cbc9ff" />
      <path fill="#736dd2" d="M32 27h93v69H32z"/><path fill="#443d9e" d="M32 70 60 45l65 39v12H32Z"/>
    </g>
    <g transform="rotate(17 100 87)">
      <rect x="75" y="18" width="105" height="83" rx="7" fill="#e2ffb2" />
      <path fill="#bcec79" d="M81 24h93v69H81z"/><path fill="#478a70" d="M81 85 146 43l28 28v22H81Z"/>
    </g>
    <g transform="rotate(-4 100 75)">
      <rect x="42" y="26" width="116" height="91" rx="7" fill="#fffaf1"/>
      <rect x="48" y="32" width="104" height="74" rx="3" fill="url(#ic-sky)"/>
      <circle cx="116" cy="62" r="14" fill="#fff4be"/>
      <path d="m48 79 25-20 34 26 29-18 16 14v25H48Z" fill="#974e7e"/>
      <path d="m48 81 17-9 26 16 29-9 32 15v12H48Z" fill="#4c3372"/>
      <path d="m48 90 34 7 34-10 36 11v8H48Z" fill="#242344"/>
    </g>
  </svg>;
}

// Each object URL lives only as long as the matching file.
function useFileUrl(file?: Blob) {
  const [item, setItem] = useState<{ file: Blob; url: string }>();
  useEffect(() => {
    if (!file) { setItem(undefined); return; }
    const url = URL.createObjectURL(file);
    setItem({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return item && item.file === file ? item.url : undefined;
}

type Result = { source: Source; key: string; blob: Blob };

export default function ImageConverter() {
  const input = useRef<HTMLInputElement>(null);
  const selection = useRef(0);
  const [source, setSource] = useState<Source>();
  const [result, setResult] = useState<Result>();
  const [format, setFormat] = useState<Format>("webp");
  const [canWebP, setCanWebP] = useState(true);
  const [quality, setQuality] = useState(85);
  const [matte, setMatte] = useState("#ffffff");
  const [widthText, setWidthText] = useState("");
  const [compare, setCompare] = useState(50);
  const [loading, setLoading] = useState(false);
  const [drag, setDrag] = useState(false);
  const [fileError, setFileError] = useState("");
  const [error, setError] = useState("");
  const width = Number(widthText);
  const valid = source && Number.isInteger(width) && width > 0 && width <= source.bitmap.width;
  const height = source && valid ? Math.max(1, Math.round(width * source.bitmap.height / source.bitmap.width)) : 0;
  const key = [format, width, quality, matte].join("/");
  const output = result && result.source === source && result.key === key ? result.blob : undefined;
  const originalUrl = useFileUrl(source?.file);
  const outputUrl = useFileUrl(output);
  const filename = (source?.file.name.replace(/\.[^.]+$/, "") || "image") + "-converted." + format;
  const delta = output && source ? (1 - output.size / source.file.size) * 100 : 0;

  useEffect(() => {
    if (!supported("webp")) { setCanWebP(false); setFormat("png"); }
    return () => { selection.current++; };
  }, []);
  useEffect(() => () => source?.bitmap.close(), [source]);

  async function load(files?: FileList) {
    const token = ++selection.current;
    setLoading(true);
    setFileError("");
    try {
      if (files && files.length !== 1) throw new Error("Choose one image at a time.");
      const next = await openImage(files ? files[0] : await sampleFile());
      if (token !== selection.current) { next.bitmap.close(); return; }
      setSource(next);
      setWidthText(String(next.bitmap.width));
      setCompare(50);
      setResult(undefined);
    } catch (e) {
      if (token === selection.current) setFileError(e instanceof Error ? e.message : "Could not open this file.");
    } finally {
      if (token === selection.current) setLoading(false);
    }
  }

  useEffect(() => {
    setError("");
    if (!source || !valid) { setResult(undefined); return; }
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const blob = await convert(source, format, quality, width, matte);
        if (active) setResult({ source, key, blob });
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Could not convert this image.");
      }
    }, 200);
    return () => { active = false; window.clearTimeout(timer); };
  }, [source, format, quality, width, matte, valid, key]);

  function reset() {
    setFormat(canWebP ? "webp" : "png");
    setQuality(85);
    setMatte("#ffffff");
    setWidthText(source ? String(source.bitmap.width) : "");
    setCompare(50);
  }

  return <main className="ic-page">
    <div className="ic-wrap">
      <nav aria-label="Portfolio"><Link href="/"><Icon name="back"/> Portfolio</Link>
        <span className="ic-private"><Icon name="shield"/> Processed on your device</span>
      </nav>
      <header>
        <p className="ic-eyebrow">Project 02</p>
        <h1>Image converter<span>.</span></h1>
        <p>Convert, resize and compress images without uploading them.</p>
      </header>
      <div className="ic-grid">
        <div className="ic-panel ic-workspace">
          <div className="ic-row ic-top">
            <h2><Icon name="photo"/> {source ? "Preview" : "Source image"}</h2>
            {source && <button type="button" className="ic-quiet" onClick={() => {
              selection.current++; setSource(undefined); setResult(undefined);
              setFileError(""); setLoading(false); setWidthText("");
            }}><Icon name="close"/> Remove</button>}
          </div>
          <input hidden type="file" aria-label="Choose source image" ref={input} accept="image/png,image/jpeg,image/webp"
            onChange={e => { if (e.target.files?.length) void load(e.target.files); e.target.value = ""; }} />
          <div className={"ic-drop" + (drag ? " ic-hover" : "") + (source ? " ic-loaded" : "")}
            onDragOver={e => { e.preventDefault(); setDrag(true); }}
            onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false); }}
            onDrop={e => { e.preventDefault(); setDrag(false); void load(e.dataTransfer.files); }}>
            {!source ? <div className="ic-empty">
              <Prints/>
              <h3>{drag ? "Drop to open" : "Drop an image here"}</h3>
              <p>PNG, JPEG or WebP · Up to 25 MB</p>
              <button className="ic-browse" onClick={() => input.current?.click()} disabled={loading}>
                <Icon name="upload"/> {loading ? "Opening…" : "Choose image"}
              </button>
              <button className="ic-sample" onClick={() => void load()} disabled={loading}>Try a sample image</button>
            </div> : <>
              <div className="ic-picture" style={{backgroundImage: originalUrl ? 'url("' + originalUrl + '")' : undefined}}/>
              {outputUrl && <>
                <div className="ic-after" style={{clipPath: "inset(0 0 0 " + compare + "%)"}}>
                  <div className="ic-picture" style={{backgroundImage: 'url("' + outputUrl + '")'}}/>
                </div>
                <span className="ic-tag">Original</span><span className="ic-tag ic-right">Converted</span>
                <div className="ic-divider" style={{left: compare + "%"}}><span>‹ ›</span></div>
                <input className="ic-scrub" type="range" aria-label="Compare original and converted images"
                  aria-valuetext={compare + "% original"} min="0" max="100" value={compare}
                  onChange={e => setCompare(Number(e.target.value))}/>
              </>}
              {drag && <strong className="ic-replace">Drop to replace</strong>}
            </>}
          </div>
          {source && <div className="ic-details">
            <div><strong title={source.file.name}>{source.file.name}</strong>
              <p>{source.bitmap.width} × {source.bitmap.height} px · {size(source.file.size)}</p></div>
            <button className="ic-quiet" onClick={() => input.current?.click()} disabled={loading}>{loading ? "Opening…" : "Replace"}</button>
          </div>}
          {fileError && <p role="alert" className="ic-error">{fileError}</p>}
        </div>
        <section className="ic-panel ic-controls" aria-label="Conversion settings">
          <div className="ic-row ic-top"><h2><Icon name="settings"/> Export settings</h2>
            <button className="ic-quiet" onClick={reset}><Icon name="reset"/> Reset</button></div>
          <fieldset>
            <legend>Output format</legend>
            <div className="ic-formats">
              {(["jpg", "png", "webp"] as const).map(f => <button key={f} aria-pressed={format === f}
                disabled={f === "webp" && !canWebP} onClick={() => setFormat(f)}>
                {f === "webp" ? "WebP" : f.toUpperCase()}
              </button>)}
            </div>
            {!canWebP && <p className="ic-help">WebP export is unavailable in this browser.</p>}
          </fieldset>
          {format !== "png" ? <div className="ic-setting">
            <div className="ic-row"><label htmlFor="ic-q">Quality</label><output htmlFor="ic-q">{quality}%</output></div>
            <input id="ic-q" min="1" max="100" type="range" value={quality} onChange={e => setQuality(Number(e.target.value))}/>
            <div className="ic-row ic-hints"><span>Smaller file</span><span>Higher quality</span></div>
          </div> : <p className="ic-help">PNG uses lossless compression and supports transparency.</p>}
          {format === "jpg" && <div className="ic-row ic-matte">
            <label htmlFor="ic-colour">Replace transparency with</label>
            <input id="ic-colour" type="color" value={matte} onChange={e => setMatte(e.target.value)}/>
          </div>}
          <div className="ic-setting">
            <div className="ic-row"><label htmlFor="ic-width">Width</label>
              <button disabled={!source} className="ic-quiet" onClick={() => source && setWidthText(String(source.bitmap.width))}>Original size</button>
            </div>
            <div className="ic-width"><input id="ic-width" type="number" inputMode="numeric" min="1"
              max={source?.bitmap.width} step="1" placeholder="Original" value={widthText} disabled={!source}
              onChange={e => setWidthText(e.target.value)} aria-invalid={!!source && !valid}/>
              <span>px</span></div>
            {source && !valid ? <p className="ic-error">Enter a whole number from 1 to {source.bitmap.width}.</p> :
              <p className="ic-help">{height ? "Height " + height + " px · " : ""}Aspect ratio locked</p>}
          </div>
          <div className="ic-save">
            <div aria-live="polite">
              {error ? <p className="ic-error">{error}</p> :
                output && source ? <div className="ic-row ic-estimate"><strong>{size(output.size)}</strong>
                  <span className={delta > 0 ? "ic-green" : ""}>{Math.abs(delta) < .05 ? "Same size" :
                  Math.abs(delta).toFixed(1) + "% " + (delta > 0 ? "smaller" : "larger")}</span></div> :
                  valid && <p className="ic-help">Converting…</p>}
            </div>
            {outputUrl && !loading ? <a className="ic-download" href={outputUrl} download={filename}>
              <Icon name="download"/> Download {format === "webp" ? "WebP" : format.toUpperCase()}</a> :
              <button className="ic-download" disabled><Icon name="download"/> Download image</button>}
          </div>
        </section>
      </div>
      <footer>Still images only · 24 MP maximum · 8,192 px per side</footer>
    </div>
  </main>;
}
