import { gsap } from 'gsap'
import { countUp, brl } from './format'

interface Product {
  id: string
  name: string
  price: number
  stock: number
  max: number
}

const products: Product[] = [
  { id: 'camiseta', name: 'Camiseta básica', price: 49.9, stock: 24, max: 24 },
  { id: 'bone', name: 'Boné bordado', price: 39.9, stock: 12, max: 15 },
  { id: 'caneca', name: 'Caneca personalizada', price: 34.9, stock: 6, max: 18 },
  { id: 'ecobag', name: 'Ecobag', price: 29.9, stock: 9, max: 12 },
]

const LOW = 5
const days = ['Sáb', 'Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Hoje']
const week = [612, 380, 455, 520, 488, 590, 0]

export function initDemo(motionOk: boolean) {
  const form = document.getElementById('demo-form') as HTMLFormElement
  const select = document.getElementById('demo-product') as HTMLSelectElement
  const qtyOut = document.getElementById('demo-qty')!
  const msg = document.getElementById('demo-msg')!
  const chart = document.getElementById('demo-chart')!
  const stockList = document.getElementById('demo-stock')!
  const roll = document.getElementById('receipt-roll')!
  const kTotal = document.getElementById('kpi-total')!
  const kCount = document.getElementById('kpi-count')!
  const kAvg = document.getElementById('kpi-avg')!

  let qty = 1
  let total = 0
  let count = 0
  let receiptNo = 101

  select.innerHTML = products.map((p) => `<option value="${p.id}">${p.name} · ${brl(p.price)}</option>`).join('')

  chart.innerHTML = days
    .map((d, i) => `<div class="bar${i === days.length - 1 ? ' is-today' : ''}"><i></i><span>${d}</span></div>`)
    .join('')
  const bars = [...chart.querySelectorAll<HTMLElement>('.bar i')]

  const renderChart = () => {
    const max = Math.max(...week, 1) * 1.1
    bars.forEach((b, i) => b.style.setProperty('--h', String(Math.max(0.04, week[i] / max))))
    chart.setAttribute(
      'aria-label',
      `Vendas dos últimos 7 dias. ${days.map((d, i) => `${d}: ${brl(week[i])}`).join(', ')}.`,
    )
  }

  const renderStock = (flashId?: string) => {
    stockList.innerHTML = products
      .map(
        (p) => `<li data-id="${p.id}"${p.id === flashId ? ' class="is-flash"' : ''}>
          <span>${p.name}${p.stock <= LOW ? '<span class="stock-tag">Repor</span>' : ''}</span>
          <b class="mono">${p.stock} un.</b>
          <span class="meter" aria-hidden="true"><i style="--w:${p.stock / p.max}"></i></span>
        </li>`,
      )
      .join('')
  }

  const setQty = (n: number) => {
    qty = Math.max(1, Math.min(99, n))
    qtyOut.textContent = String(qty)
  }

  form.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) =>
    b.addEventListener('click', () => setQty(qty + Number(b.dataset.step))),
  )

  const printReceipt = (p: Product, q: number, pay: string, value: number) => {
    roll.querySelector('.receipt-empty')?.remove()
    const r = document.createElement('div')
    r.className = 'receipt'
    r.innerHTML = `
      <p class="receipt-head">RECIBO Nº ${String(receiptNo++).padStart(4, '0')}</p>
      <p class="receipt-line"><span>${p.name} ×${q}</span><span>${value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span></p>
      <p class="receipt-line"><span>${pay}</span><span>pago ✓</span></p>
      <p class="receipt-total"><span>TOTAL</span><span>${brl(value)}</span></p>
      <p class="receipt-foot">${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · Obrigado!</p>`
    roll.replaceChildren(r)
    if (motionOk) {
      // Impressora térmica: o papel sai em "degraus".
      gsap.fromTo(r, { yPercent: -100 }, { yPercent: 0, duration: 1.2, ease: 'steps(14)' })
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault()
    const p = products.find((x) => x.id === select.value)!
    const pay = (form.querySelector<HTMLInputElement>('input[name="pay"]:checked')?.value) ?? 'Pix'

    if (p.stock < qty) {
      msg.classList.add('is-error')
      msg.textContent = p.stock === 0 ? `${p.name} acabou. Escolha outro produto.` : `Só restam ${p.stock} unidades de ${p.name}.`
      return
    }

    const value = Math.round(p.price * qty * 100) / 100
    const prevTotal = total
    const prevAvg = count ? total / count : 0
    p.stock -= qty
    total += value
    count += 1
    week[week.length - 1] = total

    const d = motionOk ? 1 : 0
    countUp(kTotal, prevTotal, total, 'brl', d)
    countUp(kCount, count - 1, count, 'int', d)
    countUp(kAvg, prevAvg, total / count, 'brl', d)
    renderChart()
    renderStock(p.id)
    printReceipt(p, qty, pay, value)

    msg.classList.remove('is-error')
    msg.textContent = `Venda registrada: ${brl(value)}. Estoque de ${p.name}: ${p.stock}.`
    setQty(1)
  })

  renderChart()
  renderStock()
}
