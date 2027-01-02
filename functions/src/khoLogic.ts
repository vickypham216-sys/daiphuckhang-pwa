// Tồn kho, vỏ, nợ vỏ nhà cung cấp — phép tính thuần, để test.
//
// Số TÀI CHÍNH: chỉ máy chủ ghi (firestore.rules cấm app ghi TonKho, NoVoNCC).
//
// Mô hình vỏ (Vicky chốt 20/11/2026: NCC đổi vỏ 1-1; 07/12/2026: VỎ CHUNG —
// NCC nhận lẫn vỏ các hãng, xem vo.ts):
//   TonKho/{sp}.Day        = hàng đầy trong kho
//   TonKho/VO.VoRong       = vỏ rỗng trong kho (MỘT số cho mọi bình)
//   NoVoNCC/{ncc}__VO.SoVo = số vỏ CÔNG TY đang nợ NCC đó (âm = NCC nợ công ty)
//   (Dữ liệu cũ: TonKho/{sp}.VoRong, NoVoNCC/{ncc}__{sp} — máy chủ cộng gộp
//    vào hai chỗ trên mỗi khi đụng tới.)
// Nhập N bình đầy (có vỏ), trả NCC M vỏ rỗng:
//   Day += N;  vỏ kho −= M;  nợ vỏ NCC += N − M

import { soCoVo, VO } from "./vo"

/** Số trong kho mà phiếu nhập đụng tới. */
export interface Kho {
  /** Hàng đầy theo sản phẩm. */
  Day: Record<string, number>
  /** Vỏ rỗng trong kho (chung). */
  Vo: number
  /** Nợ vỏ theo NCC. */
  NoVo: Record<string, number>
}

export interface DongNhap {
  SanPhamId: string
  Ten: string
  DonVi: string
  CoVo: boolean
  SoLuong: number
  DonGia: number | null
  VoTra: number
  /** Hàng mượn NCC, trả lại bình đầy — không tiền, không vỏ (muonLogic.ts). */
  Muon?: true
}

const soNguyenKhongAm = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0

/** Đọc + làm sạch dòng nhập từ app. Trả mảng dòng, hoặc chuỗi lỗi tiếng Việt. */
export function docDongNhap(vao: unknown): DongNhap[] | string {
  if (!Array.isArray(vao) || vao.length === 0) return "Phiếu nhập chưa có sản phẩm nào."
  if (vao.length > 50) return "Phiếu nhập quá 50 dòng."
  const kq: DongNhap[] = []
  const daCo = new Set<string>()
  for (const x of vao as Record<string, unknown>[]) {
    const ten = typeof x?.Ten === "string" ? x.Ten : "?"
    if (typeof x?.SanPhamId !== "string" || !x.SanPhamId) return "Dòng nhập thiếu mã sản phẩm."
    if (daCo.has(x.SanPhamId)) return `${ten} bị lặp hai dòng.`
    daCo.add(x.SanPhamId)
    if (!soNguyenKhongAm(x.SoLuong) || x.SoLuong === 0) return `${ten}: số lượng nhập phải là số nguyên lớn hơn 0.`
    const muon = x.Muon === true
    const VoTra = muon ? 0 : x.VoTra ?? 0
    if (!soNguyenKhongAm(VoTra)) return `${ten}: số vỏ trả NCC không hợp lệ.`
    if (x.CoVo !== true && VoTra > 0) return `${ten} không có vỏ, không trả vỏ được.`
    const DonGia = muon ? null : x.DonGia ?? null
    if (DonGia !== null && (typeof DonGia!=="number"||DonGia<0||!Number.isSafeInteger(DonGia*x.SoLuong))) return `${ten}: giá nhập không hợp lệ.`
    kq.push({
      SanPhamId: x.SanPhamId,
      Ten: ten,
      DonVi: typeof x.DonVi === "string" ? x.DonVi : "",
      CoVo: x.CoVo === true,
      SoLuong: x.SoLuong,
      DonGia,
      VoTra,
      ...(muon ? { Muon: true as const } : {}),
    })
  }
  return kq
}

/**
 * Kho sau khi áp các phiếu: `dau` +1 = nhập, −1 = đảo (sửa / huỷ phiếu).
 * Lỗi khi hàng đầy hoặc vỏ rỗng âm.
 */
