/// <reference path="../../sdk/hudhud.d.ts" />

// Reminds the user to drink water every `minutes` minutes.
// The next reminder time is kept in storage so a restart doesn't reset the clock.

const LINES = [
  'Water break! One glass, please.',
  'Time for some water.',
  'Sip sip. Drink some water.',
  'Hydration check: grab a glass.'
]

const intervalMs = () => Math.max(1, Number(hudhud.config.minutes) || 60) * 60 * 1000

let paused = hudhud.storage.get('paused') === true
let nextAt = Number(hudhud.storage.get('nextAt')) || 0
let glasses = todayCount()

function todayKey() {
  return new Date().toDateString()
}

function todayCount() {
  const saved = hudhud.storage.get('glasses')
  return saved && saved.day === todayKey() ? saved.count : 0
}

function schedule() {
  nextAt = Date.now() + intervalMs()
  hudhud.storage.set('nextAt', nextAt)
}

function remind() {
  const line = LINES[Math.floor(Math.random() * LINES.length)]
  hudhud.say(line, { sound: hudhud.config.sound === true })
  schedule()
  refresh()
}

function drank() {
  glasses = todayCount() + 1
  hudhud.storage.set('glasses', { day: todayKey(), count: glasses })
  hudhud.say('Nice. ' + glasses + (glasses === 1 ? ' glass' : ' glasses') + ' today.')
  schedule()
  refresh()
}

function togglePause() {
  paused = !paused
  hudhud.storage.set('paused', paused)
  if (!paused) schedule()
  refresh()
}

function minutesLeft() {
  return Math.max(0, Math.ceil((nextAt - Date.now()) / 60000))
}

function refresh() {
  glasses = todayCount()
  const next = paused ? 'Paused' : 'in ' + minutesLeft() + ' min'
  hudhud.setMenu([
    { label: 'Next water break', detail: next },
    { label: 'I drank a glass', onClick: drank },
    { label: paused ? 'Resume reminders' : 'Pause reminders', onClick: togglePause }
  ])
  hudhud.setStatus({
    title: 'Water break',
    text: paused ? 'Reminders are paused.' : 'Reminding you every ' + hudhud.config.minutes + ' minutes.',
    rows: [
      { label: 'Next', value: next, active: !paused, muted: paused },
      { label: 'Glasses today', value: String(glasses) }
    ]
  })
}

function tick() {
  if (!paused && Date.now() >= nextAt) remind()
  else refresh()
}

// Start: keep a saved time only if it is still within one interval from now
// (the interval may have changed in Settings).
if (!nextAt || nextAt - Date.now() > intervalMs()) schedule()

hudhud.on('click', () => {
  hudhud.say(paused
    ? 'Water reminders are paused.'
    : 'Next water break in ' + minutesLeft() + ' min.')
})

hudhud.every(30, tick)
refresh()
