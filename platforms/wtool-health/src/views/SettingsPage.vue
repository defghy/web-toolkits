<script setup lang="ts">
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonPage,
  IonTitle,
  IonToolbar,
} from '@ionic/vue'

const githubUsername = localStorage.getItem('wtool-health.githubUsername')?.trim()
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
        <IonItem>
          <IonLabel>GitHub 账户</IonLabel>
          <IonNote slot="end" class="github-account" :title="githubUsername || undefined">
            {{ githubUsername || '未绑定' }}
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
