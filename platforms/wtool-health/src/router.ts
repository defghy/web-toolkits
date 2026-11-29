import { createRouter, createWebHashHistory } from '@ionic/vue-router'
import HomePage from './views/HomePage.vue'
import SettingsPage from './views/SettingsPage.vue'

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: HomePage },
    { path: '/settings', component: SettingsPage },
  ],
})
