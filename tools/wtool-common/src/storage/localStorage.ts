import { ExtendedStorage } from './storage'

export class LocalStorage extends ExtendedStorage {
  constructor({ namespace }: { namespace: string }) {
    super({ namespace, storage: window.localStorage })
  }
}
