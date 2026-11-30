<script setup lang="ts">
import { IonApp, IonRouterOutlet, isPlatform } from '@ionic/vue'

const showDesktopFrame = isPlatform('desktop') && !isPlatform('hybrid')
</script>

<template>
  <IonApp :class="{ 'desktop-frame': showDesktopFrame }">
    <IonRouterOutlet />
  </IonApp>
</template>

<style scoped>
.desktop-frame {
  inset: 0;
  width: min(750px, calc(100% - 32px));
  height: 80dvh;
  margin: auto;
  box-sizing: border-box;
  overflow: hidden;
  border: 8px solid #222428;
  border-radius: 36px;
  box-shadow: 0 20px 48px rgb(0 0 0 / 16%);
}
</style>
