import os
import threading
from django.apps import AppConfig


class CoreConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "core"
    _started = False

    def ready(self):
        if os.environ.get("RUN_MAIN") not in (None, "true"):
            return
        if CoreConfig._started:
            return
        CoreConfig._started = True
        from .services.assistant_loop import start_background_listener
        threading.Thread(target=start_background_listener, daemon=True).start()