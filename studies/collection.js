// Keep the native scroll area (including touch, focus and history restoration).
// The buttons page through the same cards, aligned to the first clipped row.
function addPager(list, items, noun, {horizontal = false, header} = {}) {
  if (!items.length) return
  const pager = document.createElement('div')
  pager.className = 'collection-pager'
  pager.hidden = true
  pager.innerHTML = '<span class="range" aria-live="polite" aria-atomic="true"></span>'
  const range = pager.firstChild
  function arrow(direction, label) {
    const button = document.createElement('button')
    button.type = 'button'
    button.title = label + ' ' + noun
    button.setAttribute('aria-label', button.title)
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>'
    button.onclick = () => {
      if (button.getAttribute('aria-disabled') !== 'true') move(direction)
    }
    pager.append(button)
    return button
  }
  const prev = arrow(-1, 'Show earlier')
  const next = arrow(1, 'Show more')
  if (header) header.append(pager)
  else list.after(pager)
  if (horizontal) pager.classList.add('horizontal')

  const start = horizontal ? 'left' : 'top'
  const end = horizontal ? 'right' : 'bottom'
  // The film collection scrolls under its sticky header. Its feature spans
  // two rows, so there isn't a linear range of visible films.
  const sticky = !!header && !horizontal
  const inset = horizontal ? 26 : 4
  function bounds() {
    const box = list.getBoundingClientRect()
    const from = sticky ? header.getBoundingClientRect().bottom : box[start]
    const to = box[start] + (horizontal ? list.clientWidth : list.clientHeight)
    return {from, to}
  }
  function move(direction) {
    const {from, to} = bounds()
    const forward = direction > 0
    // Keep some context when a single tall card spans the viewport.
    let step = (to - from) * .9
    if (!sticky) {
      const cards = items.map(item => item.getBoundingClientRect())
      const target = forward ? cards.find(r => r[end] > to + 1) : cards.findLast(r => r[start] < from - 1)
      if (target) {
        const distance = (forward ? target[start] - from : to - target[end]) - inset
        if (distance > 1) step = distance
      }
    }
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    list.scrollBy({[start]: direction * step, behavior})
  }
  function update() {
    if (pager.hidden) return
    const pos = horizontal ? list.scrollLeft : list.scrollTop
    const max = horizontal ? list.scrollWidth - list.clientWidth : list.scrollHeight - list.clientHeight
    // Retain keyboard focus when a press reaches the end of a collection.
    prev.setAttribute('aria-disabled', pos <= 1)
    next.setAttribute('aria-disabled', pos >= max - 1)
    if (sticky) return
    const {from, to} = bounds()
    const visible = items.filter(item => {
      const rect = item.getBoundingClientRect()
      return rect[start] >= from - 1 && rect[end] <= to + 1
    })
    let text = String(items.length) + (horizontal ? '' : ' ' + noun)
    if (visible.length) {
      const first = items.indexOf(visible[0]) + 1
      const last = first + visible.length - 1
      text = (first === last ? first : first + '–' + last) + ' of ' + text
    }
    if (range.textContent !== text) range.textContent = text
    list.classList.toggle('more-before', pos > 1)
    list.classList.toggle('more-after', pos < max - 1)
  }
  function measure() {
    if (!list.clientWidth) return
    // A dialog footer takes space from the list. Test against its original
    // height so rotating or resizing can remove the footer again.
    let space = list.clientHeight
    if (!header) space = list.parentElement.clientHeight - list.offsetTop - parseFloat(getComputedStyle(list).marginBottom)
    if (sticky) space += parseFloat(getComputedStyle(list).paddingBottom)
    const fits = horizontal ? list.scrollWidth <= list.clientWidth + 1 : list.scrollHeight <= space + 1
    if (horizontal && pager.hidden && !fits && !list.scrollLeft) {
      const current = list.querySelector('[aria-current]')?.getBoundingClientRect()
      const {from, to} = bounds()
      if (current && current.right > to) list.scrollLeft = current.left - from - inset
    }
    if (sticky) range.textContent = items.length + ' ' + noun
    pager.hidden = fits
    if (pager.hidden) list.classList.remove('more-before', 'more-after')
    else update()
  }
  const resize = new ResizeObserver(() => requestAnimationFrame(measure))
  resize.observe(list)
  for (const item of items) resize.observe(item)
  list.addEventListener('scroll', update, {passive:true})
  measure()
}

for (const list of document.querySelectorAll('dialog .links')) {
  addPager(list, [...list.children], list.closest('#scenes') ? 'scenes' : 'projects')
}
const studies = document.querySelector('#list')
if (studies) {
  addPager(studies, [...studies.children], 'studies', {horizontal:true, header:studies.previousElementSibling})
}
const films = document.querySelector('.collection')
if (films) {
  addPager(films, [...films.querySelectorAll('.films a')], 'films', {header:films.querySelector('header')})
}
