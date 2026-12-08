# Arsitektur alur kerja

```mermaid
flowchart TD
  EP([👤 Executive Producer = kamu])
  subgraph B1[1 · Development]
    P1[🤖 Periset<br/>yt-viral, yt-plan<br/>+ katalog awesome-opus] --> G1{{👤 pilih-ide}}
    G1 --> P2[🤖 Analis<br/>yt-viral, yt-audit]
    P2 --> P3[🤖 Penulis + Script Supervisor<br/>yt-script · klaim→sumber]
  end
  P3 --> G2{{👤 rekam VO<br/>studio BERHENTI}}
  subgraph B2[2 · Rekaman]
    G2 --> S1[⚙️ Sound Mixer<br/>ebur128 cek level]
  end
  subgraph B3[3 · Pra-produksi]
    S1 --> P0[⚙️ unduh referensi<br/>Pinterest · YouTube · dll.]
    P0 --> R1[⚙️ Production Designer<br/>rea-video bedah video referensi]
    R1 --> SB[🤖 Sutradara + DP + Art Director<br/>storyboard.json · lookbook.md<br/>lemo-opuscar, remotion & hyperframes skills]
    SB --> G3{{👤 greenlight}}
  end
  subgraph B4[4 · Produksi]
    G3 --> PX[⚙️ pixelfx sprite sheet]
    PX --> AN[🤖 Animator<br/>HyperFrames+GSAP · Remotion+three.js · komposisi.json]
    AN --> KP[⚙️ kompositor ringan<br/>PixiJS+efek, mode cpu/angle]
  end
  subgraph B5[5 · Pasca-produksi]
    KP --> QC[⚙️ impeccable detect<br/>+ 🤖 unslop bila perlu]
    QC -->|temuan| AN
    QC --> RD[⚙️ Render + mix -14 LUFS<br/>hyperframes render / reditor produksi]
    RD --> G4{{👤 dailies / final cut}}
    G4 -->|catatan revisi| AN
  end
  subgraph B6[6 · Distribusi]
    G4 --> RL[🤖 Tim Rilis<br/>yt-package, yt-seo, yt-chapters, yt-shorts]
  end
  RL --> EP
```

## Aturan memilih mesin per adegan (ditulis Sutradara di `storyboard.json`)

| Jenis adegan | Mesin | Alasan |
|---|---|---|
| `2d`, `data` | Remotion (`studio/src/kit` reditor) | Sudah ada takarir karaoke, chip sumber, QC ritme |
| `kinetik` (tipografi, kartu, UI) | HyperFrames + GSAP | HTML murni, cepat ditulis agen, deterministik |
| `3d` | Remotion + three.js (`@remotion/three`) / `editor/gaya/kartun-3d` | Jalan di CPU (SwiftShader) di HP |
| `kompositing` (efek, glow, glitch, judul di atas footage) | `editor/kompositor` (mode `cpu`/`angle`) | Pengganti EffectCraft: tanpa build, jalan di CPU |
| `piksel` | pixelfx sprite sheet, ditempel di Remotion/HyperFrames | Efek retro/game |
| `footage` | `reditor edit` (ffmpeg) | Paling cepat di HP |

Mesin gaya reditor (`editor/gaya/render.mjs`) sudah mengenal protokol seek `window.__timelines` (GSAP) yang sama dengan HyperFrames. Jadi adegan HyperFrames nantinya juga bisa dirakit lewat `GayaKombinasi`.
