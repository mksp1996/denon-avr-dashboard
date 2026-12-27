"""Config and options flow: only references to existing entities."""

import voluptuous as vol

from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers import selector

from .const import CONF_EXTRA_ENTITIES, CONF_RECEIVER, DOMAIN


def _schema(values: dict) -> vol.Schema:
    receiver = vol.Optional(
        CONF_RECEIVER, description={"suggested_value": values.get(CONF_RECEIVER)}
    )
    extra = vol.Optional(
        CONF_EXTRA_ENTITIES,
        description={"suggested_value": values.get(CONF_EXTRA_ENTITIES, [])},
    )
    return vol.Schema(
        {
            receiver: selector.EntitySelector(
                selector.EntitySelectorConfig(domain="media_player")
            ),
            extra: selector.EntitySelector(
                selector.EntitySelectorConfig(multiple=True)
            ),
        }
    )


class DenonAvrDashboardConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Allow one sidebar panel, optionally with a selected existing receiver."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        if user_input is not None:
            return self.async_create_entry(
                title="Denon AVR Dashboard",
                data={
                    CONF_RECEIVER: user_input.get(CONF_RECEIVER) or "",
                    CONF_EXTRA_ENTITIES: user_input.get(CONF_EXTRA_ENTITIES) or [],
                },
            )
        return self.async_show_form(step_id="user", data_schema=_schema({}))

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return DenonAvrDashboardOptionsFlow()


class DenonAvrDashboardOptionsFlow(config_entries.OptionsFlow):
    """Adjust the selected receiver and existing additional entities."""

    async def async_step_init(self, user_input=None):
        if user_input is not None:
            return self.async_create_entry(
                title="",
                data={
                    CONF_RECEIVER: user_input.get(CONF_RECEIVER) or "",
                    CONF_EXTRA_ENTITIES: user_input.get(CONF_EXTRA_ENTITIES) or [],
                },
            )
        values = {**self.config_entry.data, **self.config_entry.options}
        return self.async_show_form(step_id="init", data_schema=_schema(values))
