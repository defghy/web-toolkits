<script setup lang="ts">
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonPage, IonTitle, IonToolbar } from '@ionic/vue'
import { settingsOutline } from 'ionicons/icons'
</script>

<template>
  <IonPage>
    <IonHeader>
      <IonToolbar>
        <IonTitle>WTool Health</IonTitle>
        <IonButtons slot="end">
          <IonButton router-link="/settings" aria-label="设置">
            <IonIcon slot="icon-only" :icon="settingsOutline" aria-hidden="true" />
          </IonButton>
        </IonButtons>
      </IonToolbar>
    </IonHeader>

    <IonContent>
      <div class="home-content">
        <h1>helloworld</h1>
      </div>
    </IonContent>
  </IonPage>
</template>

<style scoped>
.home-content {
  display: grid;
  min-block-size: 100%;
  place-items: center;
}

.home-content h1 {
  margin: 0;
  font-size: 2rem;
}
</style>
