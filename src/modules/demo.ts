/**
 * Demo: registrar uma venda. Atualiza KPIs (contagem animada), a barra "Hoje" do gráfico da semana,
 * o estoque e imprime um recibo. Dados de exemplo e textos em src/content/copy.ts.
 */
import { copy, fill } from '../content/copy'
import { brl, countUp } from './format'

const D = copy.demo
const LOW = 5
const RECEIPT_MS = 4500

export function initDemo() {
  const products = D.products.map((p) => ({ ...p, max: p.stock }))
  const form = document.getElementById('demo-form') as HTMLFormElement
  const select = document.getElementById('demo-product') as HTMLSelectElement
  const qtyOut = document.getElementById('demo-qty')!
  const msg = document.getElementById('demo-msg')!
  const stockList = document.getElementById('demo-stock')!
  const chart = document.getElementById('demo-chart')!
  const tbody = document.querySelector('#demo-table tbody')!
  const roll = document.getElementById('receipt-roll')!
  const kpi = { total: document.getElementById('kpi-total')!, count: document.getElementById('kpi-count')!, avg: document.getElementById('kpi-avg')! }
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  let qty = 1
  const today: { total: number; count: number } = { ...D.todayStart }
  const avg = () => (today.count ? today.total / today.count : 0)

  select.innerHTML = products.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')

  /* ---------- Gráfico da semana ---------- */
  chart.innerHTML = D.days
    .map((d, i) => `<span class="bar${i === D.days.length - 1 ? ' is-today' : ''}"><i></i><span class="mono">${d}</span></span>`)
    .join('')
  const bars = [...chart.querySelectorAll<HTMLElement>('.bar')]
  const renderChart = () => {
    const values = [...D.week, today.total]
    const max = Math.max(...values) * 1.15
    bars.forEach((b, i) => {
      b.style.setProperty('--h', String(values[i] / max))
      b.dataset.tip = fill(D.tip, { dia: D.days[i], valor: brl(values[i]) })
    })
    chart.setAttribute(
      'aria-label',
      fill(D.chartAria, { dias: D.week.map((v, i) => `${D.days[i]} ${brl(v)}`).join(', '), hoje: brl(today.total) }),
    )
    tbody.innerHTML = values.map((v, i) => `<tr><th scope="row">${D.days[i]}</th><td>${brl(v)}</td></tr>`).join('')
  }

  /* ---------- KPIs ---------- */
  const setKpis = (from?: { total: number; count: number; avg: number }) => {
    const dur = from && !reduced() ? 0.6 : 0
    countUp(kpi.total, from?.total ?? today.total, today.total, 'brl', dur)
    countUp(kpi.count, from?.count ?? today.count, today.count, 'int', dur)
    countUp(kpi.avg, from?.avg ?? avg(), avg(), 'brl', dur)
  }

  /* ---------- Estoque ---------- */
  const renderStock = (flashId?: string) => {
    stockList.innerHTML = products
      .map(
        (p) => `<li data-id="${p.id}"${p.id === flashId ? ' class="is-flash"' : ''}>
          <span>${p.name}${p.stock <= LOW ? `<span class="stock-tag">${D.lowTag}</span>` : ''}</span>
          <b class="mono">${fill(D.unit, { n: p.stock })}</b>
          <span class="meter" aria-hidden="true"><i style="--w:${p.stock / p.max}"></i></span>
        </li>`,
      )
      .join('')
  }

  /* ---------- Recibo: cai do slot, sai depois de alguns segundos ---------- */
  const printReceipt = (p: (typeof products)[number], n: number) => {
    roll.querySelector('.receipt')?.remove()
    const time = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    const el = document.createElement('div')
    el.className = 'receipt'
    el.setAttribute('role', 'group')
    el.setAttribute('aria-label', D.receiptAria)
    el.innerHTML = `<p class="receipt-head">${D.receiptHead}</p>
      <p class="receipt-line"><span>${n}x ${p.name}</span><span>${brl(p.price * n)}</span></p>
      <p class="receipt-total"><span>${D.receiptTotal}</span><span>${brl(p.price * n)}</span></p>
      <p class="receipt-foot">${D.receiptFoot} · ${time}</p>`
    roll.append(el)
    if (!reduced()) {
      el.animate([{ transform: 'translateY(-100%)' }, { transform: 'translateY(0)' }], { duration: 700, easing: 'cubic-bezier(0.22,1,0.36,1)' })
    }
    window.setTimeout(() => {
      if (reduced()) return el.remove()
      el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(16px)' }], { duration: 400, fill: 'forwards' }).onfinish = () => el.remove()
    }, RECEIPT_MS)
  }

  const setQty = (n: number) => {
    qty = Math.max(1, Math.min(99, n))
    qtyOut.textContent = String(qty)
  }
  form.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) => b.addEventListener('click', () => setQty(qty + Number(b.dataset.step))))

  form.addEventListener('submit', (e) => {
    e.preventDefault()
    const p = products.find((x) => x.id === select.value)!
    if (p.stock < qty) {
      msg.classList.add('is-error')
      msg.textContent = fill(D.low, { n: p.stock, produto: p.name })
      return
    }
    const before = { total: today.total, count: today.count, avg: avg() }
    p.stock -= qty
    today.total = Math.round((today.total + p.price * qty) * 100) / 100
    today.count += 1
    renderChart()
    setKpis(before)
    renderStock(p.id)
    printReceipt(p, qty)
    msg.classList.remove('is-error')
    msg.textContent = fill(D.success, { produto: p.name, n: p.stock }) + (p.stock > 0 && p.stock <= LOW ? ` ${fill(D.low, { n: p.stock, produto: p.name })}` : '')
    setQty(1)
  })

  renderChart()
  setKpis()
  renderStock()
}