export function apNhap(kho: Kho, phieu: { NCCId: string; Dong: DongNhap[]; dau: 1 | -1 }[], choVuot=false): Kho | string {
  const Day = { ...kho.Day }
  const NoVo = { ...kho.NoVo }
  let Vo = kho.Vo
  const ten: Record<string, string> = {}
  for (const p of phieu) {
    for (const d of p.Dong) {
      ten[d.SanPhamId] = d.Ten
      Day[d.SanPhamId] = (Day[d.SanPhamId] ?? 0) + p.dau * d.SoLuong
    }
    const tra = p.Dong.reduce((s, d) => s + d.VoTra, 0)
    Vo -= p.dau * tra
    const mua = p.Dong.filter((d) => !d.Muon) // hàng mượn trả bằng bình đầy, không vào nợ vỏ
    if (mua.some((d) => d.CoVo)) NoVo[p.NCCId] = (NoVo[p.NCCId] ?? 0) + p.dau * (soCoVo(mua) - tra)
  }
  for (const [sp, n] of Object.entries(Day))
    if (n < 0) return `${ten[sp] ?? sp}: kho chỉ còn ${kho.Day[sp] ?? 0} hàng đầy, không giảm ${(kho.Day[sp] ?? 0) - n} được — hàng của phiếu này đã xuất đi. Sửa phiếu xuất/kiểm kho trước.`
  if (Vo < 0 && Vo < kho.Vo && !choVuot) return `Kho chỉ có ${kho.Vo} vỏ rỗng, không đủ ${kho.Vo - Vo} vỏ trả NCC.`
  return { Day, Vo, NoVo }
}

/** Nhập một phiếu. */
export const tinhNhap = (dong: DongNhap[], nccId: string, kho: Kho, xn?: {tra:number;ton:number;vuot:boolean}|null) => {
 const tra=dong.reduce((s,d)=>s+d.VoTra,0)
 const vuot=tra>0&&tra>kho.Vo
 if(xn!==undefined&&(!xn||xn.tra!==tra||xn.ton!==kho.Vo||xn.vuot!==vuot))
   return 'Số vỏ hoặc tồn kho đã thay đổi. Vui lòng kiểm đếm và xác nhận lại.'
 return apNhap(kho,[{NCCId:nccId,Dong:dong,dau:1}],vuot&&xn?.vuot===true)
}

/** Sửa / huỷ phiếu nhập: ĐẢO phiếu cũ rồi áp phiếu mới (moi = null → huỷ). */
export function tinhSuaNhap(
  cu: { NCCId: string; Dong: DongNhap[] },
  moi: { NCCId: string; Dong: DongNhap[] } | null,
  kho: Kho,
): Kho | string {
  return apNhap(kho, [{ ...cu, dau: -1 }, ...(moi ? [{ ...moi, dau: 1 as const }] : [])])
}

export const tongTienNhap = (dong: DongNhap[]) => dong.reduce((s, d) => s + d.SoLuong * (d.DonGia ?? 0), 0)

/** Id tài liệu nợ vỏ của một NCC (vỏ chung). */
export const maNoVo = (nccId: string) => `${nccId}__${VO}`

export function docGiaNhapGoc(raw:unknown,dong:DongNhap[],net:number,tax:number,total:number){
 const invalid='Kiểm tra giá nhập gốc, số lượng và tiền hàng.'
 if(!Array.isArray(raw)||!raw.length||raw.length>500||![net,tax,total].every(n=>Number.isSafeInteger(n)&&n>=0)||net+tax!==total)return invalid
 const qty=new Map<string,number>()
 let sum=0
 const result:{SanPhamId:string;Mua:number;Tang:number;GiaNhap:number}[]=[]
 for(const row of raw){
  const {SanPhamId,Mua,Tang,GiaNhap}=row??{}
  if(typeof SanPhamId!=='string'||![Mua,Tang,GiaNhap].every(n=>Number.isSafeInteger(n)&&n>=0)||Mua+Tang<=0||(Mua===0)!==(GiaNhap===0))return invalid
  qty.set(SanPhamId,(qty.get(SanPhamId)??0)+Mua+Tang)
  sum+=Mua*GiaNhap
  result.push({SanPhamId,Mua,Tang,GiaNhap})
 }
 return sum===net&&qty.size===dong.length&&dong.every(d=>qty.get(d.SanPhamId)===d.SoLuong)?result:invalid
}
