<script setup lang="ts">
import { Browser } from '@capacitor/browser'
import { Capacitor } from '@capacitor/core'
import { shallowRef } from 'vue'
import { useGithubBind } from './useGithubBind'

const open = defineModel<boolean>('open', { required: true })
const { bindToken } = useGithubBind()

const title = '绑定 GitHub 账户'
const patUrl = 'https://github.com/settings/personal-access-tokens/new?name=WTool+Health&contents=write'
const pat = shallowRef('')
const error = shallowRef('')
const isBinding = shallowRef(false)

function close() {
  open.value = false
  pat.value = ''
  error.value = ''
}

async function openPatPage(event: MouseEvent) {
  if (!Capacitor.isNativePlatform()) return

  event.preventDefault()
  try {
    await Browser.open({ url: patUrl })
  } catch {
    if (open.value) error.value = '无法打开 GitHub，请在浏览器中进入 GitHub 设置创建令牌。'
  }
}

async function bind() {
  const token = pat.value.trim()
  if (!token || isBinding.value) return

  isBinding.value = true
  error.value = ''
  try {
    await bindToken(token)
    close()
  } catch (cause) {
    if (!open.value) return

    error.value = cause instanceof TypeError ? '无法连接 GitHub，请检查网络后重试。'
      : cause instanceof Error ? cause.message : 'GitHub 绑定失败。'
  } finally {
    isBinding.value = false
  }
}
</script>

<template>
  <IonModal
    class="github-binding-modal"
    :is-open="open"
    :aria-label="title"
    :backdrop-dismiss="!isBinding"
    @did-dismiss="close"
  >
    <div class="github-binding-dialog">
      <h2>{{ title }}</h2>
      <form @submit.prevent="bind">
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
          <a :href="patUrl" target="_blank" rel="noopener noreferrer" @click="openPatPage">去 GitHub 创建 PAT</a>，
          选择需要操作的仓库并授予 Contents 读写权限，生成后复制到上方。令牌会保存在此设备的应用数据中。
        </p>
        <p v-if="error" class="github-binding-error" role="alert">{{ error }}</p>
        <div class="github-binding-actions">
          <IonButton type="submit" :disabled="isBinding || !pat.trim()">绑定</IonButton>
        </div>
      </form>
    </div>
  </IonModal>
  <IonLoading :is-open="open && isBinding" message="正在绑定 GitHub 账户…" />
</template>

<style scoped>
.github-binding-modal {
  --width: min(440px, calc(100% - 32px));
  --height: auto;
  --max-height: calc(100% - 32px);
  --border-radius: 16px;
}

.github-binding-dialog {
  overflow-y: auto;
  padding: 24px;
}

.github-binding-dialog h2 {
  margin-block: 0 20px;
  font-size: 1.25rem;
}

.github-binding-dialog p {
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
