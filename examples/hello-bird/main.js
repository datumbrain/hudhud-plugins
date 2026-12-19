/// <reference path="../../sdk/hudhud.d.ts" />
// Hello bird: copy this folder to plugins/<your-id>/ and make it yours.

let count = hudhud.storage.get('count') || 0

hudhud.setMenu([
  {
    label: 'Say hi',
    onClick: () => {
      count++
      hudhud.storage.set('count', count)
      hudhud.say(['Hi! You have said hi ' + count + (count === 1 ? ' time.' : ' times.')])
    },
  },
])

hudhud.every(hudhud.config.everyMinutes * 60, () => hudhud.say([hudhud.config.line]))
