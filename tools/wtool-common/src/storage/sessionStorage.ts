import { ExtendedStorage } from './storage'

let storage: ExtendedStorage
export const initSessionStorage = function (namespace: string) {
  storage = new ExtendedStorage({ namespace, storage: window.sessionStorage })
}

export { storage as sessionStorage }
