// Types for the hudhud object Hudhud gives every plugin. Reference it from
// your main.js for editor help:
//
//   /// <reference path="../../sdk/hudhud.d.ts" />
//
// Keep in step with the app's internal/plugin/runtime.go.

declare namespace hudhud {
  /** The user's values for the settings your manifest declares. Frozen. */
  const config: Readonly<Record<string, number | boolean | string>>

  /** This plugin's id and version, from its manifest. */
  const plugin: { readonly id: string; readonly version: string }

  /**
   * Show a speech bubble. Several lines play one after another (up to 4,
   * 120 characters each). `sound` plays the alert sound. Lines several
   * plugins say at the same moment share one bubble.
   */
  function say(lines: string | string[], options?: { sound?: boolean }): void

  /** Run `fn` once after `seconds`. Returns an id for cancel. */
  function after(seconds: number, fn: () => void): number

  /**
   * Run `fn` every `seconds` (at least 1). Returns an id for cancel.
   * Timers pause while the Mac sleeps; Date.now() does not.
   */
  function every(seconds: number, fn: () => void): number

  /** Stop a timer from after or every. */
  function cancel(id: number): void

  interface MenuItem {
    /** Up to 40 characters. */
    label: string
    /** What picking it does. Leave it out for an info row ("Asr  3:25 PM"). */
    onClick?: () => void
    /** Shown in a column after the label, e.g. a time. */
    detail?: string
    /** Bold, and marked "<- next". */
    active?: boolean
  }

  /**
   * Replace this plugin's items in the menu bar and the bird's right-click
   * menu (up to 8). Call again whenever an item should change; a call that
   * changes nothing costs nothing.
   */
  function setMenu(items: MenuItem[]): void

  interface Status {
    /** Small heading, e.g. "Next namaz". */
    title?: string
    /** The big line, e.g. "Asr at 3:25 PM". */
    text?: string
    /** A short green line under it, e.g. "in 1h 12m". */
    note?: string
    /** Up to 8 tiles. */
    rows?: { label: string; value?: string; active?: boolean; muted?: boolean }[]
  }

  /** This plugin's card on the Settings home page; null removes it. */
  function setStatus(status: Status | null): void

  /**
   * React to the bird. "click": it was clicked, or Ask was picked.
   * "greet": it has just appeared. When any plugin listens, the bird says
   * what the plugins say instead of its own hello.
   */
  function on(event: 'click' | 'greet', fn: () => void): void

  /** Open Settings at a page. */
  function openSettings(page: 'location' | 'plugins'): void

  interface Place {
    readonly lat: number
    readonly lng: number
    readonly label: string
    readonly source: 'auto' | 'pin'
  }

  /**
   * Needs "permissions": ["location"]. The user's saved place, or null when
   * none is set. The plugin restarts when it changes. Undefined without the
   * permission.
   */
  const location: Place | null | undefined

  /** A point for hudhud.sun; elevation in metres only affects rise and set. */
  interface Point { lat: number; lng: number; elevation?: number }

  /**
   * When the sun is where, on the calendar day of `date` (a Date or ms, read
   * on the Mac's clock) at a point. Worked out on the Mac, no network.
   */
  const sun: {
    noon(date: Date | number, at: Point): Date
    rise(date: Date | number, at: Point): Date
    set(date: Date | number, at: Point): Date
    /** When the sun's centre is at `degrees` (negative below the horizon). */
    altitude(date: Date | number, at: Point, degrees: number, when: 'morning' | 'evening'): Date
    /** When a shadow is `factor` times its object's height plus its noon shadow. */
    shadow(date: Date | number, at: Point, factor: number): Date
  }

  /** Small JSON storage that survives restarts (64 KB per plugin). */
  const storage: {
    get(key: string): unknown
    /** `undefined` deletes the key. */
    set(key: string, value: unknown): void
  }

  /** Write to the app log. */
  function log(...args: unknown[]): void
}
