export function formatPesos(amount: number): string {
  const abs = Math.abs(amount)
  const sign = amount < 0 ? '-' : ''
  const unit = abs === 1 ? 'peso' : 'pesos'
  return `${sign}$${abs} ${unit}`
}

export function formatPesosShort(amount: number): string {
  const abs = Math.abs(amount)
  const sign = amount < 0 ? '-' : ''
  return `${sign}$${abs}`
}
