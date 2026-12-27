"""Lifecycle smoke test using only mocked Home Assistant modules."""
import importlib
import sys
import types
import unittest
from unittest.mock import AsyncMock, Mock


def module(name, **kwargs):
    m = types.ModuleType(name)
    m.__dict__.update(kwargs)
    sys.modules[name] = m
    return m


class TestPanel(unittest.IsolatedAsyncioTestCase):
    async def test_setup_unload_reload_registers_only_panel(self):
        module("homeassistant")
        frontend = module("homeassistant.components.frontend", async_remove_panel=Mock())
        custom = module("homeassistant.components.panel_custom", async_register_panel=AsyncMock())
        module("homeassistant.components", frontend=frontend, panel_custom=custom)
        module("homeassistant.components.http", StaticPathConfig=lambda *args: args)
        module("homeassistant.config_entries", ConfigEntry=object)
        module("homeassistant.core", HomeAssistant=object)
        integration = importlib.import_module("custom_components.denon_avr_dashboard")
        hass = types.SimpleNamespace(data={}, http=types.SimpleNamespace(async_register_static_paths=AsyncMock()))
        entry = types.SimpleNamespace(
            data={"receiver": "media_player.existing", "extra_entities": ["number.existing"]},
            options={},
            async_on_unload=Mock(),
            add_update_listener=Mock(),
        )
        self.assertTrue(await integration.async_setup_entry(hass, entry))
        kwargs = custom.async_register_panel.call_args.kwargs
        self.assertEqual(kwargs["webcomponent_name"], "denon-avr-remote-panel")
        self.assertEqual(kwargs["frontend_url_path"], "denon-avr")
        self.assertEqual(kwargs["config"], {"entity":"media_player.existing","entities":["number.existing"]})
        self.assertFalse(kwargs["require_admin"])
        hass.http.async_register_static_paths.assert_awaited_once()
        self.assertTrue(await integration.async_unload_entry(hass, entry))
        frontend.async_remove_panel.assert_called_once_with(hass, "denon-avr")
        entry.options = {"receiver": "media_player.renamed"}
        self.assertTrue(await integration.async_setup_entry(hass, entry))
        hass.http.async_register_static_paths.assert_awaited_once()
        self.assertEqual(custom.async_register_panel.call_args.kwargs["config"]["entity"], "media_player.renamed")


if __name__ == "__main__":
    unittest.main()
