<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useModal } from '@/components/modal'
import GitHubBindingModal from './GitHubBindingModal.vue'
import { useGithubBind } from './useGithubBind'

const { githubAuth, refresh } = useGithubBind()
const { modal } = useModal()
const accountLabel = computed(() => {
  const account = githubAuth.value
  if (!account) return '未绑定'
  return account.name && account.name !== account.login ? `${account.name} (@${account.login})` : account.login
})

onMounted(refresh)

function openBinding() {
  if (githubAuth.value) return

  return modal({
    content: GitHubBindingModal,
    title: '绑定 GitHub 账户',
    showClose: false,
    showFooter: false,
  })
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
        <IonItem :button="!githubAuth" :detail="!githubAuth" @click="openBinding">
          <IonLabel>GitHub 账户</IonLabel>
          <IonNote slot="end" class="github-account" :title="accountLabel">
            {{ accountLabel }}
          </IonNote>
        </IonItem>
      </IonList>
    </IonContent>
  </IonPage>
</template>

<style scoped>
.github-account {
  max-inline-size: 45%;
  overflow: hidden;
  text-align: end;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
