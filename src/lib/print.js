const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;')

export function printTable(title, subtitle, headers, rows) {
  const popup = window.open('', '_blank')
  if (!popup) return false
  const head = headers.map((cell) => `<th>${escapeHtml(cell)}</th>`).join('')
  const body = rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')
  popup.document.open()
  popup.document.write(`<!doctype html>
    <html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
    <style>
      body{font-family:Arial,sans-serif;color:#111827;margin:32px}
      h1{font-size:22px;margin:0 0 6px}
      p{color:#4b5563;margin:0 0 20px}
      table{border-collapse:collapse;width:100%}
      th,td{border:1px solid #9ca3af;padding:8px;text-align:left}
      th{background:#f3f4f6}
      @media print{body{margin:12mm}}
    </style></head>
    <body><h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p>
    <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
    </body></html>`)
  popup.document.close()
  popup.addEventListener('afterprint', () => popup.close(), { once: true })
  setTimeout(() => popup.print(), 250)
  return true
}
