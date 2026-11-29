const dayFormat = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short' })
const timeFormat = new Intl.DateTimeFormat('es-AR', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export const dayLabel = (date: Date) => dayFormat.format(date).replaceAll('.', '')
export const timeLabel = (date: Date) => timeFormat.format(date)
export const versionDate = (savedAt: string) => {
  const date = new Date(savedAt)
  return `${dayLabel(date)} ${timeLabel(date)}`
}
