/**
 * storage 封装 全局数据key
 * @type {string}
 */

import { mergeWith } from 'es-toolkit/compat'

interface StorageOptions {
  publicNS?: boolean // 是否保存在公共缓存内
  expire?: number // 缓存时间(ms)
  assign?: boolean // 追加数据 || 替换数据
}

interface StorageData {
  t?: number // 缓存生成时间
  exp?: number // 缓存失效时间；0代表用不失效；
  data: {
    [key: string]: Record<string, any>[] // 缓存具体数据
  }
}

interface StoreAPI {
  get: (key: string) => any
  set: (key: string, val: any) => any
  remove: (key: string) => void
}

interface MidContext {
  key: string
  data: any // 现在store中的值
  value?: any // set时的新值
  store: StoreAPI
}

/**
 * 获取所有值
 * @returns {any}
 */

class BaseStoreAPI {
  namespace = ''
  storage: Storage
  constructor({ namespace, storage }: { namespace: string; storage: Storage }) {
    this.namespace = namespace
    this.storage = storage
  }

  getStorage(key: string) {
    const res = this.storage.getItem(key)
    if (!res?.startsWith('{')) {
      return res
    }
    return JSON.parse(res)
  }

  setStorage(key: string, value: any) {
    this.storage.setItem(key, JSON.stringify(value))
  }
}

// 独立store
class ExclusiveStoreAPI extends BaseStoreAPI {
  get(key) {
    return this.getStorage(`${this.namespace}__${key}`)
  }
  set(key, res) {
    this.setStorage(`${this.namespace}__${key}`, res)
  }
  remove(key) {
    this.storage.removeItem(`${this.namespace}__${key}`)
  }
  isExclusive(key) {
    return !!this.get(key)
  }
}

// 排它store
class GroupStoreAPI extends BaseStoreAPI {
  get(key) {
    const res = this.getStorage(this.namespace)
    if (!res) {
      return null
    }

    return res[key]
  }
  set(key, val) {
    const res = this.getStorage(this.namespace) || {}
    res[key] = val
    this.setStorage(this.namespace, res)
  }
  remove(key) {
    const res = this.getStorage(this.namespace)
    if (!res) {
      return
    }
    Reflect.deleteProperty(res, key)
    this.setStorage(this.namespace, res)
  }
}

const MidAssign = {
  onGet() {},
  onSet(ctx: MidContext, options: StorageOptions = {}) {
    // 一般数组不需要合并，只有对象才涉及到assign
    const merge = (v1: any, v2: any) => mergeWith(v1, v2, (v1, v2) => (Array.isArray(v2) ? v2 : undefined))

    const { assign } = options
    if (!assign) {
      return
    }

    ctx.value = merge(ctx.data || {}, ctx.value)
  },
}
const MidExpire = {
  onGet(ctx: MidContext) {
    const { key, data, store } = ctx

    // 是否存在缓存数据，不存在为老数据兼容
    const { exp, t } = data
    if (!exp || !t) {
      return
    }

    // 未过期
    if (exp && t && Date.now() - t < exp) {
      ctx.data = data.data
      return
    }

    // 已过期删除
    ctx.data = null
    store.remove(key)
  },
  onSet(ctx: MidContext, options: StorageOptions = {}) {
    const { expire } = options
    if (!expire) {
      return
    }

    // 修改要set的value
    ctx.value = {
      t: Date.now(),
      exp: expire,
      data: ctx.value,
    }
  },
}
const middlewares = [MidAssign, MidExpire]

export class ExtendedStorage extends BaseStoreAPI {
  excStore!: ExclusiveStoreAPI
  grpStore!: GroupStoreAPI

  constructor({ namespace, storage }: { namespace: string; storage: Storage }) {
    super({ namespace, storage })
    this.excStore = new ExclusiveStoreAPI({ namespace, storage })
    this.grpStore = new GroupStoreAPI({ namespace, storage })
  }

  /**
   * 存值
   * @param key 存储的对象名
   * @param value 值
   * @param moduleName 如果传这个值就是存到那个模块
   */
  setItem(key: string, value: any, options?: StorageOptions) {
    const { publicNS = true, expire = 0, assign = false } = options || {}
    options = { publicNS, expire, assign }
    const store: StoreAPI = publicNS ? this.grpStore : this.excStore
    const currValue = store.get(key)

    const ctx: MidContext = { key, data: currValue, value, store }
    middlewares.forEach(item => item.onSet?.(ctx, options))
    store.set(key, ctx.value)
    return
  }

  getItem(key: string) {
    const store = this.excStore.isExclusive(key) ? this.excStore : this.grpStore
    const res = store.get(key)
    if (!res) {
      return null
    }

    const ctx: MidContext = { key, data: res, store }
    middlewares.forEach(mid => mid.onGet(ctx))

    return ctx.data
  }

  removeItem(key: string) {
    const store = this.excStore.isExclusive(key) ? this.excStore : this.grpStore
    return store.remove(key)
  }
}
