import * as bp from '.botpress'

const bot = new bp.Bot({
  actions: {},
})

bot.on.message('*', async ({ client, conversation, ctx, message }) => {
  if (message.type !== 'text') {
    await client.createMessage({
      conversationId: conversation.id,
      userId: ctx.botId,
      tags: {},
      type: 'text',
      payload: {
        text: 'Sorry, only text messages are supported right now.',
      },
    })
    return
  }

  await client.createMessage({
    conversationId: conversation.id,
    userId: ctx.botId,
    tags: {},
    type: 'text',
    payload: {
      text: message.payload.text,
    },
  })
})

export default bot
