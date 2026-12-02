<script setup lang="ts">
import { Browser } from '@capacitor/browser'
import { Capacitor } from '@capacitor/core'
import { onScopeDispose, shallowRef } from 'vue'
import { useGithubBind } from './useGithubBind'

defineOptions({
  kxDialogConfig: {
    title: '绑定 GitHub 账户',
    showClose: false,
    showFooter: false,
  },
})

const emit = defineEmits<{
  close: []
  update: [options: { maskClosable: boolean }]
}>()
const { bindToken } = useGithubBind()

const patUrl = 'https://github.com/settings/personal-access-tokens/new?name=WTool+Health&contents=write'
const pat = shallowRef('')
const error = shallowRef('')
const isBinding = shallowRef(false)
let disposed = false

onScopeDispose(() => {
  disposed = true
})

function setBinding(binding: boolean) {
  isBinding.value = binding
  emit('update', { maskClosable: !binding })
}

async function openPatPage(event: MouseEvent) {
  if (!Capacitor.isNativePlatform()) return

  event.preventDefault()
  try {
    await Browser.open({ url: patUrl })
  } catch {
    if (!disposed) error.value = '无法打开 GitHub，请在浏览器中进入 GitHub 设置创建令牌。'
  }
}

async function bind() {
  const token = pat.value.trim()
  if (!token || isBinding.value) return

  setBinding(true)
  error.value = ''
  try {
    await bindToken(token)
  } catch (cause) {
    if (disposed) return

    error.value =
      cause instanceof TypeError
        ? '无法连接 GitHub，请检查网络后重试。'
        : cause instanceof Error
        ? cause.message
        : 'GitHub 绑定失败。'
    setBinding(false)
    return
  }

  if (!disposed) emit('close')
}
</script>

<template>
  <form class="github-binding-form" @submit.prevent="bind">
    <IonInput
      v-model="pat"
      label="个人访问令牌（PAT）"
      label-placement="stacked"
      fill="outline"
      type="password"
      autocomplete="off"
      placeholder="粘贴 GitHub 令牌"
      :disabled="isBinding"
    />
    <p>
      <a :href="patUrl" target="_blank" rel="noopener noreferrer" @click="openPatPage">去 GitHub 创建 PAT</a>
      ， 选择需要操作的仓库并授予 Contents 读写权限，生成后复制到上方。令牌会保存在此设备的应用数据中。
    </p>
    <p v-if="error" class="github-binding-error" role="alert">{{ error }}</p>
    <div class="github-binding-actions">
      <IonButton type="submit" :disabled="isBinding || !pat.trim()">
        <IonSpinner v-if="isBinding" slot="start" name="crescent" aria-hidden="true" />
        {{ isBinding ? '正在绑定…' : '绑定' }}
      </IonButton>
    </div>
  </form>
</template>

<style scoped>
.github-binding-form p {
  margin-block: 12px;
  font-size: 0.875rem;
  line-height: 1.5;
}

.github-binding-error {
  color: var(--ion-color-danger, #b3261e);
}

.github-binding-actions {
  display: flex;
  justify-content: flex-end;
}
</style>
