export const formatTime = (totalSeconds) => {
  const seconds = Number(totalSeconds)
  if (isNaN(seconds) || seconds < 0) return '00:00:00'

  const hrs = String(Math.floor(seconds / 3600)).padStart(2, '0')
  const mins = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')
  const secs = String(seconds % 60).padStart(2, '0')
  return `${hrs}:${mins}:${secs}`
}
