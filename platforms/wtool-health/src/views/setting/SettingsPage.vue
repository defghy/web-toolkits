<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useModal } from '@/components/modal'
import { useGitHub } from '@/use/github/useGitHub'
import { useGithubBind } from '@/use/github/useGithubBind'
import GitHubBindingModal from './GitHubBindingModal.vue'
import GitHubRepositoryModal from './GitHubRepositoryModal.vue'

const { githubAuth, refresh } = useGithubBind()
const { repository } = useGitHub()
const { modal } = useModal()
const isGitHubBound = computed(() => Boolean(githubAuth.value?.login && githubAuth.value.token))
const accountLabel = computed(() => {
  const account = githubAuth.value
  if (!account?.login || !isGitHubBound.value) return '未绑定'
  return account.name && account.name !== account.login ? `${account.name} (@${account.login})` : account.login
})
const repositoryLabel = computed(() => repository.value ?? (isGitHubBound.value ? '未选择' : '请先绑定账户'))

onMounted(refresh)

function openBinding() {
  if (isGitHubBound.value) return

  return modal({ content: GitHubBindingModal, singleton: 'github-binding' })
}

function openRepository() {
  if (!isGitHubBound.value) return

  return modal({ content: GitHubRepositoryModal, singleton: 'github-repository' })
}
</script>

<template>
  <IonPage>
    <IonHeader>
      <IonToolbar>
        <IonButtons slot="start">
          <IonBackButton default-href="/" text="返回" />
        </IonButtons>
        <IonTitle>设置</IonTitle>
      </IonToolbar>
    </IonHeader>

    <IonContent>
      <IonList>
        <IonListHeader>账户</IonListHeader>
        <IonItem :button="!isGitHubBound" :detail="!isGitHubBound" @click="openBinding">
          <IonLabel>GitHub 账户</IonLabel>
          <IonNote slot="end" class="github-setting-value" :title="accountLabel">
            {{ accountLabel }}
          </IonNote>
        </IonItem>
        <IonItem :button="isGitHubBound" :detail="isGitHubBound" @click="openRepository">
          <IonLabel>GitHub 项目</IonLabel>
          <IonNote slot="end" class="github-setting-value" :title="repositoryLabel">
            {{ repositoryLabel }}
          </IonNote>
        </IonItem>
      </IonList>
    </IonContent>
  </IonPage>
</template>

<style scoped>
.github-setting-value {
  max-inline-size: 45%;
  overflow: hidden;
  text-align: end;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
