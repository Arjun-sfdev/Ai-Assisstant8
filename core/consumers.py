import json
from channels.generic.websocket import AsyncWebsocketConsumer
from asgiref.sync import sync_to_async
from .services.llm_service import ask_llm

GROUP = "assistant"


class AssistantConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        await self.channel_layer.group_add(GROUP, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(GROUP, self.channel_name)

    async def receive(self, text_data):
        data = json.loads(text_data)
        if data.get("type") == "text_message":
            user_text = data["text"]

            await self.channel_layer.group_send(GROUP, {
                "type": "assistant_event",
                "payload": {"kind": "message", "role": "user", "text": user_text, "spoken": False},
            })
            await self.channel_layer.group_send(GROUP, {
                "type": "assistant_event",
                "payload": {"kind": "state", "state": "thinking"},
            })

            reply = await sync_to_async(ask_llm)(user_text)

            await self.channel_layer.group_send(GROUP, {
                "type": "assistant_event",
                "payload": {"kind": "message", "role": "assistant", "text": reply, "spoken": False},
            })
            await self.channel_layer.group_send(GROUP, {
                "type": "assistant_event",
                "payload": {"kind": "state", "state": "idle"},
            })

    async def assistant_event(self, event):
        await self.send(text_data=json.dumps(event["payload"]))