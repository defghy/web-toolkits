<script setup lang="ts">
import { IonButton, IonIcon, IonModal, IonSpinner } from '@ionic/vue'
import { closeOutline } from 'ionicons/icons'
import { computed, onMounted, onUnmounted, shallowRef, useTemplateRef, watch, type Component } from 'vue'
import { useRoute } from 'vue-router'

interface DialogOptions {
  title?: string
  width?: string
  height?: string | number
  top?: string
  customClass?: string
  zIndex?: number
  maskClosable?: boolean
  showClose?: boolean
  showFooter?: boolean
  showCancelButton?: boolean
  showConfirmButton?: boolean
  cancelText?: string
  confirmText?: string
  confirmType?: string
  cancelButtonLoading?: boolean
  confirmButtonLoading?: boolean
  confirmButtonDisabled?: boolean
}

interface Props extends DialogOptions {
  compName?: Component | string
  innerProps?: Record<string, unknown>
  closeOnRouterChange?: boolean
  onCancel?: () => void
  destroy?: () => void
}

interface CloseOptions {
  immediately?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  maskClosable: true,
  showClose: true,
  showFooter: true,
  showCancelButton: true,
  showConfirmButton: true,
  confirmType: 'primary',
  closeOnRouterChange: true,
})
const emit = defineEmits<{
  confirm: []
  close: []
  closed: []
  dismissed: []
}>()

defineSlots<{
  default(props: { close: () => void }): unknown
  footer(props: { close: () => void }): unknown
}>()

const route = useRoute()
const modal = useTemplateRef<InstanceType<typeof IonModal>>('modal')
const element = computed<HTMLIonModalElement | undefined>(() => modal.value?.$el)
const overrides = shallowRef<DialogOptions>({})
const options = computed(() => ({ ...props, ...overrides.value }))
const ariaLabel = computed(() => options.value.title || '对话框')
const modalStyle = computed(() => {
  const { width, height, top, zIndex } = options.value

  return {
    '--modal-dialog-width': width,
    '--modal-dialog-height': typeof height === 'number' ? `${height}px` : height,
    '--modal-dialog-top': top,
    '--modal-dialog-z-index': zIndex,
  }
})

let destroyTimer: ReturnType<typeof setTimeout> | undefined

onMounted(() => element.value?.present())
onUnmounted(() => clearTimeout(destroyTimer))

watch(
  () => route?.fullPath,
  () => {
    if (props.closeOnRouterChange) return close({ immediately: true })
  }
)

watch(
  ariaLabel,
  label => {
    // IonModal copies the host label to its dialog when the custom element initializes.
    element.value?.shadowRoot?.querySelector('[part="content"]')?.setAttribute('aria-label', label)
  },
  { flush: 'post' }
)

async function close({ immediately }: CloseOptions = {}) {
  await element.value?.dismiss(undefined, immediately ? 'immediate' : 'close')
}

function update(dialogOptions: DialogOptions) {
  overrides.value = { ...overrides.value, ...dialogOptions }
}

function toggleLoading(confirmButtonLoading: boolean) {
  update({ confirmButtonLoading })
}

function handleConfirm() {
  if (!options.value.confirmButtonLoading && !options.value.confirmButtonDisabled) emit('confirm')
}

function handleCancel() {
  if (props.onCancel) return props.onCancel()
  return close()
}

async function canDismiss(_data?: unknown, role?: string) {
  // Ionic checks this after any opening animation has completed.
  if (role === 'immediate' && element.value) element.value.animated = false
  if (role !== 'backdrop') return true
  if (!options.value.maskClosable) return false
  if (!props.onCancel) return true

  // The callback may call close(), which acquires Ionic's dismissal lock again.
  queueMicrotask(props.onCancel)
  return false
}

function handleWillDismiss(event: Event) {
  if (event.target !== event.currentTarget) return
  emit('close')
}

function handleDidDismiss(event: CustomEvent<{ role?: string }>) {
  if (event.target !== event.currentTarget) return
  if (props.destroy) destroyTimer = setTimeout(props.destroy, 300)
  emit('dismissed')
  if (event.detail.role !== 'immediate') emit('closed')
}

defineExpose({ close, update, toggleLoading })
</script>

<template>
  <IonModal
    ref="modal"
    class="modal-dialog"
    :class="{ 'modal-dialog--top': options.top, 'modal-dialog--z-index': options.zIndex !== undefined }"
    :style="modalStyle"
    :aria-label="ariaLabel"
    :backdrop-dismiss="options.maskClosable"
    :can-dismiss="canDismiss"
    @will-dismiss="handleWillDismiss"
    @did-dismiss="handleDidDismiss"
  >
    <div class="modal-dialog__panel" :class="options.customClass">
      <header v-if="options.title || options.showClose" class="modal-dialog__header">
        <h2 v-if="options.title" class="modal-dialog__title">{{ options.title }}</h2>
        <IonButton
          v-if="options.showClose"
          class="modal-dialog__close"
          fill="clear"
          color="medium"
          aria-label="关闭"
          @click="handleCancel"
        >
          <IonIcon slot="icon-only" :icon="closeOutline" aria-hidden="true" />
        </IonButton>
      </header>

      <div class="modal-dialog__body" data-click-outside-root>
        <component
          :is="props.compName"
          v-if="props.compName"
          v-bind="props.innerProps"
          :visible="true"
          @close="close"
          @loading="toggleLoading"
          @update="update"
        />
        <slot :close="close" />
      </div>

      <footer
        v-if="options.showFooter && ($slots.footer || options.showCancelButton || options.showConfirmButton)"
        class="modal-dialog__footer"
      >
        <slot name="footer" :close="close">
          <IonButton
            v-if="options.showCancelButton"
            fill="outline"
            :disabled="options.cancelButtonLoading"
            @click="handleCancel"
          >
            <IonSpinner v-if="options.cancelButtonLoading" slot="start" name="crescent" aria-hidden="true" />
            {{ options.cancelText || '取消' }}
          </IonButton>
          <IonButton
            v-if="options.showConfirmButton"
            :color="options.confirmType"
            :disabled="options.confirmButtonLoading || options.confirmButtonDisabled"
            @click="handleConfirm"
          >
            <IonSpinner v-if="options.confirmButtonLoading" slot="start" name="crescent" aria-hidden="true" />
            {{ options.confirmText || '确定' }}
          </IonButton>
        </slot>
      </footer>
    </div>
  </IonModal>
</template>

<style scoped>
.modal-dialog {
  --width: var(--modal-dialog-width, 440px);
  --max-width: calc(100% - 32px);
  --height: var(--modal-dialog-height, auto);
  --max-height: calc(100% - var(--modal-dialog-top, 16px) - 16px);
  --border-radius: 16px;
}

.modal-dialog--top {
  align-items: flex-start;
}

.modal-dialog--z-index {
  z-index: var(--modal-dialog-z-index) !important;
}

.modal-dialog--top::part(content) {
  margin-top: var(--modal-dialog-top);
}

.modal-dialog__panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.modal-dialog__header,
.modal-dialog__footer {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
}

.modal-dialog__header {
  border-bottom: 1px solid var(--ion-color-light-shade);
}

.modal-dialog__title {
  margin: 0;
  font-size: 1.125rem;
}

.modal-dialog__close {
  margin-inline-start: auto;
}

.modal-dialog__body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 16px;
}

.modal-dialog__footer {
  justify-content: flex-end;
  flex-wrap: wrap;
  border-top: 1px solid var(--ion-color-light-shade);
}
</style>
