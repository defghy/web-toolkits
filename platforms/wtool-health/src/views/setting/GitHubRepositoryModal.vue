<script setup lang="ts">
import { computed, onMounted, onScopeDispose, shallowRef } from 'vue'
import { useGitHub } from '@/use/github/useGitHub'

defineOptions({
  kxDialogConfig: {
    title: '选择 GitHub 项目',
    showFooter: false,
  },
  inheritAttrs: false,
})

const emit = defineEmits<{ close: [] }>()
const { repository, listRepositories, selectRepository } = useGitHub()
const repositories = shallowRef<string[]>([])
const selected = shallowRef('')
const isLoading = shallowRef(false)
const loadError = shallowRef('')
const saveError = shallowRef('')
const canSave = computed(() => repositories.value.includes(selected.value))
const request = new AbortController()
const { signal } = request

onScopeDispose(() => request.abort())
onMounted(load)

async function load() {
  if (isLoading.value) return

  isLoading.value = true
  loadError.value = ''
  try {
    const items = await listRepositories(signal)
    if (signal.aborted) return
    repositories.value = items
    selected.value = items.find(item => item.toLowerCase() === repository.value?.toLowerCase()) ?? ''
  } catch (error) {
    if (signal.aborted) return
    loadError.value =
      error instanceof TypeError
        ? '无法连接 GitHub，请检查网络后重试。'
        : error instanceof Error
        ? error.message
        : '无法获取 GitHub 项目。'
  } finally {
    isLoading.value = false
  }
}

function save() {
  if (!canSave.value) return

  try {
    selectRepository(selected.value)
  } catch (error) {
    saveError.value = error instanceof Error ? error.message : '无法保存 GitHub 项目。'
    return
  }
  emit('close')
}
</script>

<template>
  <p v-if="isLoading" class="repository-status" role="status">正在加载 GitHub 项目…</p>
  <template v-else-if="loadError">
    <p class="repository-status repository-error" role="alert">{{ loadError }}</p>
    <IonButton fill="outline" @click="load">重试</IonButton>
  </template>
  <p v-else-if="!repositories.length" class="repository-status" role="status">当前令牌可访问的个人仓库为空。</p>
  <form v-else class="repository-form" @submit.prevent="save">
    <label for="github-repository">目标仓库</label>
    <select id="github-repository" v-model="selected" class="repository-select">
      <option disabled value="">请选择一个仓库</option>
      <option v-for="name in repositories" :key="name" :value="name">{{ name }}</option>
    </select>
    <p v-if="saveError" class="repository-status repository-error" role="alert">{{ saveError }}</p>
    <div class="repository-actions">
      <IonButton type="submit" :disabled="!canSave">保存</IonButton>
    </div>
  </form>
</template>

<style scoped>
.repository-form {
  display: grid;
  gap: 8px;
}

.repository-select {
  width: 100%;
  min-width: 0;
  min-height: 44px;
  padding: 8px;
  border: 1px solid var(--ion-color-medium);
  border-radius: 6px;
  background: var(--ion-background-color, #fff);
  color: inherit;
  font: inherit;
}

.repository-status {
  margin: 0;
  line-height: 1.5;
}

.repository-error {
  color: var(--ion-color-danger, #b3261e);
}

.repository-actions {
  display: flex;
  justify-content: flex-end;
}
</style>
