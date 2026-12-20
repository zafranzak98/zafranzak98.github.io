// YouTube helpers for the Music window (Zafran, 19 Dec 2026). Playback uses only YouTube's documented IFrame
// Player API (https://developers.google.com/youtube/iframe_api_reference). Song titles come from YouTube's
// public oEmbed endpoint (https://www.youtube.com/oembed), which needs no key; nothing is stored beyond the visit.

// A YouTube or YouTube Music playlist link: any youtube.com link with list=<playlist id>.
// Same pattern as content-collections.ts and the editor (public/admin/config.yml).
export const PLAYLIST_LINK = /^https:\/\/(?:www\.|m\.|music\.)?youtube\.com\/(?:playlist|watch)\?(?:[^#]*&)?list=([A-Za-z0-9_-]{10,})/

export function playlistId(link: string): string | null {
  return PLAYLIST_LINK.exec(link.trim())?.[1] ?? null
}

// The player itself, in YouTube's privacy-enhanced mode (no YouTube cookies until a visitor plays).
// controls=0 is a documented player parameter: the window's own buttons drive the player through the API.
export function embedSrc(list: string, origin: string): string {
  const q = new URLSearchParams({ listType: 'playlist', list, enablejsapi: '1', controls: '0', playsinline: '1', rel: '0', origin })
  return `https://www.youtube-nocookie.com/embed/videoseries?${q}`
}

// --- The IFrame Player API (documented functions only) ---

export type YTPlayer = {
  playVideo(): void
  pauseVideo(): void
  stopVideo(): void
  nextVideo(): void
  previousVideo(): void
  playVideoAt(index: number): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  cuePlaylist(args: { listType: 'playlist'; list: string; index?: number }): void
  setShuffle(on: boolean): void
  setLoop(on: boolean): void
  setVolume(volume: number): void
  getVolume(): number
  mute(): void
  unMute(): void
  isMuted(): boolean
  getPlayerState(): number
  getCurrentTime(): number
  getDuration(): number
  getPlaylist(): string[] | null
  getPlaylistIndex(): number
  destroy(): void
}

type YTNamespace = {
  Player: new (
    el: HTMLIFrameElement,
    opts: { events: { onReady?: () => void; onStateChange?: (e: { data: number }) => void; onError?: (e: { data: number }) => void } },
  ) => YTPlayer
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

// Player states and errors, as the API reference lists them.
export const STATE = { unstarted: -1, ended: 0, playing: 1, paused: 2, buffering: 3, cued: 5 } as const
export function errorText(code: number): string {
  if (code === 101 || code === 150) return 'Its owner does not allow it to play on other websites.'
  if (code === 100) return 'It has been removed or made private.'
  if (code === 153) return 'YouTube could not identify this website.'
  return 'YouTube could not play it.'
}

let api: Promise<YTNamespace> | null = null
// Loads YouTube's API script once per visit. Rejects if it cannot load (for example blocked by an extension).
export function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (api) return api
  api = new Promise<YTNamespace>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      if (window.YT) resolve(window.YT)
    }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    s.onerror = () => {
      api = null
      reject(new Error('YouTube player script did not load'))
    }
    document.head.appendChild(s)
  })
  return api
}

// --- Song titles (oEmbed) ---

export type TrackInfo = { title: string; artist: string; thumb?: string; unavailable?: boolean }

// Words in brackets that describe the upload rather than the song: "(Official Video)", "[Lyric Video]", "(Audio)".
const UPLOAD_NOTE = /\s*[([][^)\]]*\b(?:official|video|audio|lyrics?|visuali[sz]er|music\s*video|mv|hd|4k|hq|remaster(?:ed)?)\b[^)\]]*[)\]]/gi

// Turns YouTube's raw title and channel into a song title and artist.
// "Troye Sivan - Got Me Started (Official Video)" by "TroyeSivanVEVO" → "Got Me Started" by "Troye Sivan".
// "360" by "Charli XCX - Topic" (a YouTube Music audio track) → "360" by "Charli XCX".
export function cleanTitle(rawTitle: string, channel: string): { title: string; artist: string } {
  let title = rawTitle.replace(UPLOAD_NOTE, '').replace(/\s+\|\s+.*$/, '').replace(/\s{2,}/g, ' ').trim()
  let artist = channel.replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/, '').replace(/\s*(?:Official|Music)$/i, '').trim()
  const split = /^(.+?)\s+[-–—]\s+(.+)$/.exec(title)
  if (split) {
    artist = split[1].trim()
    title = split[2].trim()
  }
  return { title: title || rawTitle, artist: artist || channel }
}

const cache = new Map<string, Promise<TrackInfo>>()
export function trackInfo(videoId: string): Promise<TrackInfo> {
  let p = cache.get(videoId)
  if (!p) {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`
    p = fetch(url)
      .then(async (r) => {
        // oEmbed answers 401 or 403 for videos that cannot be embedded, and 404 for removed or private ones.
        if (r.status === 401 || r.status === 403 || r.status === 404) return { title: 'Unavailable song', artist: '', unavailable: true }
        if (!r.ok) throw new Error(String(r.status))
        const d = (await r.json()) as { title?: string; author_name?: string; thumbnail_url?: string }
        return { ...cleanTitle(d.title ?? '', d.author_name ?? ''), thumb: d.thumbnail_url }
      })
      .catch(() => {
        cache.delete(videoId) // a network hiccup: try again next time
        return { title: '', artist: '' }
      })
    cache.set(videoId, p)
  }
  return p
}

// A playlist's cover as YouTube shows it: oEmbed gives the thumbnail of a video in it (normally the first) for
// playlists people made; YouTube Music's own mixes (RD...) get no answer. The 16:9 "mq" size has no black bars.
const covers = new Map<string, Promise<string | null>>()
export function playlistCover(list: string): Promise<string | null> {
  let p = covers.get(list)
  if (!p) {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/playlist?list=${list}`)}`
    p = fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { thumbnail_url?: string } | null) => (d?.thumbnail_url ? d.thumbnail_url.replace(/\/hqdefault\.jpg/, '/mqdefault.jpg') : null))
      .catch(() => null)
    covers.set(list, p)
  }
  return p
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const s = Math.floor(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
