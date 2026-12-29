// Cài app thẳng từ web, không qua App Store / CH Play (29/12/2026, Vicky).
// Android (Chrome…): trình duyệt có nút cài thật (beforeinstallprompt).
// iPhone: Apple KHÔNG cho web hiện nút cài — phải tự bấm Chia sẻ → Thêm vào MH chính.
// Mở link trong Zalo / Facebook: không cài được trên cả hai, phải sang Chrome / Safari.
// Test: scripts/kiemTraCaiDat.ts.

export const LINK_CAI = 'https://daiphuckhang.web.app/cai-dat'

export type Hdh = 'ios' | 'android' | 'maytinh'
export interface May { hdh: Hdh; trongApp: boolean; safari: boolean }

/** `cham` = navigator.maxTouchPoints (iPad tự xưng là máy Mac). */
export function nhanMay(ua: string, cham = 0): May {
  const hdh: Hdh = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && cham > 1) ? 'ios' : /Android/.test(ua) ? 'android' : 'maytinh'
  // "; wv)" = WebView Android. iPhone: trình duyệt thật luôn có chữ Safari hoặc tên riêng.
  const trongApp = /Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\/|TikTok|musical_ly|; wv\)/i.test(ua) || (hdh === 'ios' && !/Safari\//.test(ua))
  return { hdh, trongApp, safari: hdh === 'ios' && !trongApp && !/CriOS|FxiOS|EdgiOS|OPT\/|OPiOS|GSA\//.test(ua) }
}

/** Link mở thẳng Chrome từ trong Zalo (Android). */
export const linkChrome = (l = LINK_CAI) => `intent://${l.replace(/^https:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(l)};end`

/** Đang chạy như app đã cài (không phải trong trình duyệt). */
export const dangLaApp = () => typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true)

export interface LoiMoiCai extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
// Sự kiện tới rất sớm, có thể trước khi trang vẽ xong → giữ lại ở đây.
let moi: LoiMoiCai | null = null
const nghe = new Set<() => void>()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); moi = e as LoiMoiCai; nghe.forEach((f) => f()) })
  window.addEventListener('appinstalled', () => { moi = null; nghe.forEach((f) => f()) })
}
export const layLoiMoi = () => moi
export const boLoiMoi = () => { moi = null; nghe.forEach((f) => f()) }
export const ngheLoiMoi = (f: () => void) => { nghe.add(f); return () => { nghe.delete(f) } }
