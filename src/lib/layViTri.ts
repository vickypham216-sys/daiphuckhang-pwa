// Lấy GPS và nén ảnh trên máy (cần trình duyệt). Cả hai chạy được khi mất sóng.

/** Nghe GPS tối đa 12 giây, lấy lần chính xác nhất; ≤ 15 m thì dừng sớm. */
export function layGPS(): Promise<{ Lat: number; Lng: number; SaiSo: number }> {
  return new Promise((xong, hong) => {
    if (!('geolocation' in navigator)) return hong(new Error('Máy này không có định vị.'))
    let tot: GeolocationPosition | null = null
    let ma = 0
    let da = false
    const het = (e?: GeolocationPositionError) => {
      if (da) return
      da = true
      clearTimeout(hen)
      navigator.geolocation.clearWatch(ma)
      if (tot) return xong({ Lat: Math.round(tot.coords.latitude * 1e6) / 1e6, Lng: Math.round(tot.coords.longitude * 1e6) / 1e6, SaiSo: Math.round(tot.coords.accuracy) })
      hong(new Error(e?.code === 1
        ? 'Máy chưa cho app dùng vị trí. Mở cài đặt trình duyệt / điện thoại, bật Vị trí cho app rồi bấm lại.'
        : 'Chưa bắt được định vị. Bật GPS, ra chỗ thoáng rồi bấm lại.'))
    }
    const hen = setTimeout(() => het(), 12_000)
    ma = navigator.geolocation.watchPosition(
      (p) => { if (!tot || p.coords.accuracy < tot.coords.accuracy) tot = p; if (p.coords.accuracy <= 15) het() },
      (e) => { if (e.code === 1) het(e) },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 12_000 },
    )
  })
}

export const ANH_TOI_DA = 200_000 // khớp firestore.rules
/** Thu nhỏ ảnh còn cạnh dài 900px, JPEG; vẽ lại nên mất luôn thông tin máy / vị trí trong tệp gốc. */
export async function nenAnh(tep: File, buoc = [[900, 0.65], [900, 0.45], [640, 0.5], [480, 0.4]], toiDa = ANH_TOI_DA): Promise<string> {
  const url = URL.createObjectURL(tep)
  try {
    const anh = new Image()
    anh.src = url
    await anh.decode().catch(() => { throw new Error('Không đọc được ảnh này. Chọn ảnh JPG / PNG khác.') })
    for (const [canh, cl] of buoc) {
      const tl = Math.min(1, canh / Math.max(anh.naturalWidth, anh.naturalHeight))
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(anh.naturalWidth * tl))
      c.height = Math.max(1, Math.round(anh.naturalHeight * tl))
      const g = c.getContext('2d')!
      g.fillStyle = '#fff'
      g.fillRect(0, 0, c.width, c.height)
      g.drawImage(anh, 0, 0, c.width, c.height)
      const d = c.toDataURL('image/jpeg', cl)
      if (d.length <= toiDa) return d
    }
    throw new Error('Ảnh quá nặng, chụp lại giúp.')
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Ảnh phiếu giấy: giữ nét hơn ảnh nhà để đọc được chữ viết tay và chữ ký. */
export const ANH_PHIEU_TOI_DA = 400_000 // khớp firestore.rules AnhPhieuGiao
export const nenAnhPhieu = (tep: File) => nenAnh(tep, [[1500, 0.6], [1500, 0.45], [1200, 0.45], [1000, 0.35]], ANH_PHIEU_TOI_DA)
