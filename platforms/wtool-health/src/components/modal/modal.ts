import {
  createApp,
  defineComponent,
  getCurrentInstance,
  h,
  shallowRef,
  type AllowedComponentProps,
  type App,
  type AppContext,
  type Component,
  type ComponentCustomProps,
  type ComponentInternalInstance,
  type ComponentPublicInstance,
  type FunctionalComponent,
  type VNodeProps,
} from 'vue'
import ModalDialog from './ModalDialog.vue'

type Dialog = InstanceType<typeof ModalDialog>
type DialogOptions = Omit<
  Dialog['$props'],
  | keyof (VNodeProps & AllowedComponentProps & ComponentCustomProps)
  | 'onDismissed'
  | 'compName'
  | 'innerProps'
  | 'destroy'
>
type ContentComponent = Exclude<Component, FunctionalComponent>
type ModalContent = ContentComponent & { kxDialogConfig?: DialogOptions }
type ContentLoader = () => Promise<ModalContent | { default: ModalContent }>
type ContentSource = ModalContent | ContentLoader
type LoadedContent<T> = T extends () => Promise<infer Loaded>
  ? Loaded extends { default: infer Content }
    ? Content
    : Loaded
  : T
type ContentProps<T> = LoadedContent<T> extends new (...args: never[]) => { $props: infer Props }
  ? Props
  : Record<string, unknown>
type ModalContext = ComponentInternalInstance | ComponentPublicInstance

export type ModalInstance = Pick<Dialog, 'close' | 'update' | 'toggleLoading'>

export interface ModalConfig<T extends ContentSource = ContentSource> extends DialogOptions {
  content?: T
  dynamicContent?: T
  props?: ContentProps<NoInfer<T>>
  context?: ModalContext
  singleton?: string
  popType?: 'dialog'
}

type ModalFunction = <T extends ContentSource>(config: ModalConfig<T>) => Promise<ModalInstance>

const singletons = new Map<string, Promise<ModalInstance>>()
let app: App | undefined

function setProvider(provider: { app: App }) {
  app = provider.app
}

function getAppContext(context: ModalContext | null) {
  if (!context) return app?._context

  const owner = '$' in context ? context.$ : context
  // A detached Vue root inherits injections from its app context.
  const { provides } = owner as ComponentInternalInstance & Pick<AppContext, 'provides'>
  return { ...owner.appContext, provides }
}

async function resolveContent(source?: ContentSource) {
  if (typeof source !== 'function') return source

  const loaded = await (source as ContentLoader)()
  return 'default' in loaded ? loaded.default : loaded
}

async function openDialog<T extends ContentSource>(
  config: ModalConfig<T>,
  appContext: AppContext | undefined,
  release: () => void
): Promise<ModalInstance> {
  if (!appContext) throw new Error('Register the Vue app with modal.setProvider({ app }) before calling modal().')

  const { content, dynamicContent, props, context, singleton, popType, ...options } = config
  const component = await resolveContent(content ?? dynamicContent)
  const dialogOptions = { ...options, ...component?.kxDialogConfig }
  const onClose = options.onClose ?? dialogOptions.onClose
  const container = document.createElement('div')
  const instance = shallowRef<ModalInstance | null>(null)
  let mounted = false

  const DialogHost = defineComponent({
    name: 'DialogHost',
    setup: () => () =>
      // Keep a Vue-rendered root for Devtools when Ionic moves the overlay into ion-app.
      h('div', [
        h(ModalDialog, {
          ...dialogOptions,
          ref: instance,
          compName: component,
          innerProps: props as Record<string, unknown> | undefined,
          onClose() {
            release()
            return onClose?.()
          },
          destroy,
        }),
      ]),
  })
  const dialogApp = createApp(DialogHost)
  const { config: appConfig, mixins, components, directives, provides } = appContext
  Object.assign(dialogApp._context, {
    config: appConfig,
    mixins,
    components,
    directives,
    provides: Object.create(provides),
  })

  try {
    document.body.appendChild(container)
    dialogApp.mount(container)
    mounted = true
    if (!instance.value) throw new Error('Unable to mount ModalDialog.')
    return instance.value
  } catch (error) {
    destroy()
    throw error
  }

  function destroy() {
    try {
      if (mounted) {
        mounted = false
        dialogApp.unmount()
      }
    } finally {
      container.remove()
    }
  }
}

const modal = Object.assign(
  function <T extends ContentSource>(config: ModalConfig<T>) {
    const { singleton } = config
    const existing = singleton ? singletons.get(singleton) : undefined
    if (existing) return existing

    const pending = openDialog(config, getAppContext(config.context ?? getCurrentInstance()), release).catch(error => {
      release()
      throw error
    })
    if (singleton) singletons.set(singleton, pending)
    return pending

    function release() {
      if (singleton && singletons.get(singleton) === pending) singletons.delete(singleton)
    }
  },
  { setProvider }
)

export function useModal() {
  const context = getCurrentInstance()
  const contextualModal: ModalFunction = config => modal({ ...config, context: config.context ?? context ?? undefined })
  return { modal: contextualModal }
}

export default modal
