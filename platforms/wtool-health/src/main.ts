import { IonicVue } from '@ionic/vue'
import { createApp } from 'vue'
import App from './App.vue'
import { modal } from './components/modal'
import { router } from './router'

import '@ionic/vue/css/core.css'
import '@ionic/vue/css/normalize.css'
import '@ionic/vue/css/structure.css'
import '@ionic/vue/css/typography.css'

const app = createApp(App).use(IonicVue).use(router)
modal.setProvider({ app })

router.isReady().then(() => {
  app.mount('#app')
})
