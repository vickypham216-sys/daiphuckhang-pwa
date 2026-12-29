// Trang /cai-dat: một link gửi cho mọi người, tự chỉ đúng cách cài theo máy (29/12/2026, Vicky).
import { useState, useSyncExternalStore } from 'react'
import { Logo } from './components/BieuTuong'
import { LINK_CAI, boLoiMoi, dangLaApp, layLoiMoi, linkChrome, ngheLoiMoi, nhanMay, type Hdh } from './lib/caiDat'

const NutChiaSe = () => (
  <svg className="cd-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="biểu tượng Chia sẻ"><path d="M12 15V3M8 7l4-4 4 4M7 10H5v11h14V10h-2" /></svg>
)
const NutThem = () => (
  <svg className="cd-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" role="img" aria-label="biểu tượng dấu cộng"><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M12 8v8M8 12h8" /></svg>
)

export default function CaiDat() {
  const [may] = useState(() => nhanMay(navigator.userAgent, navigator.maxTouchPoints))
  const [xem, setXem] = useState<Hdh>(may.hdh)
  const moi = useSyncExternalStore(ngheLoiMoi, layLoiMoi)
  const [tin, setTin] = useState('')
  const [xong, setXong] = useState(false)
  const laApp = dangLaApp()

  async function cai() {
    if (!moi) return
    await moi.prompt()
    const { outcome } = await moi.userChoice
    boLoiMoi() // lời mời chỉ dùng được một lần
    if (outcome === 'accepted') setXong(true)
    else setTin('Chưa cài. Muốn cài lại: tải lại trang này, hoặc làm theo các bước bên dưới.')
  }
  async function chep() {
    try { await navigator.clipboard.writeText(LINK_CAI); setTin('Đã chép link.') } catch { setTin('Máy không cho chép tự động. Nhấn giữ vào link bên dưới để chép.') }
  }
  async function gui() {
    try { await navigator.share({ title: 'App Đại Phúc Khang', text: 'Cài app Đại Phúc Khang. iPhone mở bằng Safari, Android mở bằng Chrome:', url: LINK_CAI }) } catch { /* người dùng thôi */ }
  }
  const coGui = typeof navigator.share === 'function'

  return (
    <main className="dn-nen cd-trang">
      <div className="dn-khung cd-khung">
        <div className="dn-thuong-hieu"><Logo co={34} /><span className="dn-ten">Đại Phúc Khang</span></div>
        <div className="dn-form cd-the">
          <h1 className="dn-tb">{laApp ? 'Gửi link cài app' : 'Cài app vào điện thoại'}</h1>
          {laApp ? <p>Máy này đã cài app rồi. Gửi link dưới đây cho người khác để họ cài.</p>
            : <p>Cài thẳng từ trang này, không cần App Store hay CH Play.</p>}

          {!laApp && may.trongApp && (
            <section className="cd-chan" role="alert">
              <b>Đang mở trong Zalo hoặc app khác nên chưa cài được.</b>
              {may.hdh === 'android'
                ? <><a className="dn-nut cd-nut" href={linkChrome()}>Mở bằng Chrome</a><small>Không mở được thì bấm nút ⋮ ở góc trên, chọn "Mở bằng trình duyệt".</small></>
                : <ol><li>Bấm <b>Chép link</b> ở dưới.</li><li>Mở app <b>Safari</b> (hình la bàn), dán link vào ô địa chỉ rồi mở.</li></ol>}
              {may.hdh === 'ios' && <button type="button" className="dn-nut cd-nut" onClick={chep}>Chép link</button>}
            </section>
          )}

          {!laApp && xong && <p className="tin-tot" role="status">Đã cài. Tìm biểu tượng giọt nước "Đại Phúc Khang" ở màn hình chính để mở.</p>}
          {!laApp && moi && !may.trongApp && !xong && <button type="button" className="dn-nut cd-nut" onClick={cai}>Cài app ngay</button>}

          {!laApp && (
            <>
              <div className="dai-chip cd-chon" role="tablist" aria-label="Loại điện thoại">
                {([['ios', 'iPhone'], ['android', 'Android']] as const).map(([m, t]) => (
                  <button key={m} type="button" role="tab" aria-selected={(xem === 'maytinh' ? 'ios' : xem) === m} className={(xem === 'maytinh' ? 'ios' : xem) === m ? 'chip dang-chon' : 'chip'} onClick={() => setXem(m)}>{t}</button>
                ))}
              </div>
              {xem !== 'android' ? (
                <>
                  <ol className="cd-buoc">
                    <li>Mở link này bằng <b>Safari</b>.{may.hdh === 'ios' && !may.trongApp && !may.safari && ' Bạn đang dùng trình duyệt khác, nên chuyển sang Safari cho chắc.'}</li>
                    <li>Bấm nút <b>Chia sẻ</b> <NutChiaSe /> ở thanh dưới màn hình. Không thấy thì bấm nút <b>…</b> trước, rồi chọn Chia sẻ.</li>
                    <li>Kéo danh sách xuống, chọn <b>Thêm vào MH chính</b> <NutThem />. Không thấy thì kéo xuống cuối hoặc bấm "Xem thêm".</li>
                    <li>Bấm <b>Thêm</b> ở góc trên bên phải.</li>
                    <li>Ra màn hình chính, mở biểu tượng giọt nước và <b>đăng nhập</b>.</li>
                  </ol>
                  <p className="ghi-chu">iPhone không có nút tải như trên App Store: Apple chỉ cho cài từ web theo cách này.</p>
                </>
              ) : (
                <ol className="cd-buoc">
                  <li>Mở link này bằng <b>Chrome</b>.</li>
                  <li>Bấm <b>Cài app ngay</b> ở trên. Không thấy nút thì bấm <b>⋮</b> ở góc trên bên phải, chọn <b>Cài đặt ứng dụng</b> hoặc <b>Thêm vào màn hình chính</b>.</li>
                  <li>Bấm <b>Cài đặt</b>, đợi vài giây.</li>
                  <li>Mở biểu tượng giọt nước ở màn hình chính và <b>đăng nhập</b>.</li>
                </ol>
              )}
            </>
          )}

          <section className="cd-gui">
            <b>Link cài app</b>
            <a href={LINK_CAI} className="cd-link">{LINK_CAI.replace('https://', '')}</a>
            {tin && <p className="tin-tot" role="status">{tin}</p>}
            <div className="hang-nut">
              <button type="button" className="nut-vien" onClick={chep}>Chép link</button>
              {coGui && <button type="button" className="nut-vien" onClick={gui}>Gửi qua Zalo…</button>}
            </div>
            {(laApp || may.hdh === 'maytinh') && <><img className="cd-qr" src="/qr-cai-dat.svg" alt="Mã QR mở trang cài app" width="180" height="180" /><small className="ghi-chu">Hoặc đưa camera điện thoại vào mã này.</small></>}
          </section>
          <a className="dn-quen cd-ve" href="/">{laApp ? '‹ Về app' : 'Dùng ngay trên trình duyệt, không cài'}</a>
        </div>
      </div>
    </main>
  )
}
