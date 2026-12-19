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
   * 120 characters each). `sound` plays the alert sound.
   */
  function say(lines: string | string[], options?: { sound?: boolean }): void

  /** Run `fn` once after `seconds`. Returns an id for cancel. */
  function after(seconds: number, fn: () => void): number

  /** Run `fn` every `seconds` (at least 1). Returns an id for cancel. */
  function every(seconds: number, fn: () => void): number

  /** Stop a timer from after or every. */
  function cancel(id: number): void

  /**
   * Replace this plugin's items in the bird's right-click menu and the
   * menu bar (up to 5, labels up to 40 characters). Call again whenever
   * a label should change.
   */
  function setMenu(items: { label: string; onClick: () => void }[]): void

  /** Small JSON storage that survives restarts (64 KB per plugin). */
  const storage: {
    get(key: string): unknown
    /** `undefined` deletes the key. */
    set(key: string, value: unknown): void
  }

  /** Write to the app log. */
  function log(...args: unknown[]): void
}
