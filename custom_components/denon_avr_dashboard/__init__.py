"""Register an integrated remote-control panel; create no HA entities."""

from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .const import (
    CONF_EXTRA_ENTITIES,
    CONF_RECEIVER,
    DOMAIN,
    PANEL_ELEMENT,
    PANEL_PATH,
    STATIC_URL,
    VERSION,
)


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Serve the bundled panel and add it to the native HA sidebar."""
    data = hass.data.setdefault(DOMAIN, {})
    if not data.get("static_registered"):
        script = Path(__file__).parent / "remote-panel.js"
        await hass.http.async_register_static_paths(
            [StaticPathConfig(STATIC_URL, str(script), False)]
        )
        data["static_registered"] = True

    settings = {**entry.data, **entry.options}
    await panel_custom.async_register_panel(
        hass,
        webcomponent_name=PANEL_ELEMENT,
        frontend_url_path=PANEL_PATH,
        module_url=f"{STATIC_URL}?v={VERSION}",
        sidebar_title="Denon AVR",
        sidebar_icon="mdi:remote-tv",
        require_admin=False,
        config={
            "entity": settings.get(CONF_RECEIVER) or "",
            "entities": settings.get(CONF_EXTRA_ENTITIES) or [],
        },
    )
    entry.async_on_unload(entry.add_update_listener(_async_reload))
    return True


async def _async_reload(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Re-register the panel when integration options change."""
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Remove only our panel; never remove devices or entities."""
    frontend.async_remove_panel(hass, PANEL_PATH)
    return True
