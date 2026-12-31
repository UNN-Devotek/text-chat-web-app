import { drawChat } from './chatView.js'
import { chatRect } from './geometry.js'
import { defaultSettings } from './schema.js'

const settings = defaultSettings()
settings.chatBoxSettings.chatBoxHeight = 215
settings.miscellaneousSettings.enableNameColors = true

const box = document.getElementById('chat-sample')
const chat = document.createElement('div')
chat.className = 'chat'
box.append(chat)

const draw = () => {
  const { width, height } = chatRect(settings)
  const scale = box.clientWidth / width
  drawChat(chat, settings, { tab: 0, open: true })
  chat.style.transform = `scale(${scale})`
  box.style.height = `${height * scale}px`
}
new ResizeObserver(draw).observe(box)
