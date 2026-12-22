/** Cuộn tới phần tử, chừa đúng chiều cao thanh đầu trang (thủ kho có thanh 2 dòng, tài xế 1 dòng). */
export function cuonToi(el: HTMLElement | null) {
  if (!el) return
  const dau = document.querySelector<HTMLElement>('.app-header')?.offsetHeight ?? 0
  el.style.scrollMarginTop = `${dau + 10}px`
  el.scrollIntoView({ block: 'start' })
}
